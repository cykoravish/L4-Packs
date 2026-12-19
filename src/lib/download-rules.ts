/**
 * Download flow ke rules (Phase 5, client spec §6). Server + browser dono use karte hain, isliye koi server import nahi.
 * Settings owner `/admin/gateway` se badalta hai; D1 `settings` table mein key 'downloads'.
 * Client (12 Dec): 5 free downloads roz, limit + period + gateway + countdown sab admin se.
 */

export type FreePeriod = "day" | "week" | "month";

export type DownloadSettings = {
  /** Band ho toh free member bhi seedha download karta hai (sponsor + countdown nahi) */
  gatewayEnabled: boolean;
  /** Sponsor kitni der dikhe (seconds) */
  countdownSeconds: number;
  /** Itne free downloads har period mein */
  freeLimit: number;
  freePeriod: FreePeriod;
};

export const defaultDownloadSettings: DownloadSettings = {
  gatewayEnabled: true,
  countdownSeconds: 8,
  freeLimit: 5,
  freePeriod: "day",
};

export const COUNTDOWN_MIN = 3;
export const COUNTDOWN_MAX = 60;
export const FREE_LIMIT_MAX = 100;

export const periodOptions: [FreePeriod, string][] = [
  ["day", "Every day"],
  ["week", "Every week"],
  ["month", "Every month"],
];

/** "5 downloads a day" wala hissa */
export const perPeriod: Record<FreePeriod, string> = { day: "a day", week: "a week", month: "a month" };
/** "3 left today" wala hissa */
export const thisPeriod: Record<FreePeriod, string> = { day: "today", week: "this week", month: "this month" };

/** DB ya form se aaya kuch bhi → sahi settings. Galat value default pe nahi girti: form ko galti batani hai. */
export function parseDownloadSettings(raw: unknown): DownloadSettings | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const whole = (v: unknown, min: number, max: number) => (Number.isInteger(v) && (v as number) >= min && (v as number) <= max ? (v as number) : null);
  const countdownSeconds = whole(r.countdownSeconds, COUNTDOWN_MIN, COUNTDOWN_MAX);
  const freeLimit = whole(r.freeLimit, 1, FREE_LIMIT_MAX);
  const freePeriod = periodOptions.some(([p]) => p === r.freePeriod) ? (r.freePeriod as FreePeriod) : null;
  if (typeof r.gatewayEnabled !== "boolean" || countdownSeconds === null || freeLimit === null || !freePeriod) return null;
  return { gatewayEnabled: r.gatewayEnabled, countdownSeconds, freeLimit, freePeriod };
}

/* ---------------- Period (IST) ---------------- */

// Limit IST ke din / hafte / mahine pe refill hoti hai (client India mein hai, stats bhi IST din use karte hain)
const IST_MS = 330 * 60_000;
const DAY_MS = 86_400_000;

/**
 * Is period ki shuruaat aur agla refill, UTC Date mein. Hafta Monday se.
 * `from` = download_events.created_at se compare karne ke liye "YYYY-MM-DD HH:MM:SS" (UTC, D1 ka format).
 */
export function periodWindow(period: FreePeriod, now = new Date()) {
  const ist = new Date(now.getTime() + IST_MS);
  const y = ist.getUTCFullYear();
  const m = ist.getUTCMonth();
  const d = ist.getUTCDate();
  let start = Date.UTC(y, m, d);
  let end = start + DAY_MS;
  if (period === "week") {
    const back = (ist.getUTCDay() + 6) % 7; // Monday = 0
    start -= back * DAY_MS;
    end = start + 7 * DAY_MS;
  } else if (period === "month") {
    start = Date.UTC(y, m, 1);
    end = Date.UTC(y, m + 1, 1);
  }
  const startUtc = new Date(start - IST_MS);
  const resetUtc = new Date(end - IST_MS);
  return { start: startUtc, reset: resetUtc, from: startUtc.toISOString().slice(0, 19).replace("T", " ") };
}

/** "in 5h 12m" / "in 3 days": agla refill kitni der mein */
export function resetIn(period: FreePeriod, now = new Date()) {
  const ms = periodWindow(period, now).reset.getTime() - now.getTime();
  const mins = Math.max(1, Math.ceil(ms / 60_000));
  if (mins < 60) return `in ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 48) return `in ${hours}h ${mins % 60}m`;
  return `in ${Math.round(hours / 24)} days`;
}

/** Admin ko dikhane ke liye: "Refills at 12:00 AM IST every day" */
export const resetText: Record<FreePeriod, string> = {
  day: "Refills every night at 12:00 AM IST.",
  week: "Refills every Monday at 12:00 AM IST.",
  month: "Refills on the 1st of every month at 12:00 AM IST.",
};

/** Meter ki dandiyan: limit 10 se zyada ho toh 10 hi (100 patli lakeerein nahi), bhara hissa usi hisaab se */
export function meterBars(limit: number, left: number): boolean[] {
  const n = Math.min(limit, 10);
  const on = Math.round((Math.max(0, left) / Math.max(1, limit)) * n);
  return Array.from({ length: n }, (_, i) => i < on);
}
