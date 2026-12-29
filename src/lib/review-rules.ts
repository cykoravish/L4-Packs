/** Approval queue aur My uploads: packs + kit ek hi list mein. Browser aur server dono ke liye; asli rok db/queries/review.ts */

import { isKitKind, kits, type KitKind } from "./kit-rules";
import type { PackStatus } from "./pack-rules";

export type UploadType = "pack" | KitKind;
export const uploadTypes: Record<UploadType, string> = {
  pack: "Packs",
  music: "Music",
  sfx: "SFX",
  "voice-line": "Voice lines",
  picture: "Pictures",
  overlay: "Overlays",
  tutorial: "Tutorials",
};
export const isUploadType = (t: unknown): t is UploadType => t === "pack" || isKitKind(t);
export const typeName = (t: UploadType) => (t === "pack" ? "pack" : kits[t].one);

/** URL aur actions mein ek upload ka naam: "pack-12", "kit-9" */
export type UploadRef = { table: "pack" | "kit"; id: number };
export function parseRef(ref: unknown): UploadRef | null {
  const m = typeof ref === "string" ? /^(pack|kit)-([1-9]\d{0,12})$/.exec(ref) : null;
  return m && { table: m[1] as UploadRef["table"], id: Number(m[2]) };
}

export const statusName: Record<PackStatus, string> = {
  draft: "Draft",
  pending: "Waiting for approval",
  rejected: "Rejected",
  published: "Approved",
  hidden: "Hidden",
};

/** Ek baar mein itne chune ja sakte hain (ek page bhi itna hi) */
export const REVIEW_PAGE = 50;
export const REASON_MAX = 300;
/** Ek tap mein reject ki wajah */
export const quickReasons = ["Wrong title or character", "Quality is too low", "The file doesn't work", "Has a watermark or subtitles", "Already on L4"];

/** Jo dekha wahi approve ho: creator beech mein badal de toh version nahi milta */
export type Pick = { ref: string; version: string };

export type UploadRow = {
  ref: string;
  type: UploadType;
  title: string;
  place: string;
  facts: string;
  image: string | null;
  /** Audio: kuch ghante chalne wala link */
  audio: string | null;
  status: PackStatus;
  reason: string | null;
  duplicateNote: string | null;
  newName: string | null;
  /** Title bhi naya hai, owner ne abhi approve nahi kiya */
  newTitle: boolean;
  by: string;
  byId: string | null;
  when: string;
  version: string;
  /** Aise kitne uploads pehle se hain */
  twins: number;
};

export type Twin = { ref: string; title: string; text: string; status: PackStatus; image: string | null; sameFile: boolean };
