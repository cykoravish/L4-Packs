/**
 * Creator analytics ke rules (client, 17 Dec). Browser aur server dono ke liye; ginti db/queries/stats.ts mein.
 *
 * "Valid" download = jispe aage creator ko paisa mil sakta hai (har 1000 pe). Client ne 18 Dec ko approve kiye:
 * - apne hi upload ka download valid nahi (own)
 * - ek member ek upload ko ek hi baar valid gin sakta hai, hamesha ke liye (repeat)
 * - ek network (IP hash) se ek upload pe 24 ghante mein IP_LIMIT accounts tak valid; usse aage **flagged** (ip-limit):
 *   reject nahi, owner `/admin/creators/flagged` pe dekh ke gine ya na gine (client: "flags … instead of rejecting")
 * - suspended / banned account ka download valid nahi (not-active)
 * Login ke bina download hota hi nahi (client, 12 Dec), isliye guest ka rule nahi.
 */

export const IP_LIMIT = 3;

export type DownloadReason = "own" | "repeat" | "ip-limit" | "not-active";
export const reasonLabels: Record<DownloadReason, string> = {
  own: "Their own upload",
  repeat: "Downloaded it before",
  "ip-limit": `More than ${IP_LIMIT} accounts on one network (flagged for review)`,
  "not-active": "Suspended or banned account",
};

/** Analytics ka din IST mein (client India mein hai): "2026-12-18" */
export const statsDay = (ms = Date.now()) => new Date(ms + 330 * 60_000).toISOString().slice(0, 10);

/** "2026-12-18" ke n din pehle / baad */
export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

export type StatPoint = { key: string; label: string; views: number; downloads: number; valid: number };
export type StatTotals = { views: number; downloads: number; valid: number };
