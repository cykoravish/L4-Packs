import { packPermissions, type PackPermission, type Permission } from "./permissions";

/**
 * Creator application ke rules, browser + server dono ke liye. Asli check: db/queries/applications.ts.
 * Client spec §3: ek application mein ek hi main type. Approve karte waqt owner asli permissions chunta hai,
 * `suggestedPermissions` sirf shuruaati tick hai.
 */
export const applicationKinds = {
  packs: { label: "ScenePacks, Clip Packs and Intros", text: "Full character videos, clips or intros", permission: null },
  music: { label: "Music", text: "Tracks editors cut to", permission: "upload.music" },
  sfx: { label: "SFX", text: "Sound effects", permission: "upload.sfx" },
  "voice-line": { label: "Voice lines", text: "Character quotes", permission: "upload.voice-line" },
  picture: { label: "Pictures", text: "Stills and wallpapers", permission: "upload.picture" },
  overlay: { label: "Overlays", text: "Light leaks, grain, frames", permission: "upload.overlay" },
  tutorial: { label: "Tutorials", text: "Editing videos on YouTube", permission: "upload.tutorial" },
} as const satisfies Record<string, { label: string; text: string; permission: Permission | null }>;
/** Creator ki main types (website form + Discord ka creator form) */
export type CreatorKind = keyof typeof applicationKinds;
/**
 * Moderator application (client, 23 Dec: Discord #apply ka alag button). Usi table mein, approve = staff role +
 * "Discord moderation". Sirf Discord se aati hai.
 */
export type ApplicationKind = CreatorKind | "moderator";
export const isApplicationKind = (v: unknown): v is CreatorKind => typeof v === "string" && Object.hasOwn(applicationKinds, v);
export const kindLabel = (k: ApplicationKind) => (k === "moderator" ? "Moderator" : (applicationKinds[k]?.label ?? k));

export const applicationPaces = { weekly: "Every week", monthly: "A few a month", sometimes: "Now and then" } as const;
/** Moderator: kitna active (wahi `pace` column) */
export const moderatorPaces = { daily: "Most days", weekly: "A few times a week", sometimes: "Weekends or now and then" } as const;
export type ApplicationPace = keyof typeof applicationPaces | keyof typeof moderatorPaces;
export const paceLabel = (kind: ApplicationKind, pace: ApplicationPace) =>
  (kind === "moderator" ? (moderatorPaces as Record<string, string>)[pace] : (applicationPaces as Record<string, string>)[pace]) ?? pace;

/** Moderator form ke jawab (`answers` JSON) */
export type ModeratorAnswers = { timezone: string; experience: string; why: string };
export const MOD_ANSWER_MAX = 1000;

export type ApplicationStatus = "pending" | "approved" | "rejected";

export const ABOUT_MAX = 500;
export const REASON_MAX = 500;
export const MAX_LINKS = 3;
/** Reject ke baad itne din baad dobara apply kar sakta hai (spam rokne ke liye) */
export const REAPPLY_DAYS = 7;

export const categoryPermission = (id: string) => `upload.pack.${id}` as PackPermission;
export const isPackCategory = (id: unknown): id is string => typeof id === "string" && Object.hasOwn(packPermissions, `upload.pack.${id}`);

/** Jo maanga hai woh permissions: packs → chuni hui categories, baaki → us type ki ek permission */
export function suggestedPermissions(kind: ApplicationKind, categories: readonly string[]): Permission[] {
  if (kind === "moderator") return ["discord.moderate"];
  const p = applicationKinds[kind].permission;
  return p ? [p] : categories.filter(isPackCategory).map(categoryPermission);
}

export const isUrl = (u: string) => /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(u.trim());

export type ApplicationInput = {
  kind: CreatorKind;
  categories: string[];
  links: string[];
  sample: string;
  pace: ApplicationPace;
  about: string;
};

/**
 * Apply page pe banda apni application ka haal dekhta hai. `uploads`: jo woh pehle se upload kar sakta hai
 * (creator aur cheez ke liye bhi apply kar sakta hai, client spec §3: "additional permissions later").
 * `again`: reject ke baad kab dobara bhej sakta hai (null = abhi).
 */
export type MyApplication =
  | { state: "owner" }
  | { state: "open"; uploads: string[]; rejected: { reason: string } | null }
  | { state: "pending"; kind: ApplicationKind; at: string; uploads: string[] }
  | { state: "wait"; reason: string; again: string; uploads: string[] };

export type ApplyResult = { ok: true } | { ok: false; message: string };
