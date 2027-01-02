/** Pack upload ke rules, browser aur server dono ke liye (docs/pack-system-spec.md). Asli rok: db/queries/packs.ts */

export type PackKind = "scenepack" | "clippack" | "intro";
export type ScenepackType = "normal" | "parallel" | "custom";
export type Processing = "raw" | "upscaled" | "interpolated" | "upscaled-interpolated";
export type ClipFormat = "combined" | "separate";
export type Quality = "1080p" | "2K" | "4K" | "REMUX";
export type PackStatus = "draft" | "pending" | "rejected" | "published" | "hidden";

export const scenepackTypes: Record<ScenepackType, string> = { normal: "Normal", parallel: "Parallel", custom: "Custom" };
export const processings: Record<Processing, string> = {
  raw: "Raw",
  upscaled: "Upscaled",
  interpolated: "Interpolated",
  "upscaled-interpolated": "Upscaled + interpolated",
};
export const qualities: readonly Quality[] = ["1080p", "2K", "4K", "REMUX"];
export const isOneOf = <T extends string>(map: Record<T, unknown>, v: unknown): v is T => typeof v === "string" && Object.hasOwn(map, v);

/** 120 sirf tab jab frames badhaye gaye hon */
export const fpsOptions = (p: Processing | null) => [24, 25, 30, 50, 60, ...(p?.includes("interpolated") ? [120] : [])];

/** Ek pack mein itne separate clips */
export const MAX_CLIPS = 500;
/** Link wale pack ka sabse bada size. 700.6 MB galti se 700.6 GB likha gaya tha (29 Dec), isliye had */
export const MAX_LINK_GB = 100;

/** Client ke minimums (31 Dec): ScenePack 60 second, clip pack 5 clips, har Intro 20 second. Pehle se pade packs pe nahi lagte */
export const MIN_SECONDS = 60;
export const MIN_CLIPS = 5;
export const MIN_INTRO_SECONDS = 20;
/** YouTube Clipper se bana ScenePack (client, 1 Jan): 20 second bhi chalta hai. Aam ScenePack upload 1 minute hi rahega */
export const MIN_YOUTUBE_SECONDS = 20;
/** Kai intros ek upload mein (alag files ya ek video): do se kam ho toh woh "ek intro" hai */
export const MIN_INTROS = 2;
export const minimumClips = (type: PackKind) => (type === "intro" ? MIN_INTROS : MIN_CLIPS);
/** Kya kam hai, form aur server dono yahi dikhate hain. null = theek (length pata na ho toh owner dekhta hai) */
export function belowMinimum(p: { type: PackKind; format: ClipFormat | null; seconds: number | null; clips: number; youtube: boolean }): string | null {
  if (p.type === "clippack") return p.clips < MIN_CLIPS ? `A clip pack needs at least ${MIN_CLIPS} clips. This one has ${p.clips}.` : null;
  if (p.type === "intro" && p.format && p.clips < MIN_INTROS) return `Add at least ${MIN_INTROS} intros, or choose "One intro".`;
  const min = p.type === "intro" ? MIN_INTRO_SECONDS : p.youtube ? MIN_YOUTUBE_SECONDS : MIN_SECONDS;
  // 0.01: theek 20 second ka cut 19.9996 bhi napa ja sakta hai
  if (p.seconds === null || p.seconds + 0.01 >= min) return null;
  return `${p.type === "intro" ? `An Intro must be at least ${MIN_INTRO_SECONDS} seconds` : p.youtube ? `A ScenePack from YouTube must be at least ${MIN_YOUTUBE_SECONDS} seconds` : "A ScenePack must be at least 1 minute"} long. This one is ${formatLength(Math.floor(p.seconds))}.`;
}
/** Alag-alag files wale intros: har ek ki apni length. Khaali = sab theek (jiski length pata nahi woh owner dekhta hai) */
export function shortIntros(list: { name: string; seconds: number | null }[]): string | null {
  const short = list.filter((i) => i.seconds !== null && i.seconds < MIN_INTRO_SECONDS);
  if (!short.length) return null;
  const names = short.slice(0, 3).map((i) => `${i.name} (${formatLength(Math.floor(i.seconds!))})`).join(", ");
  return `Every Intro must be at least ${MIN_INTRO_SECONDS} seconds long. Too short: ${names}${short.length > 3 ? ` and ${short.length - 3} more` : ""}.`;
}

export const PACK_TITLE_MAX = 80;

/** Pack kis YouTube video se bana (client, 29 Dec). Naam aur channel hamesha YouTube ke bataye hue, uploader ka credit alag */
export type YoutubeCredit = { id: string; title: string; channel: string; channelUrl: string | null };
/** YouTube Clipper sirf ek video wale packs ke liye: ScenePack, ya combined Clip Pack */
export const canBeFromYoutube = (p: { type: PackKind | null; format: ClipFormat | null }) => p.type === "scenepack" || (p.type === "clippack" && p.format === "combined");

/**
 * Kisi aur ka content, uski ijazat se (client, 30 Dec): kis platform ka, asli creator ka naam, link ho toh. Uploader ka credit alag.
 * YouTube Clipper wale packs pe nahi: unka credit YouTube khud batata hai (YoutubeCredit).
 */
export type OriginPlatform = "instagram" | "discord" | "telegram" | "youtube" | "other";
export type Origin = { platform: OriginPlatform; creator: string; link: string | null };
export type OriginInput = { platform: OriginPlatform | null; creator: string; link: string; /** "Ijazat hai" ka tick */ rights: boolean };
export const originPlatforms: Record<OriginPlatform, string> = { instagram: "Instagram", discord: "Discord", telegram: "Telegram", youtube: "YouTube", other: "Other" };
export const ORIGIN_MAX = 60;
/** Kahan ka: "Instagram", "Other" pe link ki site ("tiktok.com"), link bhi na ho toh null */
export const originPlace = (o: Origin) => (o.platform !== "other" ? originPlatforms[o.platform] : o.link ? new URL(o.link).hostname.replace(/^www\./, "") : null);
export const originText = (o: Origin) => [o.creator, originPlace(o)].filter(Boolean).join(", ");
const originHosts: Partial<Record<OriginPlatform, RegExp>> = {
  instagram: /^(www\.|m\.)?(instagram\.com|instagr\.am)$/,
  discord: /^((www|ptb|canary)\.)?(discord\.(com|gg)|discordapp\.com)$/,
  telegram: /^(www\.|web\.)?(t\.me|telegram\.(me|org))$/,
  youtube: /^(www\.|m\.|music\.)?(youtube\.com|youtu\.be)$/,
};
/** "instagram.com/x" bhi chalta hai → https link. Platform ka nahi, ya link hi nahi = null (badge aur link kabhi alag jagah ke na hon) */
export function originLink(platform: OriginPlatform, raw: string): string | null {
  const typed = raw.trim();
  const link = /^[a-z][a-z0-9+.-]*:/i.test(typed) ? typed.replace(/^http:/i, "https:") : `https://${typed}`;
  if (!typed || /\s/.test(typed) || !URL.canParse(link)) return null;
  const u = new URL(link);
  if (u.protocol !== "https:" || u.username || u.password || u.port || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(u.hostname)) return null;
  const host = originHosts[platform];
  return !host || host.test(u.hostname) ? u.href : null;
}
/** Form mein abhi kya kam hai. null = theek. Server bhi yahi dikhata hai */
export function originProblem(o: OriginInput): string | null {
  if (!isOneOf(originPlatforms, o.platform)) return "Choose where the original is from";
  if (!o.creator.trim()) return "Type the original creator's name";
  if (o.link.trim() && !originLink(o.platform, o.link)) return o.platform === "other" ? "Fix the link to the original" : `Use a link from ${originPlatforms[o.platform]}, or pick another platform`;
  return o.rights ? null : "Confirm that you may share this content";
}

/** Main character ke alawa itne aur ek hi pack mein (client, 29 Dec: ek video do baar upload na karni pade) */
export const MAX_EXTRAS = 9;
/** "Steve Rogers", "Steve & Tony", "Steve, Tony & Thor", zyada hon toh "Steve, Tony & 4 more" */
export function castName(names: string[]) {
  if (names.length < 2) return names[0] ?? "";
  if (names.length > 3) return `${names[0]}, ${names[1]} & ${names.length - 2} more`;
  return `${names.slice(0, -1).join(", ")} & ${names.at(-1)}`;
}

/** "Fight scenes ScenePack", "Clip Pack, upscaled", "Intro, raw" */
export function kindName(p: { type: PackKind; scenepackType: ScenepackType | null; customType: string | null; processing: Processing | null }) {
  if (p.type !== "scenepack") return `${p.type === "intro" ? "Intro" : "Clip Pack"}, ${processings[p.processing ?? "raw"].toLowerCase()}`;
  return p.scenepackType === "custom" ? `${p.customType} ScenePack` : `${scenepackTypes[p.scenepackType ?? "normal"]} ScenePack`;
}

/** Sirf Mega aur Google Drive ke share links */
export function linkHost(link: string): "mega" | "drive" | null {
  if (!URL.canParse(link)) return null;
  const u = new URL(link);
  if (u.protocol !== "https:" || u.username || u.pathname.length < 2) return null;
  if (/^(www\.)?mega\.(nz|io|co\.nz)$/.test(u.hostname)) return "mega";
  return u.hostname === "drive.google.com" ? "drive" : null;
}

/**
 * Season / episode ko ek hi shakal mein: "S1 EP2", "s01e02", "Season 1 Episode 2" → "s1e2". "Chapter 3" → "c3".
 * Duplicate check isi se hota hai. "S1-2" ka dash rehta hai (season 1 se 2), warna "s12" ban jaata.
 */
export const seasonKey = (label: string) =>
  label
    .toLowerCase()
    .replace(/seasons?/g, "s")
    .replace(/episodes?|eps?(?=[\s.:#-]*\d)/g, "e")
    .replace(/chapters?|ch(?=[\s.:#-]*\d)/g, "c")
    .replace(/[–—]/g, "-")
    .replace(/[^\p{L}\p{N}-]/gu, "")
    .replace(/(?<!\d)-|-(?!\d)/g, "")
    .replace(/(?<!\d)0+(?=\d)/g, "");

/** "8:27" / "1:02:30" → seconds. Galat likha ho toh null */
export function parseLength(s: string): number | null {
  if (!/^\d{1,3}(:[0-5]\d){1,2}$/.test(s.trim())) return null;
  return s.trim().split(":").reduce((n, part) => n * 60 + Number(part), 0) || null;
}
export function formatLength(seconds: number) {
  const s = Math.round(seconds), two = (n: number) => String(n).padStart(2, "0");
  return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
}

/* ---------------- Form aur server ke beech ---------------- */

/** Title kis upload ke liye chun rahe ho: permission isi se check hoti hai */
export type UploadFor = "pack" | "voice-line" | "picture";
export type UploadSource = {
  id: number;
  title: string;
  year: number | null;
  poster: string | null;
  categoryId: string;
  category: string;
  /** Asli log (actors, streamers…): "Character" ki jagah "Role or moment" */
  people: boolean;
  published: boolean;
  /** Creator ka naya title, owner ne abhi approve nahi kiya */
  pending: boolean;
};
export type UploadCharacter = { id: number; name: string; image: string | null };
/** Title ke characters bahar se (db/queries/cast.ts). AniList browser khud poochta hai: `ref` na ho toh naam + saal se */
export type CastList =
  | { from: "tmdb"; items: { name: string; image: string | null }[]; failed: boolean }
  | { from: "anilist"; ref: string | null; title: string; year: number | null; kind: "anime" | "manga" };
/** `blocked`: title hai, par is category ki permission nahi */
export type SourceMatches = { items: UploadSource[]; blocked: { title: string; category: string } | null };

export type PackInput = {
  type: PackKind;
  /** Khaali = apne aap "Character - ScenePack" */
  title: string;
  /** Kai videos ek saath, har ek apna pack: "Upload in bulk" permission chahiye */
  bulk?: boolean;
  scenepackType: ScenepackType | null;
  customType: string;
  processing: Processing | null;
  format: ClipFormat | null;
  method: "upload" | "link";
  sourceId: number;
  /** Ya maujooda character, ya naya naam */
  characterId: number | null;
  newCharacter: string;
  /** Naye naam ki photo (optional) */
  newCharacterImage: string | null;
  /** Usi video ke baaki characters, main wale ke baad */
  extras: { id: number | null; name: string; /** Sirf naye naam ki photo */ image?: string | null }[];
  season: string;
  audio: "sub" | "dub" | null;
  quality: Quality;
  fps: number;
  clipCount: number;
  description: string;
  credit: string;
  thumb: string;
  /** Chhota silent preview video (/media/preview/…), browser upload ke waqt banata hai. null = sirf thumbnail */
  preview: string | null;
  seconds: number | null;
  /** Length haath se likhi (browser video khol nahi paya): seedha publish nahi, owner dekhega */
  typedLength: boolean;
  /** method "link": separate clips ka folder bhi ho sakta hai */
  link: string;
  linkGb: number;
  /** method "upload": ek video, ya separate clips (order = clip number) */
  uploadId: string | null;
  clips: { uploadId: string; seconds: number | null; thumb: string | null; preview: string | null }[];
  /** YouTube Clipper: original video ka link. `rights` = uploader ne maana ki uske paas iska haq hai. null = YouTube se nahi */
  youtube: { link: string; rights: boolean } | null;
  /** Kisi aur ka content: asli creator ka credit. null = apna */
  origin: OriginInput | null;
  /** Duplicate ho tab: owner seedha allow karta hai, creator wajah likhta hai */
  allowDuplicate: boolean;
  duplicateNote: string;
  /** Maujooda pack badalna. keepFiles: wahi files, warna poori nayi */
  edit?: { id: number; version: string; keepFiles: boolean };
};
export type DuplicateQuery = Pick<PackInput, "type" | "scenepackType" | "customType" | "sourceId" | "characterId" | "newCharacter" | "season" | "link"> & { packId?: number };
/** Edit form ko bharne ke liye pack ki saari values */
export type PackEdit = Omit<PackInput, "extras" | "typedLength" | "uploadId" | "clips" | "edit" | "youtube" | "origin" | "sourceId" | "characterId" | "newCharacter" | "newCharacterImage" | "fps"> & {
  ref: string;
  id: number;
  version: string;
  status: PackStatus;
  fps: number | null;
  source: UploadSource;
  character: { id: number | null; name: string; image: string | null } | null;
  extras: { id: number | null; name: string; image: string | null }[];
  youtube: YoutubeCredit | null;
  origin: Origin | null;
  size: number;
};
export type DuplicatePack = {
  id: number;
  status: PackStatus;
  quality: Quality;
  fps: number | null;
  season: string | null;
  size: number | null;
  thumb: string | null;
  credit: string;
  when: string;
};
