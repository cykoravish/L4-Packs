import type { PoolClient } from "pg";
import { agoToHours, categories, characterSlug, describeSource, heroSlides, packs, requests, sources } from "../lib/mock-data";
import { music, pictures, sfx, voiceLines } from "../lib/mock-resources";
import { pool, withTransaction } from "./pool";

// Mock data (src/lib/mock-*.ts) ko database mein bharta hai. Chalao: npm run db:seed
// ⚠️ Pehle saari content tables KHAALI karta hai. Isliye sirf local DB pe chalta hai.

const url = process.env.DATABASE_URL ?? "";
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(url) && !process.argv.includes("--force")) {
  throw new Error("Refusing to seed: DATABASE_URL is not a local database. Pass --force if you are sure.");
}

// "16:05" → 965 seconds
const toSeconds = (duration: string) => {
  const [m, s] = duration.split(":").map(Number);
  return m * 60 + s;
};

// "4.2 MB" / "512 KB" → bytes
const toBytes = (size: string) => {
  const n = parseFloat(size);
  return Math.round(n * 1024 * (size.includes("MB") ? 1024 : 1));
};

// Mock packs ka "3d ago" → asli timestamp, taaki "latest" sorting DB mein bhi same rahe
const agoToDate = (ago: string) => new Date(Date.now() - agoToHours(ago) * 3_600_000);

// R2 file ka key, ya Mega / Drive ka nakli link (packs_host_target CHECK yahi maangta hai)
function storage(host: "r2" | "mega" | "drive", key: string) {
  if (host === "r2") return { file_key: key, external_url: null };
  const link = host === "mega" ? `https://mega.nz/file/${key}` : `https://drive.google.com/file/d/${key}`;
  return { file_key: null, external_url: link };
}

async function seed(db: PoolClient) {
  // Saari content tables khaali, aur identity ids wapas 1 se. CASCADE = in tables ko point karne wali rows bhi.
  await db.query(`
    TRUNCATE categories, sources, characters, packs, pack_downloads,
             requests, resources, resource_downloads
    RESTART IDENTITY CASCADE
  `);

  // ---------- categories ----------
  for (const [i, c] of categories.entries()) {
    await db.query(
      `INSERT INTO categories (id, slug, label, plural, description, sort_order, group_label, people, ambient)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [c.id, c.slug, c.label, c.plural, c.description, i + 1, c.groupLabel, c.people ?? false, c.ambient ?? false],
    );
  }

  // ---------- sources ----------
  const featured = new Set(heroSlides.map((h) => h.sourceSlug));
  const sourceIds = new Map<string, string>(); // slug → id
  for (const s of sources) {
    const { rows } = await db.query<{ id: string }>(
      `INSERT INTO sources (category_id, slug, title, year, description, poster_url, backdrop_url, status, featured, published)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, true)
       RETURNING id`,
      [s.category, s.slug, s.title, s.year, describeSource(s), s.poster, s.backdrop, s.status ?? null, featured.has(s.slug)],
    );
    sourceIds.set(s.slug, rows[0].id);
  }

  // ---------- characters ----------
  // Character ki photo: koi pack jiski image source ke poster se alag hai (asli portrait)
  const portrait = (slug: string, name: string, poster: string) =>
    packs.find((p) => p.sourceSlug === slug && p.character === name && p.image !== poster)?.image ?? null;

  const characterIds = new Map<string, string>(); // "sourceSlug:name" → id
  for (const s of sources) {
    for (const [i, name] of s.characters.entries()) {
      const key = `${s.slug}:${name}`;
      if (characterIds.has(key)) continue;
      const { rows } = await db.query<{ id: string }>(
        `INSERT INTO characters (source_id, slug, name, image_url, sort_order)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id`,
        [sourceIds.get(s.slug), characterSlug(name), name, portrait(s.slug, name, s.poster), i + 1],
      );
      characterIds.set(key, rows[0].id);
    }
  }

  // ---------- packs + pack_downloads ----------
  for (const p of packs) {
    const { file_key, external_url } = storage(p.host, `packs/${p.id}.zip`);
    const { rows } = await db.query<{ id: string }>(
      `INSERT INTO packs (source_id, character_id, type, quality, season_label, audio, duration_seconds, clips,
                          size_bytes, credit, description, host, file_key, external_url, thumb_url, status, published_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 'published', $16)
       RETURNING id`,
      [
        sourceIds.get(p.sourceSlug),
        characterIds.get(`${p.sourceSlug}:${p.character}`) ?? null,
        p.type,
        p.quality,
        p.season ?? null,
        p.audio ?? null,
        toSeconds(p.duration),
        p.clips,
        Math.round(p.sizeGb * 1024 ** 3),
        p.credit,
        p.description,
        p.host,
        file_key,
        external_url,
        p.thumb,
        agoToDate(p.ago),
      ],
    );
    // Mock ke total downloads ko pichhle 7 din mein baraabar baant do, taaki "Top this week" kaam kare.
    // generate_series(0, 6) = 0,1,2…6 → har number ek din, ek hi query mein 7 rows.
    await db.query(
      `INSERT INTO pack_downloads (pack_id, day, downloads)
       SELECT $1, current_date - g, $2
       FROM generate_series(0, 6) AS g`,
      [rows[0].id, Math.floor(p.downloads / 7)],
    );
  }

  // ---------- requests ----------
  for (const r of requests) {
    await db.query(
      `INSERT INTO requests (title, source_name, category_id, votes, status, created_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [r.title, r.source, r.category, r.votes, r.status, agoToDate(r.ago)],
    );
  }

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
    ...pictures.map((p) => ({ kind: "picture" as const, title: p.title, source_slug: p.id.replace(/^pic-/, ""), image: p.image, downloads: p.downloads, key: `resources/${p.id}.jpg` })),
  ];
  for (const r of all) {
    const { rows } = await db.query<{ id: string }>(
      `INSERT INTO resources (kind, title, artist, music_kind, folder, source_id, character_id, duration_seconds,
                              size_bytes, credit, image_url, host, file_key, status, published_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'r2', $12, 'published', $13)
       RETURNING id`,
      [
        r.kind,
        r.title,
        r.artist ?? null,
        r.music_kind ?? null,
        r.folder ?? null,
        r.source_slug ? sourceIds.get(r.source_slug) : null,
        r.source_slug && r.character ? (characterIds.get(`${r.source_slug}:${r.character}`) ?? null) : null,
        r.seconds ?? null,
        r.size ? toBytes(r.size) : null,
        r.credit ?? "",
        r.image ?? null,
        r.key,
        agoToDate(r.ago ?? "today"),
      ],
    );
    await db.query(`INSERT INTO resource_downloads (resource_id, downloads) VALUES ($1, $2)`, [rows[0].id, r.downloads]);
  }

  return { categories: categories.length, sources: sources.length, characters: characterIds.size, packs: packs.length, requests: requests.length, resources: all.length };
}

// Sab ek transaction mein: beech mein kuch fail hua toh DB pehle jaisa hi rahega
withTransaction(seed)
  .then((counts) => console.log("Seeded ✅", counts))
  .catch((err) => {
    console.error("Seed failed ❌", err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
