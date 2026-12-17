import { packPermissions, type PackPermission, type Permission } from "./permissions";

/**
 * Creator application ke rules, browser + server dono ke liye. Asli check: db/queries/applications.ts.
 * Client spec §3: ek application mein ek hi main type. Approve karte waqt owner asli permissions chunta hai,
 * `suggestedPermissions` sirf shuruaati tick hai.
 */
export const applicationKinds = {
  packs: { label: "Scenepacks & clip packs", text: "Full character videos or clip packs", permission: null },
  music: { label: "Music", text: "Tracks editors cut to", permission: "upload.music" },
  sfx: { label: "SFX", text: "Sound effects", permission: "upload.sfx" },
  "voice-line": { label: "Voice lines", text: "Character quotes", permission: "upload.voice-line" },
  picture: { label: "Pictures", text: "Stills and wallpapers", permission: "upload.picture" },
  tutorial: { label: "Tutorials", text: "Editing videos on YouTube", permission: "upload.tutorial" },
} as const satisfies Record<string, { label: string; text: string; permission: Permission | null }>;
export type ApplicationKind = keyof typeof applicationKinds;
export const isApplicationKind = (v: unknown): v is ApplicationKind => typeof v === "string" && Object.hasOwn(applicationKinds, v);

export const applicationPaces = { weekly: "Every week", monthly: "A few a month", sometimes: "Now and then" } as const;
export type ApplicationPace = keyof typeof applicationPaces;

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
  const p = applicationKinds[kind].permission;
  return p ? [p] : categories.filter(isPackCategory).map(categoryPermission);
}

export const isUrl = (u: string) => /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(u.trim());

export type ApplicationInput = {
  kind: ApplicationKind;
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
