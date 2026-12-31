// Bot ka search (layout 3, client 22 Dec): #pack-search aur #audio-search ka "Search" button → form → results.
// #pack-search mein "l4 <naam>" / @L4Packs <naam> (gateway.ts) bhi isi se. Seedha D1 se (worker.ts, Next ke bina).
// Sab downloads website pe hote hain (client): bot sirf details + website ke buttons deta hai.
// Sirf wahi dikhta hai jo site pe hai: published title, approve ho chuka, kam se kam ek published pack.

import { packKindLabel } from "../pack-meta";
import { matchRank, parseQuery } from "../text-match";
import { formatCount, formatSize } from "../utils";
import { buttons, imageUrl, linkButton, packUrl, SITE, sourceUrl } from "./links";

type Db = D1Database;
export const LIME = 0xc3ef2e;

/** Site pe dikhne wala title (site.ts listed() jaisa) */
const LISTED = `s.published = 1 AND s.pending = 0
  AND EXISTS (SELECT 1 FROM packs p WHERE p.source_id = s.id AND p.status = 'published' AND p.deleted_at IS NULL)`;
const LIVE_PACK = `p.status = 'published' AND p.deleted_at IS NULL`;
/** Character ka koi live pack: main character ya usi video ka doosra */
const HAS_PACK = `EXISTS (SELECT 1 FROM packs p WHERE ${LIVE_PACK} AND p.source_id = ch.source_id
  AND (p.character_id = ch.id OR p.id IN (SELECT pack_id FROM pack_characters WHERE character_id = ch.id)))`;
const LIVE_KIT = `r.status = 'published' AND r.deleted_at IS NULL`;

/** Search ka text: chhota, lowercase (D1 mein LIKE 50 byte tak hi chalta hai, isliye instr) */
const clean = (q: unknown) => (typeof q === "string" ? q.trim().toLowerCase().slice(0, 100) : "");
export const cut = (s: string, n = 100) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const plural = (n: number, one: string) => `${formatCount(n)} ${n === 1 ? one : `${one}s`}`;

export type Choice = { name: string; value: string };
export type Message = { content?: string; embeds?: unknown[]; components?: unknown[]; flags?: number };

// ---------- /search ----------
type TitleHit = { id: number; slug: string; title: string; year: number | null; category: string };
type CharHit = { id: number; name: string; title: string; slug: string };

export async function findTitles(db: Db, q: string, limit: number) {
  // Khaali = sabse zyada download wale. Warna jo naam se shuru ho woh pehle
  const { results } = await db
    .prepare(
      `SELECT s.id, s.slug, s.title, s.year, c.label AS category
       FROM sources s JOIN categories c ON c.id = s.category_id
       WHERE ${LISTED} AND (?1 = '' OR instr(lower(s.title), ?1) > 0)
       ORDER BY CASE WHEN ?1 <> '' AND instr(lower(s.title), ?1) = 1 THEN 0 ELSE 1 END,
         (SELECT coalesce(sum(d.downloads), 0) FROM pack_downloads d JOIN packs p ON p.id = d.pack_id WHERE p.source_id = s.id) DESC, s.title
       LIMIT ?2`,
    )
    .bind(q, limit)
    .all<TitleHit>();
  return results;
}

export async function findCharacters(db: Db, q: string, limit: number) {
  if (!q) return [];
  const { results } = await db
    .prepare(
      `SELECT ch.id, ch.name, s.title, s.slug
       FROM characters ch JOIN sources s ON s.id = ch.source_id
       WHERE ${LISTED} AND instr(lower(ch.name), ?1) > 0
         AND ${HAS_PACK}
       ORDER BY CASE WHEN instr(lower(ch.name), ?1) = 1 THEN 0 ELSE 1 END, ch.name
       LIMIT ?2`,
    )
    .bind(q, limit)
    .all<CharHit>();
  return results;
}

/** "gojo jujutsu kaisen", "ada wong scenepacks": in shabdon ka naam se lena-dena nahi */
const FILLER = /^(packs?|scene ?packs?|clips?|clippacks?|from|the|of)$/;

/** Poora text kahin na mile tab: har shabd character + title ke naam mein kahin ho, kisi bhi order mein */
async function findByWords(db: Db, q: string) {
  const words = [...new Set(q.split(/\s+/).filter((w) => w && !FILLER.test(w)))].slice(0, 5);
  // Ek hi shabd aur wahi poora text: abhi dhoondh chuke
  if (!words.length || words[0] === q) return { chars: [], titles: [] };
  const all = (column: string) => words.map((_, i) => `instr(lower(${column}), ?${i + 1}) > 0`).join(" AND ");
  const [chars, titles] = await db.batch([
    db
      .prepare(
        `SELECT ch.id, ch.name, s.title, s.slug FROM characters ch JOIN sources s ON s.id = ch.source_id
         WHERE ${LISTED} AND ${all("ch.name || ' ' || s.title")}
           AND (${words.map((_, i) => `instr(lower(ch.name), ?${i + 1}) > 0`).join(" OR ")})
           AND ${HAS_PACK}
         ORDER BY ch.name LIMIT 25`,
      )
      .bind(...words),
    db.prepare(`SELECT s.id, s.slug, s.title, s.year, c.label AS category FROM sources s JOIN categories c ON c.id = s.category_id WHERE ${LISTED} AND ${all("s.title")} ORDER BY s.title LIMIT 25`).bind(...words),
  ]);
  return { chars: chars.results as CharHit[], titles: titles.results as TitleHit[] };
}

/**
 * Phir bhi kuch na mile: site wala hi matcher ("captn america", "jjk", "gta 6"). Sirf tab chalta hai jab SQL khaali laaya,
 * kyunki yeh saare naam padhta hai. Pehle sahi naam / short naam, woh bhi na ho tabhi galat spelling.
 */
async function findClosest(db: Db, text: string) {
  const [chars, titles] = await db.batch([
    db.prepare(
      `SELECT ch.id, ch.name, s.title, s.slug FROM characters ch JOIN sources s ON s.id = ch.source_id
       WHERE ${LISTED} AND ${HAS_PACK} ORDER BY ch.name LIMIT 3000`,
    ),
    db.prepare(`SELECT s.id, s.slug, s.title, s.year, c.label AS category FROM sources s JOIN categories c ON c.id = s.category_id WHERE ${LISTED} ORDER BY s.title LIMIT 2000`),
  ]);
  const pick = (fuzzy: boolean) => ({
    chars: closest(chars.results as CharHit[], text, (c) => c.name, fuzzy, (c) => `${c.name} ${c.title}`),
    titles: closest(titles.results as TitleHit[], text, (t) => t.title, fuzzy),
  });
  const strict = pick(false);
  return strict.chars.length || strict.titles.length ? strict : pick(true);
}

/** Matcher se chhaant ke, sabse achha match pehle. `wide`: "jjk gojo" jaise (character + title) */
function closest<T>(rows: T[], text: string, name: (row: T) => string, fuzzy: boolean, wide?: (row: T) => string): T[] {
  const q = parseQuery(text);
  if (!q) return [];
  // Sirf title ka naam likha ho toh title hi mile, uske saare characters nahi
  const useWide = wide && q.words.length > 1;
  return rows
    .map((row) => ({ row, rank: matchRank(name(row), q, fuzzy) ?? (useWide && !matchesTitle(row, q, fuzzy) ? matchRank(wide(row), q, fuzzy) : null) }))
    .filter((x) => x.rank !== null)
    .sort((a, b) => a.rank! - b.rank!)
    .slice(0, 25)
    .map((x) => x.row);
}
const matchesTitle = (row: unknown, q: NonNullable<ReturnType<typeof parseQuery>>, fuzzy: boolean) => matchRank((row as CharHit).title, q, fuzzy) !== null;

type PackLine = { id: number; type: string; spType: string | null; custom: string | null; quality: string; fps: number | null; season: string | null; size: number | null; clips: number; character: string | null; extras: string };

const PACK_SQL = `SELECT p.id, p.type, p.scenepack_type AS spType, p.scenepack_custom AS custom, p.quality, p.fps, p.season_label AS season,
  p.size_bytes AS size, p.clips, ch.name AS character,
  (SELECT json_group_array(x.name) FROM pack_characters e JOIN characters x ON x.id = e.character_id WHERE e.pack_id = p.id) AS extras
  FROM packs p LEFT JOIN characters ch ON ch.id = p.character_id`;

/** "Scenepack · 4K · 60 fps · S1 EP2 · 3.2 GB" */
function packText(p: PackLine) {
  return [packKindLabel({ type: p.type as "scenepack", scenepackType: p.spType as "normal", customType: p.custom ?? undefined }), p.quality, p.fps && `${p.fps} fps`, p.season, p.clips && plural(p.clips, p.type === "intro" ? "intro" : "clip"), p.size && formatSize(p.size)]
    .filter(Boolean)
    .join(" · ");
}

async function titleCard(db: Db, id: number): Promise<Message | null> {
  const s = await db
    .prepare(
      `SELECT s.id, s.slug, s.title, s.year, s.poster_url AS poster, c.label AS category,
              (SELECT coalesce(sum(d.downloads), 0) FROM pack_downloads d JOIN packs p ON p.id = d.pack_id WHERE p.source_id = s.id) AS downloads
       FROM sources s JOIN categories c ON c.id = s.category_id WHERE s.id = ?1 AND ${LISTED}`,
    )
    .bind(id)
    .first<{ id: number; slug: string; title: string; year: number | null; poster: string | null; category: string; downloads: number }>();
  if (!s) return null;
  const { results: packs } = await db.prepare(`${PACK_SQL} WHERE p.source_id = ?1 AND ${LIVE_PACK} ORDER BY ch.sort_order, ch.id, p.id`).bind(id).all<PackLine>();

  // Character wise: "Gojo: 3 packs (Scenepack 4K, Clip pack 1080p)"
  const groups = new Map<string, PackLine[]>();
  for (const p of packs) for (const name of [p.character ?? "", ...(JSON.parse(p.extras) as string[])]) groups.set(name, [...(groups.get(name) ?? []), p]);
  const lines = [...groups].slice(0, 12).map(([name, list]) => {
    const kinds = [...new Set(list.map((p) => `${packKindLabel({ type: p.type as "scenepack", scenepackType: p.spType as "normal", customType: p.custom ?? undefined })} ${p.quality}`))].slice(0, 3).join(", ");
    return `**[${name || "Other packs"}](${sourceUrl(s.slug, name || null)})**: ${plural(list.length, "pack")} (${kinds})`;
  });
  if (groups.size > 12) lines.push(`…and ${groups.size - 12} more characters on the site.`);

  return {
    embeds: [
      {
        title: s.title,
        url: sourceUrl(s.slug),
        color: LIME,
        description: [`${s.category}${s.year ? ` · ${s.year}` : ""} · ${plural(packs.length, "pack")} · ${plural(s.downloads, "download")}`, "", ...lines].join("\n").slice(0, 4000),
        ...(imageUrl(s.poster, 320) && { thumbnail: { url: imageUrl(s.poster, 320) } }),
        footer: { text: "Downloads happen on l4packs.com" },
      },
    ],
    components: buttons(linkButton("Open on L4Packs", sourceUrl(s.slug)), linkButton("Request a pack", `${SITE}/request?q=${encodeURIComponent(s.title)}`)),
  };
}

export async function characterCard(db: Db, id: number): Promise<Message | null> {
  const c = await db
    .prepare(
      `SELECT ch.name, ch.image_url AS image, s.slug, s.title, s.poster_url AS poster, cat.label AS category
       FROM characters ch JOIN sources s ON s.id = ch.source_id JOIN categories cat ON cat.id = s.category_id WHERE ch.id = ?1 AND ${LISTED}`,
    )
    .bind(id)
    .first<{ name: string; image: string | null; slug: string; title: string; poster: string | null; category: string }>();
  if (!c) return null;
  const { results: packs } = await db.prepare(`${PACK_SQL} WHERE (p.character_id = ?1 OR p.id IN (SELECT pack_id FROM pack_characters WHERE character_id = ?1)) AND ${LIVE_PACK} ORDER BY coalesce(p.published_at, p.created_at) DESC LIMIT 11`).bind(id).all<PackLine>();
  if (!packs.length) return null;
  const lines = packs.slice(0, 10).map((p) => `• [${packText(p)}](${packUrl(p.id)})`);
  if (packs.length > 10) lines.push("…and more on the site.");
  const thumb = imageUrl(c.image, 320) ?? imageUrl(c.poster, 320);
  return {
    embeds: [
      {
        title: `${c.name} · ${c.title}`,
        url: sourceUrl(c.slug, c.name),
        color: LIME,
        description: [`${c.category} · ${packs.length > 10 ? "10+ packs" : plural(packs.length, "pack")}`, "", ...lines].join("\n"),
        ...(thumb && { thumbnail: { url: thumb } }),
        footer: { text: "Downloads happen on l4packs.com" },
      },
    ],
    components: buttons(linkButton(`${c.name} packs`, sourceUrl(c.slug, c.name)), linkButton(`All ${c.title}`, sourceUrl(c.slug))),
  };
}

/** Member ka likha text embed mein: markdown band, warna "l4 [Free Nitro](link)" bot ke naam se link bana deta */
const plain = (s: string) => s.replace(/[\\`*_~|<>[\]()#]/g, "\\$&");

function nothingFound(text: string, kind: "packs" | "music"): Message {
  // Packs na mile: yahin Discord mein request ka form. Music ke liye request nahi hoti, sirf site
  const packs = kind === "packs";
  return {
    embeds: [
      {
        color: 0x2b2d31,
        description: packs ? `Nothing found for **${plain(cut(text, 80))}** yet.\nRequest it and get a DM when it drops.` : `No track called **${plain(cut(text, 80))}** in the L4Packs library yet.`,
      },
    ],
    components: buttons(
      packs && { type: 2, style: 1, label: "Request it", custom_id: `req:form:t:${text.slice(0, 80)}` },
      packs ? linkButton("Browse all packs", SITE) : linkButton("Browse the music", `${SITE}/music`),
    ),
  };
}

/* ---------------- Search form + results (pages) ---------------- */

/** Ek page pe itne results. Dropdown (25 tak) se ek kholo */
const PER_PAGE = 8;
/** custom_id mein query (Discord ki had 100 characters) */
const QUERY_MAX = 80;

/** "Search" button ka form. kind: packs (#pack-search) ya music (#audio-search) */
export function searchModal(kind: "packs" | "music") {
  return {
    type: 9,
    data: {
      custom_id: kind === "packs" ? "sr:q" : "mu:q",
      title: kind === "packs" ? "Search packs" : "Search music",
      components: [
        {
          type: 18,
          label: kind === "packs" ? "Character or title" : "Song or artist",
          component: { type: 4, custom_id: "q", style: 1, max_length: QUERY_MAX, required: true, placeholder: kind === "packs" ? "Ada Wong, Jujutsu Kaisen…" : "Song name or artist" },
        },
      ],
    },
  };
}

/** Prev / Next buttons. custom_id: "<prefix>:p:<page>:<query>" */
function pager(prefix: "sr" | "mu", q: string, page: number, total: number) {
  const pages = Math.ceil(total / PER_PAGE);
  if (pages < 2) return [];
  const id = (n: number) => `${prefix}:p:${n}:${q}`.slice(0, 100);
  return buttons(
    { type: 2, style: 2, label: "Previous", custom_id: id(page - 1), disabled: page <= 0 },
    { type: 2, style: 2, label: `Page ${page + 1} of ${pages}`, custom_id: `${prefix}:noop`, disabled: true },
    { type: 2, style: 2, label: "Next", custom_id: id(page + 1), disabled: page >= pages - 1 },
  );
}

/**
 * "l4 ada wong", "L4: ada wong", "@L4Packs ada wong" → "ada wong". Khaali string = sirf "l4" / mention likha. null = humse baat nahi.
 * `ids`: bot ka user + uska apna role (Discord "@L4Packs" pe dono dikhata hai, log koi bhi chun lete hain).
 */
export function typedQuery(content: string, ids: { user: string; role?: string | null }): string | null {
  const text = content.replace(/\s+/g, " ").trim();
  const prefix = text.match(/^l4(?:[\s:,]+(.*))?$/i);
  if (prefix) return (prefix[1] ?? "").trim().slice(0, QUERY_MAX);
  const mentions = [`<@${ids.user}>`, `<@!${ids.user}>`, ...(ids.role ? [`<@&${ids.role}>`] : [])];
  if (!mentions.some((m) => text.includes(m))) return null;
  const rest = mentions.reduce((t, m) => t.replaceAll(m, " "), text).replace(/\s+/g, " ").trim();
  // "@L4Packs l4 gojo" bhi chale
  return rest.replace(/^l4(?:[\s:,]+|$)/i, "").slice(0, QUERY_MAX);
}

export const searchHint: Message = { embeds: [{ color: LIME, description: "Type `l4` and a character or a title, like `l4 ada wong`." }] };

type Hit = { value: string; label: string; line: string };

/**
 * Pack search: ek hi match (naam bilkul wahi, ya sirf ek mila) = seedha card. Kai = list + dropdown + pages.
 * `page` = Prev / Next se.
 */
export async function packSearch(db: Db, raw: unknown, page = 0): Promise<Message> {
  const text = typeof raw === "string" ? raw.trim().slice(0, QUERY_MAX) : "";
  const q = clean(text);
  if (!q) return nothingFound(text || "that", "packs");
  let [chars, titles] = await Promise.all([findCharacters(db, q, 25), findTitles(db, q, 25)]);
  if (!chars.length && !titles.length) ({ chars, titles } = await findByWords(db, q));
  if (!chars.length && !titles.length) ({ chars, titles } = await findClosest(db, text));
  if (page === 0) {
    const exactTitle = titles.find((t) => t.title.toLowerCase() === q);
    const exactChar = chars.filter((c) => c.name.toLowerCase() === q);
    if (exactTitle) return (await titleCard(db, exactTitle.id)) ?? nothingFound(text, "packs");
    if (exactChar.length === 1 || (chars.length === 1 && !titles.length)) return (await characterCard(db, (exactChar[0] ?? chars[0]).id)) ?? nothingFound(text, "packs");
    if (titles.length === 1 && !chars.length) return (await titleCard(db, titles[0].id)) ?? nothingFound(text, "packs");
  }
  const hits: Hit[] = [
    ...chars.map((c) => ({ value: `c:${c.id}`, label: cut(`${c.name} · ${c.title}`), line: `[${c.name}](${sourceUrl(c.slug, c.name)}) · ${c.title}` })),
    ...titles.map((t) => ({ value: `s:${t.id}`, label: cut(`${t.title} (${t.category})`), line: `[${t.title}](${sourceUrl(t.slug)}) · ${t.category}${t.year ? ` · ${t.year}` : ""}` })),
  ];
  if (!hits.length) return nothingFound(text, "packs");
  return resultList("sr", text, hits, page, `Results for "${plain(cut(text, 60))}"`, linkButton("Search on L4Packs", `${SITE}/search?q=${encodeURIComponent(text)}`));
}

function resultList(prefix: "sr" | "mu", text: string, hits: Hit[], rawPage: number, title: string, more: Record<string, unknown>): Message {
  const pages = Math.ceil(hits.length / PER_PAGE);
  const page = Math.min(Math.max(0, rawPage), pages - 1);
  const shown = hits.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);
  return {
    embeds: [{ title, color: LIME, description: `${shown.map((h) => h.line).join("\n")}\n\n-# Pick one below to see the details. Downloads happen on l4packs.com.` }],
    components: [
      { type: 1, components: [{ type: 3, custom_id: `${prefix}:pick`, placeholder: "Open one", options: shown.map((h) => ({ label: h.label, value: h.value })) }] },
      ...pager(prefix, text.slice(0, QUERY_MAX), page, hits.length),
      ...buttons(more),
    ],
  };
}

/** Dropdown se chuna: c:<id> / s:<id> / k:<id> → card */
export async function openHit(db: Db, value: string): Promise<Message | null> {
  const m = value.match(/^([csk]):(\d{1,9})$/);
  if (!m) return null;
  const id = Number(m[2]);
  if (m[1] === "s") return titleCard(db, id);
  if (m[1] === "c") return characterCard(db, id);
  const row = await db.prepare(`${MUSIC_SQL} WHERE r.id = ?1 AND r.kind = 'music' AND ${LIVE_KIT}`).bind(id).first<MusicRow>();
  return row ? musicCard(row) : null;
}

/* ---------------- Music (#audio-search) ---------------- */

type MusicRow = { id: number; title: string; artist: string | null; grp: string | null; seconds: number | null; size: number | null };

const MUSIC_SQL = `SELECT r.id, r.title, r.artist, g.label AS grp, r.duration_seconds AS seconds, r.size_bytes AS size
  FROM resources r LEFT JOIN kit_groups g ON g.kind = r.kind AND g.id = r.group_id`;

const length = (s: number | null) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}` : null);
const musicUrl = (title: string) => `${SITE}/music?q=${encodeURIComponent(title.slice(0, 80))}`;

function musicCard(r: MusicRow): Message {
  return {
    embeds: [
      {
        title: r.title,
        url: musicUrl(r.title),
        color: LIME,
        description: [r.artist && `by **${r.artist}**`, r.grp, length(r.seconds), r.size && formatSize(r.size)].filter(Boolean).join(" · "),
        footer: { text: "Listen, preview and download on l4packs.com" },
      },
    ],
    components: buttons(linkButton("Listen and download", musicUrl(r.title)), linkButton("All music", `${SITE}/music`)),
  };
}

/** Music library mein: title ya artist */
export async function musicSearch(db: Db, raw: unknown, page = 0): Promise<Message> {
  const text = typeof raw === "string" ? raw.trim().slice(0, QUERY_MAX) : "";
  const q = clean(text);
  if (!q) return nothingFound(text || "that", "music");
  let { results } = await db
    .prepare(
      `${MUSIC_SQL} WHERE r.kind = 'music' AND ${LIVE_KIT} AND instr(lower(r.title || ' ' || coalesce(r.artist, '')), ?1) > 0
       ORDER BY CASE WHEN instr(lower(r.title), ?1) = 1 THEN 0 ELSE 1 END,
         (SELECT coalesce(sum(d.downloads), 0) FROM resource_downloads d WHERE d.resource_id = r.id) DESC, r.id DESC
       LIMIT 40`,
    )
    .bind(q)
    .all<MusicRow>();
  if (!results.length) {
    // Galat spelling ya shabd ulte: saare tracks mein matcher
    const all = (await db.prepare(`${MUSIC_SQL} WHERE r.kind = 'music' AND ${LIVE_KIT} ORDER BY r.id DESC LIMIT 3000`).all<MusicRow>()).results;
    const name = (r: MusicRow) => `${r.title} ${r.artist ?? ""}`;
    results = closest(all, text, name, false);
    if (!results.length) results = closest(all, text, name, true);
  }
  if (!results.length) return nothingFound(text, "music");
  const exact = results.filter((r) => r.title.toLowerCase() === q);
  if (page === 0 && (results.length === 1 || exact.length === 1)) return musicCard(exact[0] ?? results[0]);
  const hits = results.map((r) => ({
    value: `k:${r.id}`,
    label: cut(r.artist ? `${r.title} · ${r.artist}` : r.title),
    line: `[${r.title}](${musicUrl(r.title)})${r.artist ? ` · ${r.artist}` : ""}${r.seconds ? ` · ${length(r.seconds)}` : ""}${r.size ? ` · ${formatSize(r.size)}` : ""}`,
  }));
  return resultList("mu", text, hits, page, `Music: "${plain(cut(text, 60))}"`, linkButton("All music", `${SITE}/music`));
}
