import { mkdirSync, writeFileSync } from "node:fs";
import { agoToHours, categories, characterSlug, describeSource, heroSlides, packs, requests, sources } from "../lib/mock-data";
import { music, sfx, voiceLines } from "../lib/mock-resources";
import { seasonKey } from "../lib/pack-rules";

// Mock data (src/lib/mock-*.ts) se ek SQL file banata hai: .wrangler/seed.sql
// Phir wrangler use D1 pe chalata hai (npm run db:seed = local, db:seed:remote = Cloudflare).
// ⚠️ Pehle saari content tables KHAALI karta hai.
//
// Kyun file? D1 pe har query ek network round trip hai. Pehle (pg) ~3500 alag queries thi = Neon pe 10 min.
// Ab saari rows batches mein ek file mein, wrangler ek saath bhejta hai.
// ids hum khud dete hain (1, 2, 3 …), isliye RETURNING id ki zarurat nahi.

type Value = string | number | boolean | null | undefined;

// Value ko SQL literal banao. Text mein ' ko '' karna zaroori hai (warna SQL toot jaata hai).
// Yeh sirf apne mock data ke liye theek hai; user input ke liye hamesha ?1 params.
const sql = (v: Value) =>
  v === null || v === undefined ? "NULL" : typeof v === "number" ? String(v) : typeof v === "boolean" ? (v ? "1" : "0") : `'${v.replaceAll("'", "''")}'`;

// SQLite ka CURRENT_TIMESTAMP format: "2026-12-03 02:59:14" (UTC). Seed bhi wahi format likhe taaki sorting sahi rahe.
const ts = (d: Date) => d.toISOString().slice(0, 19).replace("T", " ");
const agoToTs = (ago: string) => ts(new Date(Date.now() - agoToHours(ago) * 3_600_000));
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

// "16:05" → 965 seconds
const toSeconds = (duration: string) => {
  const [m, s] = duration.split(":").map(Number);
  return m * 60 + s;
};

// "4.2 MB" / "512 KB" → bytes
const toBytes = (size: string) => Math.round(parseFloat(size) * 1024 * (size.includes("MB") ? 1024 : 1));

// R2 file ka key, ya Mega / Drive ka nakli link (packs_host_target CHECK yahi maangta hai)
function storage(host: "r2" | "mega" | "drive", key: string) {
  if (host === "r2") return { file_key: key, external_url: null };
  const link = host === "mega" ? `https://mega.nz/file/${key}` : `https://drive.google.com/file/d/${key}`;
  return { file_key: null, external_url: link };
}

const out: string[] = [];

// Ek table ke liye multi-row INSERT, 50-50 rows ke batches (D1 mein ek statement ki size limit hai)
function insert(table: string, columns: string[], rows: Value[][]) {
  for (let i = 0; i < rows.length; i += 50) {
    const values = rows.slice(i, i + 50).map((r) => `(${r.map(sql).join(", ")})`);
    out.push(`INSERT INTO ${table} (${columns.join(", ")}) VALUES\n${values.join(",\n")};`);
  }
}

// ---------- pehle sab khaali (bachchon se shuru, warna FK rokega) ----------
out.push(
  ...["resource_downloads", "resources", "requests", "pack_downloads", "packs", "characters", "sources", "categories"].map(
    (t) => `DELETE FROM ${t};`,
  ),
);

// ---------- categories ----------
insert(
  "categories",
  ["id", "slug", "label", "plural", "description", "sort_order", "group_label", "people", "ambient"],
  categories.map((c, i) => [c.id, c.slug, c.label, c.plural, c.description, i + 1, c.groupLabel, c.people ?? false, c.ambient ?? false]),
);

// ---------- sources ----------
const featured = new Set(heroSlides.map((h) => h.sourceSlug));
const sourceIds = new Map(sources.map((s, i) => [s.slug, i + 1])); // slug → id
insert(
  "sources",
  ["id", "category_id", "slug", "title", "year", "description", "poster_url", "backdrop_url", "status", "featured", "published"],
  sources.map((s) => [sourceIds.get(s.slug), s.category, s.slug, s.title, s.year, describeSource(s), s.poster, s.backdrop, s.status ?? null, featured.has(s.slug), true]),
);

// ---------- characters ----------
// Character ki photo: koi pack jiski image source ke poster se alag hai (asli portrait)
const portrait = (slug: string, name: string, poster: string) =>
  packs.find((p) => p.sourceSlug === slug && p.character === name && p.image !== poster)?.image ?? null;

const characterIds = new Map<string, number>(); // "sourceSlug:name" → id
const characterRows: Value[][] = [];
for (const s of sources) {
  for (const [i, name] of s.characters.entries()) {
    const key = `${s.slug}:${name}`;
    if (characterIds.has(key)) continue;
    characterIds.set(key, characterIds.size + 1);
    characterRows.push([characterIds.get(key), sourceIds.get(s.slug), characterSlug(name), name, portrait(s.slug, name, s.poster), i + 1]);
  }
}
insert("characters", ["id", "source_id", "slug", "name", "image_url", "sort_order"], characterRows);

// ---------- packs + pack_downloads ----------
// Mock ke total downloads ko pichhle 7 din mein baraabar baant do, taaki "Top this week" kaam kare
insert(
  "packs",
  ["id", "source_id", "character_id", "type", "scenepack_type", "scenepack_custom", "processing", "format", "quality", "fps",
   "season_label", "season_key", "audio", "duration_seconds", "clips", "size_bytes", "credit", "description", "host", "file_key", "external_url", "thumb_url", "status", "published_at"],
  packs.map((p, i) => {
    const { file_key, external_url } = storage(p.host, `packs/${p.id}.zip`);
    const scenepack = p.type === "scenepack";
    const separate = !scenepack && p.format === "separate" && p.host === "r2";
    return [
      i + 1, sourceIds.get(p.sourceSlug), characterIds.get(`${p.sourceSlug}:${p.character}`) ?? null, p.type,
      scenepack ? (p.scenepackType ?? "normal") : null, scenepack && p.scenepackType === "custom" ? (p.customType ?? "Custom") : null,
      scenepack ? null : (p.processing ?? "raw"), scenepack ? null : separate ? "separate" : "combined", p.quality, p.fps,
      p.season ?? null, seasonKey(p.season ?? ""), p.audio ?? null, toSeconds(p.duration), scenepack ? 0 : (p.clips ?? 0), Math.round(p.sizeGb * 1024 ** 3),
      p.credit, p.description, p.host, separate ? null : file_key, external_url, p.thumb, "published", agoToTs(p.ago),
    ];
  }),
);
insert(
  "pack_downloads",
  ["pack_id", "day", "downloads"],
  packs.flatMap((p, i) => [0, 1, 2, 3, 4, 5, 6].map((d) => [i + 1, daysAgo(d), Math.floor(p.downloads / 7)])),
);

// ---------- requests ----------
insert(
  "requests",
  ["id", "title", "source_name", "category_id", "votes", "status", "created_at"],
  requests.map((r, i) => [i + 1, r.title, r.source, r.category, r.votes, r.status, agoToTs(r.ago)]),
);

// ---------- resources + resource_downloads ----------
type ResourceRow = {
  kind: "music" | "sfx" | "voice-line" | "picture";
  title: string;
  artist?: string;
  music_kind?: string;
  folder?: string;
  source_slug?: string;
  character?: string;
  seconds?: number;
  size?: string;
  credit?: string;
  image?: string;
  ago?: string;
  downloads: number;
  key: string;
};
const all: ResourceRow[] = [
  ...music.map((m) => ({ kind: "music" as const, title: m.title, artist: m.subtitle, music_kind: m.kind, seconds: m.seconds, size: m.size, credit: m.credit, ago: m.ago, downloads: m.downloads, key: `resources/${m.id}.mp3` })),
  ...sfx.map((s) => ({ kind: "sfx" as const, title: s.title, folder: s.folder, seconds: s.seconds, size: s.size, credit: s.credit, ago: s.ago, downloads: s.downloads, key: `resources/${s.id}.wav` })),
  ...voiceLines.map((v) => ({ kind: "voice-line" as const, title: v.title, source_slug: v.sourceSlug, character: v.character, seconds: v.seconds, size: v.size, credit: v.credit, image: v.image, ago: v.ago, downloads: v.downloads, key: `resources/${v.id}.mp3` })),
];
insert(
  "resources",
  ["id", "kind", "title", "artist", "music_kind", "folder", "source_id", "character_id", "duration_seconds", "size_bytes",
   "credit", "image_url", "host", "file_key", "status", "published_at"],
  all.map((r, i) => [
    i + 1, r.kind, r.title, r.artist, r.music_kind, r.folder,
    r.source_slug ? sourceIds.get(r.source_slug) : null,
    r.source_slug && r.character ? (characterIds.get(`${r.source_slug}:${r.character}`) ?? null) : null,
    r.seconds, r.size ? toBytes(r.size) : null, r.credit ?? "", r.image, "r2", r.key, "published", agoToTs(r.ago ?? "today"),
  ]),
);
insert("resource_downloads", ["resource_id", "day", "downloads"], all.map((r, i) => [i + 1, daysAgo(0), r.downloads]));

mkdirSync(".wrangler", { recursive: true });
writeFileSync(".wrangler/seed.sql", out.join("\n\n") + "\n");
console.log("seed.sql ready ✅", {
  categories: categories.length,
  sources: sources.length,
  characters: characterIds.size,
  packs: packs.length,
  requests: requests.length,
  resources: all.length,
});
