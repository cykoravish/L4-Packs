import { countOf } from "./utils";
import type { DownloadSettings } from "./download-rules";
import type { SiteSettings } from "./site-settings";
import type { PremiumPlan } from "./premium-rules";
import type { Resource } from "./kit-pages";
import type { Origin, YoutubeCredit } from "./pack-rules";
import type { PersonRole } from "./source-info";
import { hoursSince } from "./utils";

/**
 * Public site ka data (Phase 4): titles, characters, packs. Types + chhote helpers, browser aur server dono ke liye.
 * Data D1 se db/queries/site.ts laata hai (cache ke saath); yahan koi data nahi, sirf shape.
 * Pehle yahi shapes mock data mein the (Phase 4 se pehle), isliye naam wahi rakhe.
 */

export type CategoryId = "anime" | "movie" | "series" | "game" | "manga" | "sports" | "streamer" | "kpop" | "actor" | "celebrity";
export type SourceStatus = "new" | "working" | "remaking" | "completed";
export type PackType = "scenepack" | "clippack" | "intro";
export type Quality = "4K" | "2K" | "1080p" | "REMUX";
export type AudioTrack = "dub" | "sub";
/** Files kahan hain: hamare R2 pe, ya bahar ka Mega / Google Drive link */
export type PackHost = "r2" | "mega" | "drive";
/** Scenepack ka type. "custom" pe uploader khud naam likhta hai (customType) */
export type ScenepackType = "normal" | "parallel" | "custom";
/** Clip pack ke clips ke saath kya kiya gaya. Scenepack hamesha raw */
export type ClipProcessing = "raw" | "upscaled" | "interpolated" | "upscaled-interpolated";
/** Clip pack: saare clips ek video mein (combined), ya har clip alag file (separate) */
export type ClipFormat = "combined" | "separate";

export type Category = {
  id: CategoryId;
  /** URL segment: /anime, /movies … */
  slug: string;
  label: string;
  plural: string;
  href: string;
  description: string;
  /** Kitne titles / packs site pe hain */
  titles: number;
  packs: number;
  /** Title ke packs kis cheez se group hote hain: "Characters", asli logon mein "Roles" / "Moments" */
  groupLabel: string;
  /** Asli log: cards pe release year nahi dikhta */
  people?: boolean;
  /** Wide backdrop nahi hota: headers mein blurred poster */
  ambient?: boolean;
};

export type Source = {
  id: number;
  slug: string;
  title: string;
  category: CategoryId;
  /** Kuch titles ka saal nahi pata (admin ne khaali chhoda) */
  year: number | null;
  poster: string;
  backdrop: string;
  description: string;
  /** ["Action", "Drama"], pata na ho toh khaali */
  genres: string[];
  /** Jin characters ke published packs hain, admin ke kram mein */
  characters: string[];
  packs: number;
  /** Kis kis type ke packs hain (category page ka filter) */
  types: PackType[];
  downloads: number;
  /** Pichle 7 din ke downloads (trending) */
  week: number;
  /** Usse pehle ke 7 din (chart mein upar / neeche) */
  prevWeek: number;
  status?: SourceStatus;
};

export type Pack = {
  /** D1 ka id, URL mein /pack/<id> */
  id: string;
  /** "Captain America - ScenePack", ya uploader ka likha naam */
  title: string;
  /** "Steve Rogers", kai hon toh "Steve & Tony" (lib/pack-rules.ts castName) */
  character: string;
  /** #c-<slug> anchor source page pe (pehla character) */
  characterSlug: string;
  /** Saare characters, main pehle. Hamesha kam se kam ek */
  cast: { name: string; slug: string }[];
  sourceSlug: string;
  sourceTitle: string;
  category: CategoryId;
  type: PackType;
  quality: Quality;
  sizeGb: number;
  /** Sirf clip packs. Scenepack / intro ek poori video hai, uska clip count nahi dikhta (client spec) */
  clips?: number;
  scenepackType?: ScenepackType;
  customType?: string;
  processing?: ClipProcessing;
  format?: ClipFormat;
  downloads: number;
  /** Pichle 7 din ke downloads */
  week: number;
  /** "3h ago" (render ke waqt) */
  ago: string;
  /** Publish hone ka waqt (ms), "newest first" ke liye */
  published: number;
  /** 16:9 frame (pack rows, preview) */
  thumb: string;
  /** 2:3 character portrait (na ho toh title ka poster) */
  image: string;
  /** Preview video (R2 / media), na ho toh sirf thumb */
  preview: string | null;
  /** "S1 EP2", "S2", "Chapter 3"; films mein nahi */
  season?: string;
  audio?: AudioTrack;
  /** "16:05" ("—" agar pata nahi) */
  duration: string;
  /** Kis YouTube video se bana (client, 29 Dec): badge + channel ka credit */
  youtube?: YoutubeCredit;
  /** Kisi aur ka content, uski ijazat se (client, 30 Dec): platform badge + asli creator ka credit */
  origin?: Origin;
  /** 0 = pata nahi */
  fps: number;
  /** Kisne cut kiya (creator ka naam) */
  credit: string;
  /** Uploader ka user id (stats ke liye) */
  creatorId: string | null;
  /** Credit kis creator profile pe jaata hai (/creators/<slug>); null = sirf naam (owner ne kisi aur ko credit diya) */
  creatorSlug: string | null;
  host: PackHost;
  description: string;
};

/** Ek character (title ke andar), uske saare packs mila ke */
export type CharacterEntry = {
  key: string;
  name: string;
  sourceSlug: string;
  sourceTitle: string;
  image: string;
  /** Asli character photo hai (title ka poster nahi) */
  portrait: boolean;
  packs: number;
  downloads: number;
  week: number;
  href: string;
  /** Pichle hafte se rank kitni badli (+ upar, - neeche) */
  move: number;
};

/** Cast, director, studio… Title page ki strip aur /people/<slug> (Batch 3). Kaam ke hisaab se alag: ek insaan ke do role ho sakte hain */
export type Credit = { slug: string; name: string; image: string | null; role: PersonRole; /** Kaunsa character nibhaya */ character: string };
export type Person = {
  slug: string;
  name: string;
  studio: boolean;
  image: string | null;
  /** Site pe dikhne wale titles, naye pehle */
  credits: { source: string; role: PersonRole; character: string }[];
};

export type CreatorRole = "official" | "staff" | "creator";

/**
 * Creator = jisne site pe kuch publish kiya (owner ki di upload permission se). Owner(s) ke uploads ek hi
 * "L4 Team" profile mein (official). Har creator owner ka approved hai, isliye sab verified.
 */
export type Creator = {
  slug: string;
  name: string;
  role: CreatorRole;
  verified: boolean;
  /** Discord avatar (L4 Team = L4 mark) */
  image: string | null;
  /** Bina avatar: is rang ka gola + pehla akshar */
  hue: number;
  packs: number;
  /** Creator Kit files (music, SFX …) */
  kit: number;
  downloads: number;
};

export const creatorRoleLabel: Record<CreatorRole, string> = { official: "Official", staff: "Staff", creator: "Creator" };
export const L4_TEAM = { slug: "l4-team", name: "L4 Team" };

export type Catalog = {
  categories: Category[];
  /** Saare published titles (packs wale aur bina packs ke dono); site pe sirf `listed()` wale */
  sources: Source[];
  /** Saare published packs, naye pehle */
  packs: Pack[];
  /** Characters jinke packs hain, sabse zyada downloads pehle */
  characters: CharacterEntry[];
  /** Creator Kit ke 5 pages, published files ki ginti ke saath */
  kits: Resource[];
  /** Sabse zyada downloads pehle */
  creators: Creator[];
};

/** Header / footer / mobile menu ko jitna chahiye (har page ke HTML mein jaata hai, isliye chhota) */
/** Header / footer / cards + download settings (free meter, Premium texts): SiteShell se har client component tak */
/** `site`: announcement, social links, emails (admin → Settings). `today`: IST din (announcement ki end date ke liye) */
export type SiteNav = { categories: Category[]; kits: Resource[]; downloads: DownloadSettings; site: SiteSettings; today: string; /** Login pe Discord server join chalu (D2) */ discordJoin: boolean; /** Premium ke daam + "Join" link (admin → Premium) */ premium: PremiumPlan };

export const characterSlug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

/** Bina poster wale title ke liye (admin poster chhod sakta hai) */
export const FALLBACK_POSTER = "/poster-fallback.svg";

/** Kind ke naam, client ki spelling (27 Dec). "Intro Packs" kabhi nahi */
export const typeLabel: Record<PackType, string> = { scenepack: "ScenePack", clippack: "Clip Pack", intro: "Intro" };
export const typePlural: Record<PackType, string> = { scenepack: "ScenePacks", clippack: "Clip Packs", intro: "Intros" };
/** Filter chips ka order: ScenePacks, Clip Packs, Intros */
export const packTypes = Object.entries(typePlural) as [PackType, string][];
export const isPackType = (v: unknown): v is PackType => typeof v === "string" && Object.hasOwn(typeLabel, v);

/** "Anime · 2023", asli logon pe sirf "Actor" */
export const sourceLine = (s: Pick<Source, "year">, c: Pick<Category, "label" | "people">) => (c.people || !s.year ? c.label : `${c.label} · ${s.year}`);

/** Title ke liye likha description na ho toh */
export const describeSource = (s: Pick<Source, "packs" | "characters">) =>
  s.characters.length
    ? `${s.packs} ${s.packs === 1 ? "pack" : "packs"} of ${s.characters.slice(0, 3).join(", ")}${s.characters.length > 3 ? " and more" : ""}, cut clean and ready to edit.`
    : "Packs for this title are on the way.";

/** Google ke liye title page ki line: title ka naam zaroor ho (page wali line mein nahi hota, wahan upar likha hota hai) */
export function sourceMeta(s: Pick<Source, "title" | "characters">, packs: Pack[]) {
  const names = [...new Set(packs.map((p) => p.character))].filter((n) => n !== s.title).slice(0, 3).join(", ");
  const best = ["REMUX", "4K", "2K", "1080p"].find((q) => packs.some((p) => p.quality === q));
  return `Free ${s.title} scenepacks and clips${best ? ` in ${best}` : ""}: ${countOf(packs.length, "pack")}${names ? ` with ${names}` : ""}. Preview and download on L4PACKS.`;
}

/** Deploy ke build mein kitne packs ke page pehle se banein (sabse naye). Baaki pehli visit pe */
export const prebuiltPacks = (packs: Pack[]) => packs.slice(0, 400).map((p) => ({ id: p.id }));

/** Catalog ke upar ke chhote lookups (server pages ke liye; ek baar bana ke reuse) */
export function catalogIndex(c: Catalog) {
  const sourceBySlug = new Map(c.sources.map((s) => [s.slug, s]));
  const packById = new Map(c.packs.map((p) => [p.id, p]));
  const categoryById = new Map(c.categories.map((k) => [k.id, k]));
  return {
    findSource: (slug: string) => sourceBySlug.get(slug),
    findPack: (id: string) => packById.get(id),
    findCategoryBySlug: (slug: string) => c.categories.find((k) => k.slug === slug),
    getCategory: (id: CategoryId) => categoryById.get(id)!,
    /** Site pe dikhne wale titles: kam se kam ek pack ho */
    listed: () => c.sources.filter((s) => s.packs > 0),
    sourcesByCategory: (id: CategoryId) => c.sources.filter((s) => s.category === id && s.packs > 0),
    packsForSource: (slug: string) => c.packs.filter((p) => p.sourceSlug === slug),
    /** Usi category ke dusre titles, sabse zyada downloads pehle */
    relatedSources: (s: Source, limit = 12) =>
      c.sources
        .filter((o) => o.category === s.category && o.slug !== s.slug && o.packs > 0)
        .sort((a, b) => b.downloads - a.downloads)
        .slice(0, limit),
  };
}

type Ranked = { week: number; downloads: number };
/**
 * Ranking ka ek hi rule (client, 27 Dec): pichle 7 din ke downloads, barabar hon toh kul downloads, phir naam. Jise is hafte
 * kisi ne download nahi kiya woh hafte ki list mein nahi. Poori list mein kisi ka nahi (nayi site / shaant hafta) = kul downloads
 * ki list, `weekly` false: page use "all time" likhe, "this week" nahi.
 */
export function rankWeekly<T extends Ranked>(list: readonly T[], nameOf: (item: T) => string): { weekly: boolean; items: T[] } {
  const weekly = list.some((x) => x.week > 0);
  const value = (x: T) => (weekly ? x.week : x.downloads);
  return {
    weekly,
    items: list
      .filter((x) => value(x) > 0)
      .sort((a, b) => value(b) - value(a) || b.downloads - a.downloads || nameOf(a).localeCompare(nameOf(b))),
  };
}

/** Asli photo wale characters pehle (cards achhe dikhte hain), baaki unke baad: order downloads ka hi rehta hai */
export const portraitFirst = (list: CharacterEntry[]) => [...list.filter((c) => c.portrait), ...list.filter((c) => !c.portrait)];

/**
 * Header ke peeche ki wide image, null = blurred poster. Asli logon / manga mein import ki "backdrop" aksar poster hi ya patla
 * banner hoti hai, isliye wahan sirf admin ki upload ki hui dikhti hai (client, 2 Jan: nayi backdrop dikhti hi nahi thi).
 */
export const wideArt = (s: Pick<Source, "backdrop" | "poster">, c?: Pick<Category, "ambient">) =>
  !c?.ambient || (s.backdrop.startsWith("/media/") && s.backdrop !== s.poster) ? s.backdrop : null;

/** Category ki tasveer: uske sabse zyada download hone wale title ka wide art (asli logon / manga mein poster). `poster`: hamesha poster (homepage ke khade cards, client 30 Dec) */
export function categoryArt(c: Pick<Catalog, "categories" | "sources">, poster = false): Map<CategoryId, string> {
  const top = new Map<CategoryId, Source>();
  for (const s of c.sources) {
    const best = top.get(s.category);
    if (s.packs > 0 && (!best || s.downloads > best.downloads)) top.set(s.category, s);
  }
  return new Map([...top].map(([id, s]) => [id, (!poster && wideArt(s, c.categories.find((k) => k.id === id))) || s.poster]));
}

/**
 * Naye titles (naye packs nahi): title tab "naya" jab uska pehla pack site pe aaya. `fresh`: is hafte ke hain.
 * Is hafte 3 se kam hon toh sabse naye titles, aur page "New this week" nahi likhta.
 */
export function newestTitles(c: Pick<Catalog, "sources" | "packs">, limit: number) {
  const since = new Map<string, number>();
  for (const p of c.packs) since.set(p.sourceSlug, Math.min(p.published, since.get(p.sourceSlug) ?? Infinity));
  const list = c.sources
    .filter((s) => since.has(s.slug))
    .map((source) => ({ source, hours: hoursSince(since.get(source.slug)!) }))
    .sort((a, b) => a.hours - b.hours);
  const week = list.filter((t) => t.hours < 7 * 24);
  return { fresh: week.length >= 3, titles: (week.length >= 3 ? week : list).slice(0, limit) };
}
