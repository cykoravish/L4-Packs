/** Creator kit uploads ke rules, browser aur server dono ke liye. Asli rok: db/queries/kit.ts */

import type { PackStatus } from "./pack-rules";

/** Files wale kits ek hi form se (kit-form.tsx), tutorial YouTube link se (tutorial-form.tsx) */
export type FileKit = "music" | "sfx" | "voice-line" | "picture";
export type KitKind = FileKit | "tutorial";
/** Jinke groups hote hain: genre, folder, app */
export type GroupedKit = "music" | "sfx" | "tutorial";

type KitText = { one: string; many: string; title: string; text: string };
export const kits: Record<KitKind, KitText> = {
  music: { one: "track", many: "tracks", title: "Upload music", text: "Add one track or a whole batch of the same genre." },
  sfx: { one: "sound", many: "sounds", title: "Upload SFX", text: "Add one sound or a whole folder at once." },
  "voice-line": { one: "voice line", many: "voice lines", title: "Upload voice lines", text: "Pick the character once, then add all their lines." },
  picture: { one: "picture", many: "pictures", title: "Upload pictures", text: "Stills and wallpapers, kept in original quality." },
  tutorial: { one: "tutorial", many: "tutorials", title: "Add a tutorial", text: "Paste a YouTube link. The title and thumbnail fill in on their own." },
};
export const isKitKind = (k: unknown): k is KitKind => typeof k === "string" && Object.hasOwn(kits, k);
export const isFileKit = (k: unknown): k is FileKit => isKitKind(k) && k !== "tutorial";
export const isGroupedKit = (k: unknown): k is GroupedKit => k === "music" || k === "sfx" || k === "tutorial";
export const groupName: Record<GroupedKit, string> = { music: "Genre", sfx: "Folder", tutorial: "App" };

/** "1 track", "12 tracks" */
export const kitCount = (kind: KitKind, n: number) => `${n} ${n === 1 ? kits[kind].one : kits[kind].many}`;

/** Ek save mein itni files */
export const MAX_KIT = 50;
/** Waveform ki itni bars, har ek 0-100 */
export const PEAKS = 56;

export type PictureType = "still" | "wallpaper";
export const pictureTypes: Record<PictureType, string> = { still: "Still", wallpaper: "Wallpaper" };
export type TutorialLevel = "beginner" | "intermediate" | "advanced";
export const tutorialLevels: Record<TutorialLevel, string> = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" };

export type KitGroup = { id: string; label: string };

/** File ke naam se title: "03 - deep_whoosh (1).wav" → "deep whoosh" */
export function titleFromFile(name: string) {
  const t = name
    .replace(/\.[a-z0-9]{1,5}$/i, "")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\s*\(\d+\)$/, "") // browser ka "(1)"
    .replace(/^\d{1,3}\s*[.)-]\s*(?=\S)/, "")
    .trim();
  return t.slice(0, 120);
}
/** "Kordhell - Murder In My Mind.mp3" → artist + title */
export function trackFromFile(name: string): { title: string; artist: string } {
  const t = titleFromFile(name);
  const m = /^(.{1,60}?)\s+[-–—]\s+(.+)$/.exec(t);
  return m ? { artist: m[1].trim(), title: m[2].trim() } : { artist: "", title: t };
}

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
  /** Picture */
  picture: { type: PictureType; width: number; height: number; image: string } | null;
};
export type KitInput = {
  kind: FileKit;
  /** Music: genre, SFX: folder */
  groupId: string | null;
  /** Voice line aur picture */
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

export type TutorialInput = { link: string; title: string; groupId: string; level: TutorialLevel; seconds: number | null; image: string };
/** Ek maujooda item badalna. Jo field is kind pe nahi lagta woh server ignore karta hai */
export type KitEditInput = {
  id: number;
  version: string;
  title: string;
  artist: string;
  groupId: string | null;
  level: TutorialLevel | null;
  pictureType: PictureType | null;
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
