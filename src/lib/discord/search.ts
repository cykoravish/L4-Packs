// Discord D3: /search, creator kit commands, /trending, /new, /profile. Seedha D1 se (worker.ts, Next ke bina).
// Sab downloads website pe hote hain (client): bot sirf details + website ke buttons deta hai.
// Sirf wahi dikhta hai jo site pe hai: published title, approve ho chuka, kam se kam ek published pack.

import { addDays, statsDay } from "../stats-rules";
import { defaultDownloadSettings, parseDownloadSettings, periodWindow, thisPeriod } from "../download-rules";
import { packKindLabel } from "../pack-meta";
import { formatCount, formatSize } from "../utils";
import { kitCommands } from "./commands";
import { buttons, discordTime, imageUrl, linkButton, packUrl, SITE, sourceUrl } from "./links";

type Db = D1Database;
export const LIME = 0xc3ef2e;
const MAX_CHOICES = 25;

/** Site pe dikhne wala title (site.ts listed() jaisa) */
const LISTED = `s.published = 1 AND s.pending = 0
  AND EXISTS (SELECT 1 FROM packs p WHERE p.source_id = s.id AND p.status = 'published' AND p.deleted_at IS NULL)`;
const LIVE_PACK = `p.status = 'published' AND p.deleted_at IS NULL`;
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

async function findTitles(db: Db, q: string, limit: number) {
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
         AND EXISTS (SELECT 1 FROM packs p WHERE p.character_id = ch.id AND ${LIVE_PACK})
       ORDER BY CASE WHEN instr(lower(ch.name), ?1) = 1 THEN 0 ELSE 1 END, ch.name
       LIMIT ?2`,
    )
    .bind(q, limit)
    .all<CharHit>();
  return results;
}

/** Type karte waqt: characters + titles mila ke (max 25) */
export async function searchSuggestions(db: Db, raw: unknown): Promise<Choice[]> {
  const q = clean(raw);
  const [chars, titles] = await Promise.all([findCharacters(db, q, 12), findTitles(db, q, q ? 12 : MAX_CHOICES)]);
  return [
    ...chars.map((c) => ({ name: cut(`${c.name} · ${c.title}`), value: `c:${c.id}` })),
    ...titles.map((t) => ({ name: cut(`${t.title} (${t.category}${t.year ? `, ${t.year}` : ""})`), value: `s:${t.id}` })),
  ].slice(0, MAX_CHOICES);
}

type PackLine = { id: number; type: string; spType: string | null; custom: string | null; quality: string; fps: number | null; season: string | null; size: number | null; clips: number; character: string | null };

const PACK_SQL = `SELECT p.id, p.type, p.scenepack_type AS spType, p.scenepack_custom AS custom, p.quality, p.fps, p.season_label AS season,
  p.size_bytes AS size, p.clips, ch.name AS character
  FROM packs p LEFT JOIN characters ch ON ch.id = p.character_id`;

/** "Scenepack · 4K · 60 fps · S1 EP2 · 3.2 GB" */
function packText(p: PackLine) {
  return [packKindLabel({ type: p.type as "scenepack", scenepackType: p.spType as "normal", customType: p.custom ?? undefined }), p.quality, p.fps && `${p.fps} fps`, p.season, p.type === "clippack" && p.clips && plural(p.clips, "clip"), p.size && formatSize(p.size)]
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
  for (const p of packs) groups.set(p.character ?? "", [...(groups.get(p.character ?? "") ?? []), p]);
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
  const { results: packs } = await db.prepare(`${PACK_SQL} WHERE p.character_id = ?1 AND ${LIVE_PACK} ORDER BY coalesce(p.published_at, p.created_at) DESC LIMIT 11`).bind(id).all<PackLine>();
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

function nothingFound(text: string, label: string): Message {
  // Packs na mile: yahin Discord mein request ka form (D4). Kit ke liye request nahi hoti, sirf site
  const packs = label === "all packs";
  return {
    embeds: [
      {
        color: 0x2b2d31,
        description: packs ? `Nothing found for **${cut(text, 80)}** yet.\nRequest it and get a DM when it drops.` : `Nothing found for **${cut(text, 80)}** yet.`,
      },
    ],
    components: buttons(
      packs && { type: 2, style: 1, label: "Request it", custom_id: `req:form:t:${text.slice(0, 80)}` },
      linkButton(`Browse ${label}`, SITE),
    ),
  };
}

/** /search ka jawab. List se chuna (s:12 / c:40) = seedha card. Apna likha = ek hi mila toh card, warna list */
export async function searchResult(db: Db, raw: unknown): Promise<Message> {
  const value = typeof raw === "string" ? raw.trim().slice(0, 100) : "";
  const pick = value.match(/^([sc]):(\d{1,9})$/);
  if (pick) {
    const card = pick[1] === "s" ? await titleCard(db, Number(pick[2])) : await characterCard(db, Number(pick[2]));
    if (card) return card;
  }
  const q = clean(value);
  if (!q) return nothingFound(value || "that", "all packs");
  const [chars, titles] = await Promise.all([findCharacters(db, q, 6), findTitles(db, q, 6)]);
  const exactTitle = titles.find((t) => t.title.toLowerCase() === q);
  const exactChar = chars.filter((c) => c.name.toLowerCase() === q);
  if (exactTitle) return (await titleCard(db, exactTitle.id)) ?? nothingFound(value, "all packs");
  if (exactChar.length === 1 || (chars.length === 1 && !titles.length)) return (await characterCard(db, (exactChar[0] ?? chars[0]).id)) ?? nothingFound(value, "all packs");
  if (titles.length === 1 && !chars.length) return (await titleCard(db, titles[0].id)) ?? nothingFound(value, "all packs");
  if (!chars.length && !titles.length) return nothingFound(value, "all packs");

  // Kai mile: list (link ke saath)
  const lines = [
    ...chars.map((c) => `🎭 [${c.name}](${sourceUrl(c.slug, c.name)}) · ${c.title}`),
    ...titles.map((t) => `🎬 [${t.title}](${sourceUrl(t.slug)}) · ${t.category}${t.year ? ` · ${t.year}` : ""}`),
  ];
  return {
    embeds: [{ title: `Results for "${cut(value, 60)}"`, color: LIME, description: `${lines.join("\n")}\n\n-# Pick a suggestion while typing to see the packs.`, footer: { text: "Downloads happen on l4packs.com" } }],
    components: buttons(linkButton("Search on L4Packs", `${SITE}/search?q=${encodeURIComponent(value)}`)),
  };
}

// ---------- Creator kit (/music, /sfx, /voiceline, /pictures, /tutorials) ----------
type KitRow = {
  id: number;
  title: string;
  artist: string | null;
  grp: string | null;
  level: string | null;
  width: number | null;
  height: number | null;
  seconds: number | null;
  image: string | null;
  url: string | null;
  character: string | null;
  source: string | null;
  sourceSlug: string | null;
};

const KIT_SQL = `SELECT r.id, r.title, r.artist, g.label AS grp, r.level, r.width, r.height, r.duration_seconds AS seconds, r.image_url AS image,
  CASE WHEN r.kind = 'tutorial' THEN r.external_url END AS url, coalesce(ch.name, r.new_character) AS character, s.title AS source, s.slug AS sourceSlug
  FROM resources r
  LEFT JOIN kit_groups g ON g.kind = r.kind AND g.id = r.group_id
  LEFT JOIN characters ch ON ch.id = r.character_id
  LEFT JOIN sources s ON s.id = r.source_id`;

/** Title, artist, character, title ka naam: kisi mein bhi mile */
const KIT_MATCH = `(?2 = '' OR instr(lower(r.title || ' ' || coalesce(r.artist, '') || ' ' || coalesce(ch.name, r.new_character, '') || ' ' || coalesce(s.title, '')), ?2) > 0)`;

async function findKit(db: Db, kind: string, q: string, limit: number) {
  const { results } = await db
    .prepare(
      `${KIT_SQL} WHERE r.kind = ?1 AND ${LIVE_KIT} AND ${KIT_MATCH}
       ORDER BY CASE WHEN ?2 <> '' AND instr(lower(r.title), ?2) = 1 THEN 0 ELSE 1 END,
         (SELECT coalesce(sum(d.downloads), 0) FROM resource_downloads d WHERE d.resource_id = r.id) DESC, r.id DESC
       LIMIT ?3`,
    )
    .bind(kind, q, limit)
    .all<KitRow>();
  return results;
}

const length = (s: number | null) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}` : null);

/** Suggestion ki line: "Title · Artist", "Line · Gojo", "Title · Stills"… */
function kitLabel(kind: string, r: KitRow) {
  const extra = kind === "music" ? r.artist : kind === "voice-line" ? [r.character, r.source].filter(Boolean).join(", ") : r.grp;
  return cut(extra ? `${r.title} · ${extra}` : r.title);
}

export async function kitSuggestions(db: Db, command: string, raw: unknown): Promise<Choice[]> {
  const k = kitCommands.find((c) => c.name === command);
  if (!k) return [];
  const rows = await findKit(db, k.kind, clean(raw), MAX_CHOICES);
  return rows.map((r) => ({ name: kitLabel(k.kind, r), value: `k:${r.id}` }));
}

const kitPageUrl = (page: string, title: string) => `${SITE}${page}?q=${encodeURIComponent(title.slice(0, 80))}`;

function kitCard(k: (typeof kitCommands)[number], r: KitRow): Message {
  const facts: string[] = [];
  if (k.kind === "music") facts.push(...[r.artist && `by **${r.artist}**`, r.grp, length(r.seconds)].filter((x): x is string => Boolean(x)));
  if (k.kind === "sfx") facts.push(...[r.grp && `Folder: ${r.grp}`, length(r.seconds)].filter((x): x is string => Boolean(x)));
  if (k.kind === "voice-line") facts.push(...[r.character, r.source, length(r.seconds)].filter((x): x is string => Boolean(x)));
  if (k.kind === "picture") facts.push(...[r.grp, r.width && r.height && `${r.width}×${r.height}`, r.source].filter((x): x is string => Boolean(x)));
  if (k.kind === "tutorial") facts.push(...[r.grp, r.level && r.level[0].toUpperCase() + r.level.slice(1)].filter((x): x is string => Boolean(x)));
  const big = k.kind === "picture" ? imageUrl(r.image, 1280) : k.kind === "tutorial" ? imageUrl(r.image, 640) : null;
  return {
    embeds: [
      {
        title: r.title,
        url: kitPageUrl(k.page, r.title),
        color: LIME,
        description: `${k.label} · ${facts.join(" · ")}`,
        ...(big && { image: { url: big } }),
        footer: { text: k.kind === "tutorial" ? "Free tutorial picked by L4Packs" : "Listen, preview and download on l4packs.com" },
      },
    ],
    components: buttons(
      linkButton(k.kind === "tutorial" ? "Open on L4Packs" : k.kind === "picture" ? "View and download" : "Listen and download", kitPageUrl(k.page, r.title)),
      k.kind === "tutorial" && r.url ? linkButton("Watch on YouTube", r.url) : null,
    ),
  };
}

export async function kitResult(db: Db, command: string, raw: unknown): Promise<Message> {
  const k = kitCommands.find((c) => c.name === command);
  if (!k) return { content: "This command isn't available." };
  const value = typeof raw === "string" ? raw.trim().slice(0, 100) : "";
  const pick = value.match(/^k:(\d{1,9})$/);
  if (pick) {
    const row = await db.prepare(`${KIT_SQL} WHERE r.id = ?1 AND r.kind = ?2 AND ${LIVE_KIT}`).bind(Number(pick[1]), k.kind).first<KitRow>();
    if (row) return kitCard(k, row);
  }
  const q = clean(value);
  const rows = await findKit(db, k.kind, q, 8);
  if (!rows.length) return nothingFound(value || "that", k.label.toLowerCase());
  const exact = rows.filter((r) => r.title.toLowerCase() === q);
  if (rows.length === 1 || exact.length === 1) return kitCard(k, exact[0] ?? rows[0]);
  return {
    embeds: [
      {
        title: `${k.label}: "${cut(value, 60)}"`,
        color: LIME,
        description: `${rows.map((r) => `• [${kitLabel(k.kind, r)}](${kitPageUrl(k.page, r.title)})`).join("\n")}\n\n-# Pick a suggestion while typing to see one in detail.`,
      },
    ],
    components: buttons(linkButton(`All ${k.label.toLowerCase().replace("sfx", "SFX")}`, `${SITE}${k.page}`)),
  };
}

// ---------- /trending, /new ----------
export async function trending(db: Db): Promise<Message> {
  const from = addDays(statsDay(), -6);
  const { results } = await db
    .prepare(
      `SELECT s.slug, s.title, c.label AS category,
              (SELECT coalesce(sum(d.downloads), 0) FROM pack_downloads d JOIN packs p ON p.id = d.pack_id WHERE p.source_id = s.id AND ${LIVE_PACK} AND d.day >= ?1) AS week
       FROM sources s JOIN categories c ON c.id = s.category_id
       WHERE ${LISTED}
       ORDER BY week DESC, s.id DESC LIMIT 10`,
    )
    .bind(from)
    .all<{ slug: string; title: string; category: string; week: number }>();
  if (!results.length) return { content: "Nothing on the site yet." };
  const medal = ["🥇", "🥈", "🥉"];
  const lines = results.map((t, i) => `${medal[i] ?? `**${i + 1}.**`} [${t.title}](${sourceUrl(t.slug)}) · ${t.category}${t.week ? ` · ${plural(t.week, "download")}` : ""}`);
  return {
    embeds: [{ title: "Trending this week", url: `${SITE}/trending`, color: LIME, description: lines.join("\n"), footer: { text: "Downloads in the last 7 days" } }],
    components: buttons(linkButton("This week's chart", `${SITE}/trending`)),
  };
}

export async function newest(db: Db): Promise<Message> {
  const { results } = await db
    .prepare(
      `${PACK_SQL.replace("SELECT ", "SELECT s.title AS title, coalesce(p.published_at, p.created_at) AS at, ")}
       JOIN sources s ON s.id = p.source_id
       WHERE ${LIVE_PACK} AND ${LISTED}
       ORDER BY coalesce(p.published_at, p.created_at) DESC, p.id DESC LIMIT 10`,
    )
    .all<PackLine & { title: string; at: string }>();
  if (!results.length) return { content: "No packs on the site yet." };
  const lines = results.map((p) => `• [${p.character ? `${p.character} · ` : ""}${p.title}](${packUrl(p.id)}) · ${packText(p)} ${discordTime(p.at)}`);
  return {
    embeds: [{ title: "Fresh drops", url: `${SITE}/new`, color: LIME, description: lines.join("\n").slice(0, 4000) }],
    components: buttons(linkButton("All fresh drops", `${SITE}/new`)),
  };
}

// ---------- /profile (sirf use dikhe) ----------
export async function profile(db: Db, discordId: string): Promise<Message> {
  const u = await db
    .prepare(
      `SELECT u.id, u.name, u.role, u.status, u.created_at AS since FROM accounts a JOIN users u ON u.id = a.user_id
       WHERE a.provider_id = 'discord' AND a.account_id = ?1`,
    )
    .bind(discordId)
    .first<{ id: string; name: string; role: string; status: string; since: string }>();
  if (!u)
    return {
      flags: 64,
      content: "You don't have an L4Packs account yet. Log in on the website with this Discord account, it takes one click.",
      components: buttons(linkButton("Log in on L4Packs", `${SITE}/account`)),
    };

  const row = await db.prepare("SELECT value FROM settings WHERE key = 'downloads'").first<{ value: string }>();
  let settings = defaultDownloadSettings;
  try {
    settings = (row && parseDownloadSettings({ ...defaultDownloadSettings, ...JSON.parse(row.value) })) || defaultDownloadSettings;
  } catch {}
  const win = periodWindow(settings.freePeriod);
  const [used, total, saved, blocked] = await db.batch<{ n: number }>([
    db.prepare("SELECT count(*) AS n FROM download_events WHERE user_id = ?1 AND free = 1 AND created_at >= ?2").bind(u.id, win.from),
    db.prepare("SELECT count(*) AS n FROM download_events WHERE user_id = ?1").bind(u.id),
    db.prepare("SELECT count(*) AS n FROM saved_packs WHERE user_id = ?1").bind(u.id),
    db.prepare("SELECT count(*) AS n FROM download_blocks WHERE user_id = ?1").bind(u.id),
  ]);
  const n = (r: D1Result<{ n: number }>) => r.results[0]?.n ?? 0;
  const owner = u.role === "owner";
  // Phase 8 (Patreon) tak Premium kisi ke paas nahi (downloads.ts isPremium jaisa)
  const premium = false;
  const left = Math.max(0, settings.freeLimit - n(used));
  const reset = `<t:${Math.floor(win.reset.getTime() / 1000)}:R>`;
  const free =
    u.status === "banned"
      ? "This account is banned."
      : n(blocked)
        ? "Downloads are turned off for your account. Contact support."
        : owner || premium
          ? "Unlimited"
          : `**${left} of ${settings.freeLimit}** left ${thisPeriod[settings.freePeriod]} · ${left < settings.freeLimit ? `refills ${reset}` : "full"}`;
  const role = { owner: "Owner", staff: "Staff", creator: "Creator" }[u.role] ?? "Member";
  return {
    flags: 64,
    embeds: [
      {
        title: u.name,
        url: `${SITE}/account`,
        color: LIME,
        fields: [
          { name: "Free downloads", value: free, inline: false },
          { name: "Premium", value: premium ? "Active" : owner ? "Not needed (owner)" : `Not active · [See L4 Premium](${SITE}/premium)`, inline: true },
          { name: "Account", value: `${role} · since ${discordTime(u.since)}`, inline: true },
          { name: "Downloads", value: formatCount(n(total)), inline: true },
          { name: "Saved packs", value: formatCount(n(saved)), inline: true },
        ],
        footer: { text: "Only you can see this" },
      },
    ],
    components: buttons(linkButton("My account", `${SITE}/account`), linkButton("Download history", `${SITE}/account/downloads`)),
  };
}
