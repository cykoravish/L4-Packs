/** Creator Kit uploads ke rules, browser aur server dono ke liye. Asli rok: db/queries/kit.ts */

import type { PackStatus } from "./pack-rules";

/** Files wale kits ek hi form se (kit-form.tsx), tutorial YouTube link se (tutorial-form.tsx) */
export type FileKit = "music" | "sfx" | "voice-line" | "picture" | "overlay";
export type KitKind = FileKit | "tutorial";
/** Jinke groups hote hain: genre, folder, picture category (18 Dec), app */
export type GroupedKit = "music" | "sfx" | "picture" | "overlay" | "tutorial";
/** Naam admin se badalne wali saari lists: upar wali + tutorials ke topics */
export type GroupKind = GroupedKit | "topic";

type KitText = { one: string; many: string; title: string; text: string };
export const kits: Record<KitKind, KitText> = {
  music: { one: "track", many: "tracks", title: "Upload music", text: "Add one track or a whole batch of the same genre." },
  sfx: { one: "sound", many: "sounds", title: "Upload SFX", text: "Add one sound or a whole folder at once." },
  "voice-line": { one: "voice line", many: "voice lines", title: "Upload voice lines", text: "Pick the character once, then add all their lines." },
  picture: { one: "picture", many: "pictures", title: "Upload pictures", text: "Any picture: stills, wallpapers, renders, textures. Kept in original quality." },
  overlay: { one: "overlay", many: "overlays", title: "Upload overlays", text: "Light leaks, grain, particles, frames: images or videos to lay over an edit." },
  tutorial: { one: "tutorial", many: "tutorials", title: "Add a tutorial", text: "Paste a YouTube link. The title and thumbnail fill in on their own." },
};
export const isKitKind = (k: unknown): k is KitKind => typeof k === "string" && Object.hasOwn(kits, k);
export const isFileKit = (k: unknown): k is FileKit => isKitKind(k) && k !== "tutorial";
export const isGroupedKit = (k: unknown): k is GroupedKit => k === "music" || k === "sfx" || k === "picture" || k === "overlay" || k === "tutorial";
export const groupName: Record<GroupKind, string> = { music: "Genre", sfx: "Folder", picture: "Category", overlay: "Category", tutorial: "App", topic: "Topic" };
export const isGroupKind = (k: unknown): k is GroupKind => typeof k === "string" && Object.hasOwn(groupName, k);

/** "1 track", "12 tracks" */
export const kitCount = (kind: KitKind, n: number) => `${n} ${n === 1 ? kits[kind].one : kits[kind].many}`;

/** Ek request mein itni files. Form isse zyada ko hisson mein bhejta hai, ginti ki koi had nahi (client, 27 Dec) */
export const MAX_KIT = 50;

/** Tutorial ka topic title ke shabdon se, jab admin ne na chuna ho. Kram zaroori: "glitch text" = text, "shake transition" = transition */
const topicWords: [string, RegExp][] = [
  ["transitions", /transition|time ?slice/],
  ["velocity", /twixtor|velocity|speed ?ramp|slow ?mo|time ?remap/],
  ["text", /\btext|title|typograph|lyric|caption/],
  ["colour", /\bcc\b|colou?r|grading|saturat/],
  ["masking", /mask|rotoscop|tracking|cut ?out/],
  ["audio-sync", /audio|beat|sync/],
  ["export", /quality|export|render|upscal|4k/],
  ["effects", /effect|glitch|shake|blur|glow|border|ripple|zoom|diffusion|flash/],
  ["basics", /basic|beginner|full .*edit|how to edit|edit (alight|tutorial)/],
];
export const guessTopic = (title: string) => topicWords.find(([, words]) => words.test(title.toLowerCase()))?.[0] ?? null;
/** Waveform ki itni bars, har ek 0-100 */
export const PEAKS = 56;

export type TutorialLevel = "beginner" | "intermediate" | "advanced";
export const tutorialLevels: Record<TutorialLevel, string> = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" };

export type KitGroup = { id: string; label: string };

/** File ke naam se title: "03 - deep_whoosh (1).wav" → "deep whoosh" */
const cleanName = (name: string) =>
  name
    .replace(/\.[a-z0-9]{1,5}$/i, "")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\s*\(\d+\)$/, "") // browser ka "(1)"
    .replace(/^\d{1,3}\s*[.)-]\s*(?=\S)/, "")
    .trim();
export const titleFromFile = (name: string) => cleanName(name).slice(0, 120);
/**
 * File ke naam mein kaun pehle hai. Naam se pata nahi chal sakta, isliye form mein choice hai. Default title pehle
 * (client ki files: "Boombastic - Shaggy.mp3").
 */
export type TrackOrder = "title-first" | "artist-first";
export const trackOrders: Record<TrackOrder, string> = { "title-first": "Song - Artist", "artist-first": "Artist - Song" };

/** "Boombastic - Shaggy.mp3" → title + artist. Kai dash hon toh artist ek hi hissa hai, baaki sab title */
export function trackFromFile(name: string, order: TrackOrder): { title: string; artist: string } {
  // Kaatna baad mein: lamba title artist ko na kaate
  const parts = cleanName(name).split(/\s+[-–—]\s+/);
  if (parts.length < 2) return { title: parts[0].slice(0, 120), artist: "" };
  const artist = (order === "title-first" ? parts.pop() : parts.shift())!;
  return { title: parts.join(" - ").trim().slice(0, 120), artist: artist.trim().slice(0, 80) };
}

const versions: [string, RegExp][] = [
  ["Sped up", /\b(sped|speed)[\s-]?up\b|\bnightcore\b/i],
  ["Slowed", /\bslowed\b|\breverb\b/i],
  ["Instrumental", /\binstrumental\b/i],
  ["Acapella", /\ba\s?cappella\b|\bacapella\b/i],
  ["Remix", /\bremix\b/i],
];
/** Gaane ka version naam se ("Metamorphosis (slowed + reverb)" → "Slowed"), kuch na likha ho toh "" = original */
export const versionOf = (title: string) => versions.find(([, re]) => re.test(title))?.[0] ?? "";

/** Kisi bhi shakal ka YouTube link → video id */
export function youtubeId(link: string): string | null {
  const s = link.trim();
  const url = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  if (!URL.canParse(url)) return null;
  const u = new URL(url);
  const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
  const path = u.pathname.split("/").filter(Boolean);
  const id =
    host === "youtu.be" ? path[0] : host === "youtube.com" || host === "youtube-nocookie.com" ? (path[0] === "watch" ? u.searchParams.get("v") : /^(shorts|live|embed)$/.test(path[0] ?? "") ? path[1] : null) : null;
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}
export const youtubeUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;

/* ---------------- Form aur server ke beech ---------------- */

export type KitItem = {
  uploadId: string;
  title: string;
  /** Music */
  artist: string;
  /** Audio */
  seconds: number | null;
  peaks: number[] | null;
  /** Picture / overlay (video ka: ek frame) */
  picture: { width: number; height: number; image: string } | null;
  /** Music ka cover, file se / online mila / khud chuna */
  cover: string | null;
  /** Overlay */
  transparent: boolean;
};
export type KitInput = {
  kind: FileKit;
  /** Music: genre, SFX: folder, picture: category */
  groupId: string | null;
  /** Voice line (zaroori) aur picture (optional) */
  sourceId: number | null;
  characterId: number | null;
  newCharacter: string;
  newCharacterImage: string | null;
  credit: string;
  items: KitItem[];
  allowDuplicate: boolean;
  duplicateNote: string;
};
export type KitDuplicateQuery = Pick<KitInput, "kind" | "groupId" | "sourceId" | "characterId" | "newCharacter"> & {
  items: Pick<KitItem, "title" | "artist" | "uploadId">[];
};
/** `item` = list mein kaunsi file. sameFile: bilkul wahi file; warna sirf naam same hai */
export type KitDuplicate = { item: number; sameFile: boolean; title: string; status: PackStatus; credit: string; when: string };

export type TutorialInput = { link: string; title: string; groupId: string; topicId: string; level: TutorialLevel; seconds: number | null; image: string };
/** Ek maujooda item badalna. Jo field is kind pe nahi lagta woh server ignore karta hai */
export type KitEditInput = {
  id: number;
  version: string;
  title: string;
  artist: string;
  groupId: string | null;
  topicId: string | null;
  level: TutorialLevel | null;
  transparent: boolean;
  seconds: number | null;
  image: string | null;
  credit: string;
  sourceId: number | null;
  characterId: number | null;
  newCharacter: string;
  newCharacterImage: string | null;
  allowDuplicate: boolean;
  duplicateNote: string;
};
export type TutorialInfo = { id: string; title: string; channel: string };
export type KitSaved = { count: number; status: "published" | "pending" };
