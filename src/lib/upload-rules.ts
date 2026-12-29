import { can, canUploadAnyPack, isOwner, type Access } from "./permissions";

/** Upload ke rules, browser aur server dono ke liye. Asli rok server pe (db/queries/uploads.ts). */

export type UploadKind = "pack-video" | "clip" | "music" | "sfx" | "voice-line" | "picture" | "overlay" | "sponsor-video";

const video = ["mp4", "mov", "mkv", "webm"];
const audio = ["mp3", "wav", "flac", "m4a", "ogg"];

export const uploadKinds: Record<UploadKind, { label: string; types: readonly string[]; maxMb: number }> = {
  "pack-video": { label: "Pack video", types: video, maxMb: 10_000 },
  clip: { label: "Single clip", types: video, maxMb: 1_000 },
  music: { label: "Music", types: audio, maxMb: 50 },
  sfx: { label: "Sound effect", types: audio, maxMb: 20 },
  "voice-line": { label: "Voice line", types: audio, maxMb: 20 },
  // GIF + AVIF bhi (client, 18 Dec: "any kind of picture")
  picture: { label: "Picture", types: ["jpg", "jpeg", "png", "webp", "gif", "avif"], maxMb: 30 },
  overlay: { label: "Overlay", types: ["png", "webp", "gif", "jpg", "jpeg", "avif", "mp4", "mov", "webm"], maxMb: 500 },
  // Sponsor ka video (owner, Phase 6): sirf woh formats jo har browser chala le
  "sponsor-video": { label: "Sponsor video", types: ["mp4", "webm"], maxMb: 200 },
};
export const allKinds = Object.keys(uploadKinds) as UploadKind[];
export const isUploadKind = (k: unknown): k is UploadKind => typeof k === "string" && Object.hasOwn(uploadKinds, k);

/** Pack ki category pack form save karte waqt check hoti hai; file bhejne ke liye kisi ek category ka haq kaafi hai */
export const canUploadKind = (u: Access, kind: UploadKind) =>
  kind === "sponsor-video" ? isOwner(u) : kind === "pack-video" || kind === "clip" ? canUploadAnyPack(u) : can(u, `upload.${kind}`);

export const extensionOf = (name: string) => /\.([a-z0-9]{1,5})$/i.exec(name)?.[1].toLowerCase() ?? "";

/**
 * Ek tukda. R2 mein aakhri ko chhod ke sab barabar hone chahiye, kam se kam 5 MB; Worker ek request mein 100 MB
 * tak leta hai. 8 MB: 7 GB = ~840 requests, aur net toote toh itna hi dobara jaata hai.
 * Badla toh adhoore uploads ke purane tukde kaam nahi aayenge.
 */
export const PART_SIZE = 8 * 1024 * 1024;
export const partCount = (size: number) => Math.max(1, Math.ceil(size / PART_SIZE));
export const partLength = (size: number, n: number) => (n < partCount(size) ? PART_SIZE : size - PART_SIZE * (partCount(size) - 1));

/** Tukde yahan jaate hain. Live pe worker.ts ise Next se pehle hi pakad leta hai. */
export const PART_PATH = "/api/upload/part";
/** Private file ka preview (signed link), yeh bhi worker.ts seedha deta hai */
export const FILE_PATH = "/api/upload/file";
/** Site ka audio player (published kit audio) */
export const AUDIO_PATH = "/api/kit/audio";
/** Published GIF picture ki asli (animated) file: site pe preview WebP still hota hai, chalti GIF yahan se */
export const PICTURE_PATH = "/api/kit/picture";
/** Ek start call mein itni files */
export const MAX_START = 50;

/** Owner ki limits (settings table, key "storage"). MB mein. */
export type StorageLimits = { totalMb: number; maxMb: Record<UploadKind, number> };
// 9 GB: R2 10 GB tak free hai, baaki jagah images aur page cache ke liye. Isse upar owner khud badhaye tabhi paisa lage.
export const defaultLimits: StorageLimits = {
  totalMb: 9_000,
  maxMb: Object.fromEntries(allKinds.map((k) => [k, uploadKinds[k].maxMb])) as Record<UploadKind, number>,
};
/** Itna bharte hi owner ko warning */
export const WARN_AT = 0.8;

/** /api/upload se: har file ka jawab. `parts` = jo tukde pehle se pahunch chuke hain */
export type StartFile = { name: string; size: number; lastModified: number };
export type StartResult = { id: string; token: string; parts: number[]; ready: boolean } | { message: string };
export type UnfinishedUpload = { id: string; name: string; size: number; percent: number };
