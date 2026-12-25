import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { characterSlug, FALLBACK_POSTER, L4_TEAM, type Catalog, type Creator, type Category, type CategoryId, type CharacterEntry, type Pack, type SiteNav, type Source } from "@/lib/catalog";
import { withCounts, type KitAudio, type KitData, type KitTutorial } from "@/lib/kit-pages";
import { youtubeId, type KitKind } from "@/lib/kit-rules";
import { AUDIO_PATH, PICTURE_PATH } from "@/lib/upload-rules";
import type { Clip } from "@/lib/clips";
import { formatLength } from "@/lib/pack-rules";
import { addDays, statsDay } from "@/lib/stats-rules";
import { formatAgo } from "@/lib/utils";
import { getDb } from "../d1";
import { readPremium } from "@/lib/patreon";
import { planOf } from "@/lib/premium-rules";
import { getDownloadSettingsFresh } from "./downloads";
import { getSiteSettings } from "./site-settings";
import { parseDbTime } from "../types";
import { parseDiscordSettings } from "@/lib/discord/settings";

/**
 * Public site ka saara data (Phase 4). Ek hi cached load (titles + characters + packs + download totals): pages
 * ISR hain, toh yeh sirf page dobara banne pe chalta hai, har visitor pe nahi.
 * Admin mein kuch bhi badla → runAction() "catalog" tag expire karta hai (lib/admin-action.ts) → agli visit pe naya.
 * Bina admin ke bhi har ghante naya (download counts ke liye).
 */
export const CATALOG_TAG = "catalog";

type CategoryRow = { id: CategoryId; slug: string; label: string; plural: string; description: string; groupLabel: string; people: number; ambient: number };
type SourceRow = { id: number; slug: string; title: string; category: CategoryId; year: number | null; description: string; poster: string | null; backdrop: string | null; status: Source["status"] | null };
type CharacterRow = { id: number; sourceId: number; name: string; image: string | null; sort: number };
type PackRow = {
  id: number;
  sourceId: number;
  characterId: number | null;
  type: Pack["type"];
  spType: Pack["scenepackType"] | null;
  custom: string | null;
  processing: Pack["processing"] | null;
  format: Pack["format"] | null;
  quality: Pack["quality"];
  fps: number | null;
  season: string | null;
  audio: Pack["audio"] | null;
  seconds: number | null;
  clips: number;
  size: number | null;
  credit: string;
  description: string;
  host: Pack["host"];
  thumb: string | null;
  preview: string | null;
  publishedAt: string | null;
  createdAt: string;
  uploaderId: string | null;
  uploader: string | null;
  downloads: number;
  week: number;
  prev: number;
};
type UploaderRow = { id: string; name: string; image: string | null; role: string; kit: number; kitDownloads: number };
type Raw = {
  categories: CategoryRow[];
  sources: SourceRow[];
  characters: CharacterRow[];
  packs: PackRow[];
  kit: { kind: KitKind; n: number }[];
  uploaders: UploaderRow[];
};

const loadRaw = unstable_cache(
  async (): Promise<Raw> => {
    const db = await getDb();
    const today = statsDay();
    const weekStart = addDays(today, -6);
    const prevStart = addDays(today, -13);
    const [categories, sources, characters, packs, kit, uploaders] = await db.batch([
      db.prepare(
        `SELECT id, slug, label, plural, description, group_label AS groupLabel, people, ambient FROM categories ORDER BY sort_order, id`,
      ),
      db.prepare(
        `SELECT id, slug, title, category_id AS category, year, description, poster_url AS poster, backdrop_url AS backdrop, status
         FROM sources WHERE published = 1 ORDER BY title COLLATE NOCASE`,
      ),
      db.prepare(
        `SELECT c.id, c.source_id AS sourceId, c.name, c.image_url AS image, c.sort_order AS sort
         FROM characters c JOIN sources s ON s.id = c.source_id WHERE s.published = 1 ORDER BY c.sort_order, c.id`,
      ),
      // Download totals ek hi pass mein (har pack pe alag subquery nahi)
      db
        .prepare(
          `SELECT p.id, p.source_id AS sourceId, p.character_id AS characterId, p.type, p.scenepack_type AS spType, p.scenepack_custom AS custom,
                  p.processing, p.format, p.quality, p.fps, p.season_label AS season, p.audio, p.duration_seconds AS seconds, p.clips,
                  p.size_bytes AS size, p.credit, p.description, p.host, p.thumb_url AS thumb, p.preview_url AS preview,
                  p.published_at AS publishedAt, p.created_at AS createdAt, p.uploaded_by AS uploaderId, u.name AS uploader,
                  coalesce(d.downloads, 0) AS downloads, coalesce(d.week, 0) AS week, coalesce(d.prev, 0) AS prev
           FROM packs p
           JOIN sources s ON s.id = p.source_id
           LEFT JOIN users u ON u.id = p.uploaded_by
           LEFT JOIN (SELECT pack_id, sum(downloads) AS downloads, sum(downloads) FILTER (WHERE day >= ?1) AS week,
                             sum(downloads) FILTER (WHERE day >= ?2 AND day < ?1) AS prev
                      FROM pack_downloads GROUP BY pack_id) d ON d.pack_id = p.id
           WHERE p.status = 'published' AND p.deleted_at IS NULL AND s.published = 1
           ORDER BY coalesce(p.published_at, p.created_at) DESC, p.id DESC`,
        )
        .bind(weekStart, prevStart),
      db.prepare(`SELECT kind, count(*) AS n FROM resources WHERE status = 'published' AND deleted_at IS NULL GROUP BY kind`),
      // Jinke published packs / kit files hain (creators page), kit ki ginti + downloads ke saath
      db.prepare(
        `SELECT u.id, u.name, u.image, u.role, coalesce(k.n, 0) AS kit, coalesce(k.downloads, 0) AS kitDownloads
         FROM users u
         LEFT JOIN (SELECT r.uploaded_by, count(*) AS n, sum(coalesce(d.downloads, 0)) AS downloads
                    FROM resources r
                    LEFT JOIN (SELECT resource_id, sum(downloads) AS downloads FROM resource_downloads GROUP BY resource_id) d ON d.resource_id = r.id
                    WHERE r.status = 'published' AND r.deleted_at IS NULL GROUP BY r.uploaded_by) k ON k.uploaded_by = u.id
         WHERE k.n > 0 OR u.id IN (SELECT uploaded_by FROM packs WHERE status = 'published' AND deleted_at IS NULL)`,
      ),
    ]);
    return {
      categories: categories.results as CategoryRow[],
      sources: sources.results as SourceRow[],
      characters: characters.results as CharacterRow[],
      packs: packs.results as PackRow[],
      kit: kit.results as Raw["kit"],
      uploaders: uploaders.results as UploaderRow[],
    };
  },
  ["site-catalog-v1"],
  { tags: [CATALOG_TAG], revalidate: 3600 },
);

const gb = (bytes: number | null) => (bytes ? Math.max(0.1, Math.round(bytes / 1e8) / 10) : 0);

/** Poora catalog, site ki shapes mein. Ek request mein ek hi baar banta hai (React cache). */
export const getCatalog = cache(async (): Promise<Catalog> => {
  const raw = await loadRaw();
  const now = Date.now();
  const sourceById = new Map(raw.sources.map((s) => [s.id, s]));
  const characterById = new Map(raw.characters.map((c) => [c.id, c]));
  const uploaderById = new Map(raw.uploaders.map((u) => [u.id, u]));
  const creatorSlugFor = (r: PackRow, credit: string) => {
    const u = r.uploaderId ? uploaderById.get(r.uploaderId) : undefined;
    // Owner ka upload: "L4 Team" credit = team profile; kisi aur ka naam likha ho toh link nahi
    if (!u || u.role === "owner") return credit === L4_TEAM.name ? L4_TEAM.slug : null;
    return uploaderSlug(u);
  };

  const packs: Pack[] = [];
  for (const r of raw.packs) {
    const s = sourceById.get(r.sourceId);
    if (!s) continue;
    const c = r.characterId ? characterById.get(r.characterId) : undefined;
    const poster = s.poster ?? FALLBACK_POSTER;
    const name = c?.name ?? s.title;
    const published = parseDbTime(r.publishedAt ?? r.createdAt).getTime();
    packs.push({
      id: String(r.id),
      character: name,
      characterSlug: characterSlug(name),
      sourceSlug: s.slug,
      sourceTitle: s.title,
      category: s.category,
      type: r.type,
      quality: r.quality,
      sizeGb: gb(r.size),
      ...(r.type === "clippack" && { clips: r.clips, processing: r.processing ?? "raw", format: r.format ?? "combined" }),
      ...(r.type === "scenepack" && { scenepackType: r.spType ?? "normal", ...(r.custom && { customType: r.custom }) }),
      downloads: r.downloads,
      week: r.week,
      ago: formatAgo(now - published),
      published,
      thumb: r.thumb ?? s.backdrop ?? poster,
      image: c?.image ?? poster,
      preview: r.preview,
      ...(r.season && { season: r.season }),
      ...(r.audio && { audio: r.audio }),
      duration: r.seconds ? formatLength(r.seconds) : "—",
      fps: r.fps ?? 0,
      credit: r.credit || r.uploader || L4_TEAM.name,
      creatorId: r.uploaderId,
      creatorSlug: creatorSlugFor(r, r.credit || r.uploader || L4_TEAM.name),
      host: r.host,
      description: r.description,
    });
  }

  // Title ke totals + kin characters ke packs hain
  const perSource = new Map<number, { packs: number; downloads: number; week: number; prev: number; names: Set<string> }>();
  for (const r of raw.packs) {
    const t = perSource.get(r.sourceId) ?? { packs: 0, downloads: 0, week: 0, prev: 0, names: new Set<string>() };
    t.packs += 1;
    t.downloads += r.downloads;
    t.week += r.week;
    t.prev += r.prev;
    if (r.characterId) t.names.add(characterById.get(r.characterId)?.name ?? "");
    perSource.set(r.sourceId, t);
  }
  const sources: Source[] = raw.sources.map((s) => {
    const t = perSource.get(s.id);
    const poster = s.poster ?? FALLBACK_POSTER;
    return {
      id: s.id,
      slug: s.slug,
      title: s.title,
      category: s.category,
      year: s.year,
      poster,
      backdrop: s.backdrop ?? poster,
      description: s.description,
      // Admin ke kram mein (characters query sort_order se aati hai)
      characters: t ? raw.characters.filter((c) => c.sourceId === s.id && t.names.has(c.name)).map((c) => c.name) : [],
      packs: t?.packs ?? 0,
      downloads: t?.downloads ?? 0,
      week: t?.week ?? 0,
      prevWeek: t?.prev ?? 0,
      ...(s.status && { status: s.status }),
    };
  });

  const categories: Category[] = raw.categories.map((k) => {
    const list = sources.filter((s) => s.category === k.id && s.packs > 0);
    return {
      id: k.id,
      slug: k.slug,
      label: k.label,
      plural: k.plural,
      href: `/${k.slug}`,
      description: k.description,
      titles: list.length,
      packs: list.reduce((n, s) => n + s.packs, 0),
      groupLabel: k.groupLabel,
      people: k.people === 1,
      ambient: k.ambient === 1,
    };
  });

  const kitCounts = Object.fromEntries(raw.kit.map((k) => [k.kind, k.n]));
  return {
    categories,
    sources,
    packs,
    characters: characterEntries(raw, packs, characterById),
    kits: withCounts(kitCounts),
    creators: creatorList(raw.uploaders, packs),
  };
});

/** "ravi-cuts-nv9t2h": naam (padhne ko) + id ka tukda (naam same ho ya badle, phir bhi alag / mil jaaye) */
export const uploaderSlug = (u: { id: string; name: string }) => `${characterSlug(u.name) || "creator"}-${u.id.slice(0, 6).toLowerCase()}`;

const hueOf = (id: string) => {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return (h >>> 0) % 360;
};

function creatorList(uploaders: UploaderRow[], packs: Pack[]): Creator[] {
  const team = (): Creator => ({ ...L4_TEAM, role: "official", verified: true, image: null, hue: 75, packs: 0, kit: 0, downloads: 0 });
  // L4 Team hamesha list me (official profile), chahe abhi koi upload na ho
  const bySlug = new Map<string, Creator>([[L4_TEAM.slug, team()]]);
  for (const u of uploaders) {
    const c =
      u.role === "owner"
        ? (bySlug.get(L4_TEAM.slug) ?? team())
        : { slug: uploaderSlug(u), name: u.name, role: u.role === "staff" ? ("staff" as const) : ("creator" as const), verified: true, image: u.image, hue: hueOf(u.id), packs: 0, kit: 0, downloads: 0 };
    c.kit += u.kit;
    c.downloads += u.kitDownloads;
    bySlug.set(c.slug, c);
  }
  for (const p of packs) {
    if (!p.creatorSlug) continue;
    const c = bySlug.get(p.creatorSlug) ?? (p.creatorSlug === L4_TEAM.slug ? team() : undefined);
    if (!c) continue;
    c.packs += 1;
    c.downloads += p.downloads;
    bySlug.set(c.slug, c);
  }
  return [...bySlug.values()].sort((a, b) => b.downloads - a.downloads || b.packs - a.packs);
}

/** (Title + character) ke hisaab se: is hafte ke downloads, phir kul. `move` = pichle hafte ki rank se farak. */
function characterEntries(raw: Raw, packs: Pack[], characterById: Map<number, CharacterRow>): CharacterEntry[] {
  const map = new Map<string, CharacterEntry & { prev: number }>();
  const rowById = new Map(raw.packs.map((r) => [String(r.id), r]));
  packs.forEach((p) => {
    const r = rowById.get(p.id)!;
    const key = `${p.sourceSlug}:${p.characterSlug}`;
    const image = r.characterId ? characterById.get(r.characterId)?.image : null;
    const e = map.get(key);
    if (e) {
      e.packs += 1;
      e.downloads += r.downloads;
      e.week += r.week;
      e.prev += r.prev;
    } else {
      map.set(key, {
        key,
        name: p.character,
        sourceSlug: p.sourceSlug,
        sourceTitle: p.sourceTitle,
        image: image ?? p.image,
        portrait: Boolean(image),
        packs: 1,
        downloads: r.downloads,
        week: r.week,
        prev: r.prev,
        href: `/source/${p.sourceSlug}#c-${p.characterSlug}`,
        move: 0,
      });
    }
  });
  const list = [...map.values()];
  const prevRank = new Map([...list].sort((a, b) => b.prev - a.prev || b.downloads - a.downloads).map((e, i) => [e.key, i]));
  return list
    .sort((a, b) => b.week - a.week || b.downloads - a.downloads)
    .map(({ prev, ...e }, i) => ({ ...e, move: prev > 0 && e.week > 0 ? prevRank.get(e.key)! - i : 0 }));
}

export type HomeFeatured = { spotlight: string[]; library: string[] };

/** Admin ki homepage picks (character keys "slug:characterSlug" + title slugs). Khaali = sabse zyada downloads. */
export const getHomeFeatured = unstable_cache(
  async (): Promise<HomeFeatured> => {
    const db = await getDb();
    const { results } = await db
      .prepare(
        `SELECT f.slot, coalesce(cs.slug || ':' || c.name, s.slug) AS ref FROM featured f
         LEFT JOIN characters c ON c.id = f.character_id LEFT JOIN sources cs ON cs.id = c.source_id
         LEFT JOIN sources s ON s.id = f.source_id
         ORDER BY f.slot, f.sort_order, f.id`,
      )
      .all<{ slot: "spotlight" | "library"; ref: string }>();
    return {
      spotlight: results.filter((r) => r.slot === "spotlight").map((r) => {
        const i = r.ref.indexOf(":");
        return `${r.ref.slice(0, i)}:${characterSlug(r.ref.slice(i + 1))}`;
      }),
      library: results.filter((r) => r.slot === "library").map((r) => r.ref),
    };
  },
  ["site-featured-v1"],
  { tags: [CATALOG_TAG], revalidate: 3600 },
);

/** Header / footer ke liye catalog ka chhota hissa (site layout + 404) */
/**
 * Download settings public pages ke liye (Premium, Terms, header ka meter, download page), catalog ke saath cache.
 * Admin save kare toh runAction() catalog tag purana kar deta hai: agli visit pe nayi value.
 */
export const getDownloadSettings = unstable_cache(getDownloadSettingsFresh, ["download-settings-v1"], { tags: [CATALOG_TAG], revalidate: 3600 });

/** Login card pe "Join the L4Packs Discord" dikhana hai? (admin → Discord, D2). Catalog tag ke saath cache */
const getDiscordJoin = unstable_cache(
  async () => {
    const db = await getDb();
    const row = await db.prepare("SELECT value FROM settings WHERE key = 'discord'").first<{ value: string }>();
    try {
      const s = parseDiscordSettings(row ? JSON.parse(row.value) : null);
      return s.autoJoin && Boolean(s.guildId);
    } catch {
      return false;
    }
  },
  ["discord-join-v1"],
  { tags: [CATALOG_TAG], revalidate: 3600 },
);

/** Premium ke daam, fayde aur "Join" link (admin → Premium), public pages ke liye */
export const getPremiumPlan = unstable_cache(async () => planOf(await readPremium(await getDb())), ["premium-plan-v1"], { tags: [CATALOG_TAG], revalidate: 3600 });

export async function getSiteNav(): Promise<SiteNav> {
  const [{ categories, kits }, downloads, site, discordJoin, premium] = await Promise.all([getCatalog(), getDownloadSettings(), getSiteSettings(), getDiscordJoin(), getPremiumPlan()]);
  return { categories, kits, downloads, site, today: statsDay(), discordJoin, premium };
}

/** Separate clip pack ke clips (clip library + download page). Pack ke saath hi cache, admin change pe naye */
export const getPackClips = unstable_cache(
  async (packId: number): Promise<Clip[]> => {
    const db = await getDb();
    const { results } = await db
      .prepare(`SELECT number AS n, duration_seconds AS seconds, size_bytes AS size, thumb_url AS thumb FROM pack_clips WHERE pack_id = ?1 ORDER BY number`)
      .bind(packId)
      .all<{ n: number; seconds: number | null; size: number; thumb: string | null }>();
    return results.map((c) => ({
      n: c.n,
      seconds: c.seconds,
      duration: c.seconds ? formatLength(c.seconds) : "—",
      sizeMb: Math.max(0.1, Math.round(c.size / 104857.6) / 10),
      thumb: c.thumb,
      // Apna frame na ho toh pack ke frame ka alag-alag hissa (har clip thoda alag dikhe)
      crop: `${(c.n * 37) % 100}% ${30 + ((c.n * 23) % 40)}%`,
    }));
  },
  ["site-clips-v1"],
  { tags: [CATALOG_TAG], revalidate: 3600 },
);

/* ---------------- Creator kit (music, SFX, voice lines, pictures, tutorials) ---------------- */

type KitRow = {
  id: number;
  kind: KitKind;
  title: string;
  artist: string | null;
  groupId: string | null;
  level: string | null;
  width: number | null;
  height: number | null;
  sourceId: number | null;
  characterId: number | null;
  seconds: number | null;
  peaks: string | null;
  size: number | null;
  credit: string;
  image: string | null;
  host: string;
  url: string | null;
  fileKey: string | null;
  publishedAt: string | null;
  createdAt: string;
  uploader: string | null;
  downloads: number;
};

const loadKit = unstable_cache(
  async () => {
    const db = await getDb();
    const [rows, groups] = await db.batch([
      db.prepare(
        `SELECT r.id, r.kind, r.title, r.artist, r.group_id AS groupId, r.level, r.width, r.height,
                r.source_id AS sourceId, r.character_id AS characterId, r.duration_seconds AS seconds, r.peaks, r.size_bytes AS size,
                r.credit, r.image_url AS image, r.host, r.external_url AS url, r.file_key AS fileKey, r.published_at AS publishedAt, r.created_at AS createdAt,
                u.name AS uploader, coalesce(d.downloads, 0) AS downloads
         FROM resources r
         LEFT JOIN users u ON u.id = r.uploaded_by
         LEFT JOIN (SELECT resource_id, sum(downloads) AS downloads FROM resource_downloads GROUP BY resource_id) d ON d.resource_id = r.id
         WHERE r.status = 'published' AND r.deleted_at IS NULL
         ORDER BY coalesce(r.published_at, r.created_at) DESC, r.id DESC`,
      ),
      db.prepare(`SELECT kind, id, label FROM kit_groups ORDER BY sort_order, label`),
    ]);
    return { rows: rows.results as KitRow[], groups: groups.results as { kind: "music" | "sfx" | "picture" | "tutorial"; id: string; label: string }[] };
  },
  ["site-kit-v3"],
  { tags: [CATALOG_TAG], revalidate: 3600 },
);

const mb = (bytes: number | null) => (bytes ? `${(bytes / 1048576).toFixed(bytes >= 10485760 ? 0 : 1)} MB` : "—");

function parsePeaks(text: string | null) {
  if (!text) return null;
  try {
    const v: unknown = JSON.parse(text);
    return Array.isArray(v) && v.every((n) => typeof n === "number") ? (v as number[]) : null;
  } catch {
    return null;
  }
}

/** Creator kit ke 5 pages ka data. Titles / characters catalog se (jo published hain) */
export const getKit = cache(async (): Promise<KitData> => {
  const [{ rows, groups }, catalog, raw] = await Promise.all([loadKit(), getCatalog(), loadRaw()]);
  const now = Date.now();
  const sourceById = new Map(raw.sources.map((s) => [s.id, s]));
  const listedSlugs = new Set(catalog.sources.filter((s) => s.packs > 0).map((s) => s.slug));
  const characterById = new Map(raw.characters.map((c) => [c.id, c]));
  const peopleCats = new Set(catalog.categories.filter((c) => c.people).map((c) => c.id));
  const categoryLabel = new Map(catalog.categories.map((c) => [c.id, c.label]));
  const groupLabel = new Map(groups.map((g) => [`${g.kind}:${g.id}`, g.label]));

  const kit: KitData = {
    music: [],
    sfx: [],
    voice: [],
    pictures: [],
    tutorials: [],
    groups: {
      music: groups.filter((g) => g.kind === "music"),
      sfx: groups.filter((g) => g.kind === "sfx"),
      picture: groups.filter((g) => g.kind === "picture"),
      tutorial: groups.filter((g) => g.kind === "tutorial"),
    },
  };

  for (const r of rows) {
    const published = parseDbTime(r.publishedAt ?? r.createdAt).getTime();
    const ago = formatAgo(now - published);
    const credit = r.credit || r.uploader || L4_TEAM.name;
    const s = r.sourceId ? sourceById.get(r.sourceId) : undefined;
    // Title abhi site pe nahi (hidden / pending): voice line / title wali picture bhi nahi dikhti. Bina title ki picture dikhti hai
    if ((r.kind === "voice-line" && !s) || (r.kind === "picture" && r.sourceId && !s)) continue;

    if (r.kind === "music" || r.kind === "sfx" || r.kind === "voice-line") {
      const c = r.characterId ? characterById.get(r.characterId) : undefined;
      const group = r.groupId ? (groupLabel.get(`${r.kind}:${r.groupId}`) ?? r.groupId) : null;
      const item: KitAudio = {
        id: String(r.id),
        title: r.title,
        subtitle: r.kind === "music" ? (r.artist ?? "") : r.kind === "sfx" ? (group ?? "") : (c?.name ?? s!.title),
        tags: r.kind === "voice-line" ? ["Voice line", categoryLabel.get(s!.category) ?? ""] : group ? [group] : [],
        seconds: Math.max(0, Math.round(r.seconds ?? 0)),
        size: mb(r.size),
        credit,
        ago,
        published,
        downloads: r.downloads,
        peaks: parsePeaks(r.peaks),
        src: r.host === "r2" ? `${AUDIO_PATH}?id=${r.id}` : null,
        group: r.groupId,
      };
      if (r.kind === "voice-line") {
        const poster = s!.poster ?? FALLBACK_POSTER;
        item.image = c?.image ?? poster;
        item.character = c?.name;
        item.source = { slug: s!.slug, title: s!.title, poster, category: s!.category, listed: listedSlugs.has(s!.slug) };
        kit.voice.push(item);
      } else kit[r.kind].push(item);
    } else if (r.kind === "picture" && r.image) {
      kit.pictures.push({
        id: String(r.id),
        title: r.title,
        group: r.groupId ?? "",
        groupLabel: r.groupId ? (groupLabel.get(`picture:${r.groupId}`) ?? r.groupId) : "",
        source: s ? { slug: s.slug, title: s.title, category: s.category, listed: listedSlugs.has(s.slug) } : null,
        people: s ? peopleCats.has(s.category) : false,
        ratio: r.width && r.height ? r.width / r.height : 16 / 9,
        image: r.image,
        animated: r.host === "r2" && r.fileKey?.toLowerCase().endsWith(".gif") ? `${PICTURE_PATH}?id=${r.id}` : null,
        resolution: r.width && r.height ? `${r.width} × ${r.height}` : "",
        size: mb(r.size),
        ago,
        downloads: r.downloads,
      });
    } else if (r.kind === "tutorial" && r.image && r.url) {
      const level = (r.level ?? "beginner") as "beginner" | "intermediate" | "advanced";
      kit.tutorials.push({
        id: String(r.id),
        title: r.title,
        app: r.groupId ? (groupLabel.get(`tutorial:${r.groupId}`) ?? r.groupId) : "",
        level: (level[0].toUpperCase() + level.slice(1)) as KitTutorial["level"],
        duration: r.seconds ? formatLength(r.seconds) : "",
        channel: r.artist ?? credit,
        image: r.image,
        videoId: youtubeId(r.url) ?? "",
        ago,
      });
    }
  }
  return kit;
});
