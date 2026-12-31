import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { characterSlug, FALLBACK_POSTER, L4_TEAM, type Catalog, type Creator, type Credit, type Person, type Category, type CategoryId, type CharacterEntry, type Pack, type SiteNav, type Source } from "@/lib/catalog";
import { withCounts, type KitAudio, type KitData, type KitTutorial } from "@/lib/kit-pages";
import { guessTopic, versionOf, youtubeId, type GroupKind, type KitKind } from "@/lib/kit-rules";
import { AUDIO_PATH, PICTURE_PATH } from "@/lib/upload-rules";
import type { Clip } from "@/lib/clips";
import { autoTitle } from "@/lib/pack-meta";
import { castName, formatLength, type OriginPlatform } from "@/lib/pack-rules";
import { personPhoto, previewUrl } from "@/lib/media";
import { SITE_TAGS, SITE_TTL } from "@/lib/site-cache";
import { addDays, statsDay } from "@/lib/stats-rules";
import { formatAgo, formatSize } from "@/lib/utils";
import { getDb } from "../d1";
import { getSiteConfig } from "./site-config";
import { parseDbTime } from "../types";

/**
 * Public site ka saara data (Phase 4). Ek hi cached load (titles + characters + packs + download totals): pages
 * ISR hain, toh yeh sirf page dobara banne pe chalta hai, har visitor pe nahi.
 * Tags aur umar: lib/site-cache.ts.
 */
type CategoryRow = { id: CategoryId; slug: string; label: string; plural: string; description: string; groupLabel: string; people: number; ambient: number };
type SourceRow = { genres: string; id: number; slug: string; title: string; category: CategoryId; year: number | null; description: string; poster: string | null; backdrop: string | null; status: Source["status"] | null };
type CharacterRow = { id: number; sourceId: number; name: string; image: string | null; sort: number };
type PackRow = {
  id: number;
  title: string | null;
  sourceId: number;
  characterId: number | null;
  /** Baaki characters ke ids, JSON */
  extras: string;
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
  ytId: string | null;
  ytTitle: string | null;
  ytChannel: string | null;
  ytUrl: string | null;
  oPlatform: OriginPlatform | null;
  oCreator: string | null;
  oLink: string | null;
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

const loadRaw = cache(
  unstable_cache(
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
          `SELECT id, slug, title, category_id AS category, year, description, poster_url AS poster, backdrop_url AS backdrop, stage AS status, genres
           FROM sources WHERE published = 1 ORDER BY title COLLATE NOCASE`,
        ),
        db.prepare(
          `SELECT c.id, c.source_id AS sourceId, c.name, c.image_url AS image, c.sort_order AS sort
           FROM characters c JOIN sources s ON s.id = c.source_id WHERE s.published = 1 ORDER BY c.sort_order, c.id`,
        ),
        // Download totals ek hi pass mein (har pack pe alag subquery nahi)
        db
          .prepare(
            `SELECT p.id, p.title, p.source_id AS sourceId, p.character_id AS characterId,
                    (SELECT json_group_array(character_id) FROM (SELECT character_id FROM pack_characters WHERE pack_id = p.id AND character_id IS NOT NULL ORDER BY position)) AS extras, p.type, p.scenepack_type AS spType, p.scenepack_custom AS custom,
                    p.processing, p.format, p.quality, p.fps, p.season_label AS season, p.audio, p.duration_seconds AS seconds, p.clips,
                    p.size_bytes AS size, p.credit, p.description, p.host, p.thumb_url AS thumb, p.preview_url AS preview,
                    p.youtube_id AS ytId, p.youtube_title AS ytTitle, p.youtube_channel AS ytChannel, p.youtube_channel_url AS ytUrl,
                    p.origin_platform AS oPlatform, p.origin_creator AS oCreator, p.origin_link AS oLink,
                    p.published_at AS publishedAt, p.created_at AS createdAt, p.uploaded_by AS uploaderId, coalesce(u.display_name, u.name) AS uploader,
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
          `SELECT u.id, coalesce(u.display_name, u.name) AS name, u.image, u.role, coalesce(k.n, 0) AS kit, coalesce(k.downloads, 0) AS kitDownloads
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
    ["site-catalog-v6"],
    { tags: SITE_TAGS, revalidate: SITE_TTL },
  ),
);

/** Poori sachchai rakho (73.6 MB pehle "0.1 GB" dikhta tha), dikhana formatGb se */
const gb = (bytes: number | null) => (bytes ? Math.round(bytes / 1e3) / 1e6 : 0);

/** Pack ke saare characters, main pehle (har ek ek baar) */
function castOf(r: PackRow, characterById: Map<number, CharacterRow>): CharacterRow[] {
  const ids = [...new Set([...(r.characterId ? [r.characterId] : []), ...(JSON.parse(r.extras) as number[])])];
  return ids.flatMap((id) => characterById.get(id) ?? []);
}

/** Poora catalog, site ki shapes mein. Ek request mein ek hi baar banta hai (React cache). */
export const getCatalog = cache(async (): Promise<Catalog> => {
  const raw = await loadRaw();
  const now = Date.now();
  const sourceById = new Map(raw.sources.map((s) => [s.id, s]));
  const characterById = new Map(raw.characters.map((c) => [c.id, c]));
  const slugFor = creatorSlugs(raw.uploaders);

  const packs: Pack[] = [];
  for (const r of raw.packs) {
    const s = sourceById.get(r.sourceId);
    if (!s) continue;
    const people = castOf(r, characterById);
    const cast = (people.length ? people.map((c) => c.name) : [s.title]).map((name) => ({ name, slug: characterSlug(name) }));
    const poster = s.poster ?? FALLBACK_POSTER;
    const name = castName(cast.map((c) => c.name));
    const published = parseDbTime(r.publishedAt ?? r.createdAt).getTime();
    const kind = { type: r.type, ...(r.type === "scenepack" && { scenepackType: r.spType ?? ("normal" as const), ...(r.custom && { customType: r.custom }) }) };
    packs.push({
      id: String(r.id),
      title: r.title ?? autoTitle(name, kind),
      character: name,
      characterSlug: cast[0].slug,
      cast,
      sourceSlug: s.slug,
      sourceTitle: s.title,
      category: s.category,
      ...kind,
      quality: r.quality,
      sizeGb: gb(r.size),
      // format nahi = scenepack ya ek akela intro: wahan ginti nahi hoti
      ...(r.type !== "scenepack" && { processing: r.processing ?? "raw", ...(r.format && { clips: r.clips, format: r.format }) }),
      downloads: r.downloads,
      week: r.week,
      ago: formatAgo(now - published),
      published,
      thumb: r.thumb ?? s.backdrop ?? poster,
      image: people[0]?.image ?? poster,
      preview: previewUrl(r.preview),
      ...(r.season && { season: r.season }),
      ...(r.audio && { audio: r.audio }),
      duration: r.seconds ? formatLength(r.seconds) : "—",
      fps: r.fps ?? 0,
      credit: r.credit || r.uploader || L4_TEAM.name,
      creatorId: r.uploaderId,
      creatorSlug: slugFor(r.uploaderId, r.credit || r.uploader || L4_TEAM.name),
      host: r.host,
      ...(r.ytId && { youtube: { id: r.ytId, title: r.ytTitle ?? "", channel: r.ytChannel ?? "", channelUrl: r.ytUrl } }),
      ...(r.oPlatform && { origin: { platform: r.oPlatform, creator: r.oCreator ?? "", link: r.oLink } }),
      description: r.description,
    });
  }

  // Title ke totals + kin characters ke packs hain
  const perSource = new Map<number, { packs: number; downloads: number; week: number; prev: number; names: Set<string>; types: Set<Pack["type"]> }>();
  for (const r of raw.packs) {
    const t = perSource.get(r.sourceId) ?? { packs: 0, downloads: 0, week: 0, prev: 0, names: new Set<string>(), types: new Set<Pack["type"]>() };
    t.packs += 1;
    t.types.add(r.type);
    t.downloads += r.downloads;
    t.week += r.week;
    t.prev += r.prev;
    for (const c of castOf(r, characterById)) t.names.add(c.name);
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
      genres: JSON.parse(s.genres) as string[],
      // Admin ke kram mein (characters query sort_order se aati hai)
      characters: t ? raw.characters.filter((c) => c.sourceId === s.id && t.names.has(c.name)).map((c) => c.name) : [],
      packs: t?.packs ?? 0,
      types: t ? [...t.types] : [],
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

/** Pack / kit file ka credit kis creator profile pe jaata hai (null = link nahi) */
function creatorSlugs(uploaders: UploaderRow[]) {
  const byId = new Map(uploaders.map((u) => [u.id, u]));
  return (uploaderId: string | null, credit: string) => {
    const u = uploaderId ? byId.get(uploaderId) : undefined;
    // Owner ka upload: "L4 Team" credit = team profile; kisi aur ka naam likha ho toh link nahi
    if (!u || u.role === "owner") return credit === L4_TEAM.name ? L4_TEAM.slug : null;
    return uploaderSlug(u);
  };
}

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
    const people = castOf(r, characterById);
    // Kai characters wala pack har ek ke khaate mein
    p.cast.forEach((member, i) => {
      const key = `${p.sourceSlug}:${member.slug}`;
      const image = people[i]?.image;
      const e = map.get(key);
      if (e) {
        e.packs += 1;
        e.downloads += r.downloads;
        e.week += r.week;
        e.prev += r.prev;
        return;
      }
      map.set(key, {
        key,
        name: member.name,
        sourceSlug: p.sourceSlug,
        sourceTitle: p.sourceTitle,
        image: image ?? p.image,
        portrait: Boolean(image),
        packs: 1,
        downloads: r.downloads,
        week: r.week,
        prev: r.prev,
        href: `/source/${p.sourceSlug}#c-${member.slug}`,
        move: 0,
      });
    });
  });
  const list = [...map.values()];
  const prevRank = new Map([...list].sort((a, b) => b.prev - a.prev || b.downloads - a.downloads).map((e, i) => [e.key, i]));
  return list
    .sort((a, b) => b.week - a.week || b.downloads - a.downloads)
    .map(({ prev, ...e }, i) => ({ ...e, move: prev > 0 && e.week > 0 ? prevRank.get(e.key)! - i : 0 }));
}

/** Site pe dikhne wala title: khud published, aur kam se kam ek published pack */
const LISTED = "s.published = 1 AND EXISTS (SELECT 1 FROM packs k WHERE k.source_id = s.id AND k.status = 'published' AND k.deleted_at IS NULL)";

/** Ek title ke log: admin ke kram mein */
export const getCredits = cache(
  unstable_cache(
    async (slug: string): Promise<Credit[]> => {
      const { results } = await (await getDb())
        .prepare(
          `SELECT p.slug, p.name, p.image_url AS image, x.role, x.character
           FROM sources s JOIN source_people x ON x.source_id = s.id JOIN people p ON p.id = x.person_id WHERE s.slug = ?1 ORDER BY x.sort_order`,
        )
        .bind(slug)
        .all<Credit>();
      return results.map((c) => ({ ...c, image: personPhoto(c.image) }));
    },
    ["site-credits-v2"],
    { tags: SITE_TAGS, revalidate: SITE_TTL },
  ),
);

/** Ek insaan / studio. Koi title site pe nahi = null (khaali page nahi, client §Cast) */
export const getPerson = cache(
  unstable_cache(
    async (slug: string): Promise<Person | null> => {
      const { results } = await (await getDb())
        .prepare(
          `SELECT p.name, p.kind, p.image_url AS image, s.slug AS source, x.role, x.character
           FROM people p JOIN source_people x ON x.person_id = p.id JOIN sources s ON s.id = x.source_id
           WHERE p.slug = ?1 AND ${LISTED} ORDER BY s.year DESC, s.title COLLATE NOCASE`,
        )
        .bind(slug)
        .all<{ name: string; kind: string; image: string | null; source: string; role: Credit["role"]; character: string }>();
      if (!results.length) return null;
      const { name, kind, image } = results[0];
      return { slug, name, studio: kind === "studio", image: personPhoto(image), credits: results.map(({ source, role, character }) => ({ source, role, character })) };
    },
    ["site-person-v2"],
    { tags: SITE_TAGS, revalidate: SITE_TTL },
  ),
);

/** Jinka page hai (sitemap, deploy ka build): sabse zyada titles wale pehle */
export const listPersonSlugs = cache(
  unstable_cache(
    async (): Promise<string[]> => {
      const { results } = await (await getDb())
        .prepare(`SELECT p.slug FROM people p JOIN source_people x ON x.person_id = p.id JOIN sources s ON s.id = x.source_id WHERE ${LISTED} GROUP BY p.id ORDER BY count(DISTINCT s.id) DESC, p.id LIMIT 5000`)
        .all<{ slug: string }>();
      return results.map((r) => r.slug);
    },
    ["site-people-v1"],
    { tags: SITE_TAGS, revalidate: SITE_TTL },
  ),
);

/** Admin ki homepage picks (title slugs, order mein): apni category ki row mein sabse pehle. Khaali = sabse zyada downloads. */
export const getHomeTitles = cache(
  unstable_cache(
    async (): Promise<string[]> => {
      const db = await getDb();
      const { results } = await db
        .prepare(`SELECT s.slug FROM featured f JOIN sources s ON s.id = f.source_id WHERE f.slot = 'library' ORDER BY f.sort_order, f.id`)
        .all<{ slug: string }>();
      return results.map((r) => r.slug);
    },
    ["site-home-titles-v1"],
    { tags: SITE_TAGS, revalidate: SITE_TTL },
  ),
);

/** Header / footer ke liye catalog ka chhota hissa (site layout + 404) */
export async function getSiteNav(): Promise<SiteNav> {
  const [{ categories, kits }, config] = await Promise.all([getCatalog(), getSiteConfig()]);
  return { categories, kits, ...config, today: statsDay() };
}

/** Separate clip pack ke clips (clip library + download page). Pack ke saath hi cache, admin change pe naye */
export const getPackClips = cache(
  unstable_cache(
    async (packId: number): Promise<Clip[]> => {
      const db = await getDb();
      const { results } = await db
        .prepare(`SELECT number AS n, duration_seconds AS seconds, size_bytes AS size, thumb_url AS thumb, preview_url AS preview FROM pack_clips WHERE pack_id = ?1 ORDER BY number`)
        .bind(packId)
        .all<{ n: number; seconds: number | null; size: number; thumb: string | null; preview: string | null }>();
      return results.map((c) => ({
        n: c.n,
        seconds: c.seconds,
        duration: c.seconds ? formatLength(c.seconds) : "—",
        sizeMb: Math.round(c.size / 1e3) / 1e3,
        thumb: c.thumb,
        preview: previewUrl(c.preview),
        // Apna frame na ho toh pack ke frame ka alag-alag hissa (har clip thoda alag dikhe)
        crop: `${(c.n * 37) % 100}% ${30 + ((c.n * 23) % 40)}%`,
      }));
    },
    ["site-clips-v2"],
    { tags: SITE_TAGS, revalidate: SITE_TTL },
  ),
);

/* ---------------- Creator Kit (music, SFX, voice lines, pictures, tutorials) ---------------- */

type KitRow = {
  id: number;
  kind: KitKind;
  title: string;
  artist: string | null;
  groupId: string | null;
  topicId: string | null;
  transparent: number;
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
  uploaderId: string | null;
  uploader: string | null;
  downloads: number;
};

const loadKit = cache(
  unstable_cache(
    async () => {
      const db = await getDb();
      const [rows, groups] = await db.batch([
        db.prepare(
          `SELECT r.id, r.kind, r.title, r.artist, r.group_id AS groupId, r.topic_id AS topicId, r.transparent, r.level, r.width, r.height,
                  r.source_id AS sourceId, r.character_id AS characterId, r.duration_seconds AS seconds, r.peaks, r.size_bytes AS size,
                  r.credit, r.image_url AS image, r.host, r.external_url AS url, r.file_key AS fileKey, r.published_at AS publishedAt, r.created_at AS createdAt,
                  r.uploaded_by AS uploaderId, coalesce(u.display_name, u.name) AS uploader, coalesce(d.downloads, 0) AS downloads
           FROM resources r
           LEFT JOIN users u ON u.id = r.uploaded_by
           LEFT JOIN (SELECT resource_id, sum(downloads) AS downloads FROM resource_downloads GROUP BY resource_id) d ON d.resource_id = r.id
           WHERE r.status = 'published' AND r.deleted_at IS NULL
           ORDER BY coalesce(r.published_at, r.created_at) DESC, r.id DESC`,
        ),
        db.prepare(`SELECT kind, id, label FROM kit_groups ORDER BY sort_order, label`),
      ]);
      return { rows: rows.results as KitRow[], groups: groups.results as { kind: GroupKind; id: string; label: string }[] };
    },
    ["site-kit-v6"],
    { tags: SITE_TAGS, revalidate: SITE_TTL },
  ),
);

function parsePeaks(text: string | null) {
  if (!text) return null;
  try {
    const v: unknown = JSON.parse(text);
    return Array.isArray(v) && v.every((n) => typeof n === "number") ? (v as number[]) : null;
  } catch {
    return null;
  }
}

/** Creator Kit ke 6 pages ka data. Titles / characters catalog se (jo published hain) */
export const getKit = cache(async (): Promise<KitData> => {
  const [{ rows, groups }, catalog, raw] = await Promise.all([loadKit(), getCatalog(), loadRaw()]);
  const now = Date.now();
  const sourceById = new Map(raw.sources.map((s) => [s.id, s]));
  const listedSlugs = new Set(catalog.sources.filter((s) => s.packs > 0).map((s) => s.slug));
  const characterById = new Map(raw.characters.map((c) => [c.id, c]));
  const peopleCats = new Set(catalog.categories.filter((c) => c.people).map((c) => c.id));
  const categoryLabel = new Map(catalog.categories.map((c) => [c.id, c.label]));
  const groupLabel = new Map(groups.map((g) => [`${g.kind}:${g.id}`, g.label]));
  const slugFor = creatorSlugs(raw.uploaders);

  const kit: KitData = {
    music: [],
    sfx: [],
    voice: [],
    pictures: [],
    overlays: [],
    tutorials: [],
    groups: {
      music: groups.filter((g) => g.kind === "music"),
      sfx: groups.filter((g) => g.kind === "sfx"),
      picture: groups.filter((g) => g.kind === "picture"),
      overlay: groups.filter((g) => g.kind === "overlay"),
      tutorial: groups.filter((g) => g.kind === "tutorial"),
      topic: groups.filter((g) => g.kind === "topic"),
    },
  };

  for (const r of rows) {
    const published = parseDbTime(r.publishedAt ?? r.createdAt).getTime();
    const ago = formatAgo(now - published);
    const credit = r.credit || r.uploader || L4_TEAM.name;
    const creatorSlug = slugFor(r.uploaderId, credit);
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
        size: r.size ? formatSize(r.size) : "—",
        credit,
        creatorSlug,
        version: r.kind === "music" ? versionOf(r.title) : "",
        tone: r.kind === "voice-line" ? 0 : Math.max(0, kit.groups[r.kind].findIndex((g) => g.id === r.groupId)),
        ago,
        published,
        downloads: r.downloads,
        peaks: parsePeaks(r.peaks),
        src: r.host === "r2" ? `${AUDIO_PATH}?id=${r.id}` : null,
        group: r.groupId,
      };
      if (r.kind === "music" && r.image) item.image = r.image;
      if (r.kind === "voice-line") {
        const poster = s!.poster ?? FALLBACK_POSTER;
        item.image = c?.image ?? poster;
        item.character = c?.name;
        item.source = { slug: s!.slug, title: s!.title, poster, category: s!.category, listed: listedSlugs.has(s!.slug) };
        kit.voice.push(item);
      } else kit[r.kind].push(item);
    } else if ((r.kind === "picture" || r.kind === "overlay") && r.image) {
      // Overlay / picture ka format file ke naam se. Mega / Drive wali ka pata nahi
      const ext = r.host === "r2" ? (r.fileKey?.split(".").pop()?.toLowerCase() ?? "") : "";
      const preview = `${PICTURE_PATH}?id=${r.id}`;
      kit[r.kind === "picture" ? "pictures" : "overlays"].push({
        id: String(r.id),
        title: r.title,
        group: r.groupId ?? "",
        groupLabel: r.groupId ? (groupLabel.get(`${r.kind}:${r.groupId}`) ?? r.groupId) : "",
        source: s ? { slug: s.slug, title: s.title, category: s.category, listed: listedSlugs.has(s.slug) } : null,
        people: s ? peopleCats.has(s.category) : false,
        ratio: r.width && r.height ? r.width / r.height : 16 / 9,
        image: r.image,
        animated: ext === "gif" ? preview : null,
        video: r.kind === "overlay" && /^(mp4|webm|mov)$/.test(ext) ? preview : null,
        duration: r.kind === "overlay" && r.seconds ? formatLength(r.seconds) : "",
        format: ext === "jpeg" ? "JPG" : ext.toUpperCase(),
        transparent: r.transparent === 1,
        resolution: r.width && r.height ? `${r.width} × ${r.height}` : "",
        size: r.size ? formatSize(r.size) : "—",
        credit,
        creatorSlug,
        ago,
        downloads: r.downloads,
      });
    } else if (r.kind === "tutorial" && r.image && r.url) {
      const level = (r.level ?? "beginner") as "beginner" | "intermediate" | "advanced";
      kit.tutorials.push({
        id: String(r.id),
        title: r.title,
        app: r.groupId ? (groupLabel.get(`tutorial:${r.groupId}`) ?? r.groupId) : "",
        // Topic na chuna ho toh title se: warna /tutorials ka Topic filter khaali rehta hai (client, 29 Dec)
        topic: r.topicId ? { id: r.topicId, label: groupLabel.get(`topic:${r.topicId}`) ?? r.topicId } : (groups.find((g) => g.kind === "topic" && g.id === guessTopic(r.title)) ?? null),
        level: (level[0].toUpperCase() + level.slice(1)) as KitTutorial["level"],
        duration: r.seconds ? formatLength(r.seconds) : "",
        channel: r.artist ?? credit,
        image: r.image,
        videoId: youtubeId(r.url) ?? "",
        creatorSlug,
        ago,
      });
    }
  }
  return kit;
});
