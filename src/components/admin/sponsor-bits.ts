// Sponsors pages ke chhote shared styles. "use client" file se export kiya string server page mein string nahi rehta,
// isliye alag (site/button-styles.ts jaisa).
export const button =
  "inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/12 px-3 text-[13px] text-white/85 transition-colors hover:border-white/30 hover:text-white disabled:opacity-50";

/** "2026-12-20" → "20 Dec" */
export const shortDay = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** Chalu hai, band hai, ya muddat ke bahar */
export function promoState(p: { enabled: number; startsOn: string | null; endsOn: string | null }, today: string) {
  if (!p.enabled) return { live: false, text: "Off" };
  if (p.startsOn && p.startsOn > today) return { live: false, text: `Starts ${shortDay(p.startsOn)}` };
  if (p.endsOn && p.endsOn < today) return { live: false, text: `Ended ${shortDay(p.endsOn)}` };
  return { live: true, text: p.endsOn ? `On until ${shortDay(p.endsOn)}` : "On" };
}

/** Click rate, "—" jab views hi nahi */
export const rate = (clicks: number, views: number) => (views ? `${((clicks / views) * 100).toFixed(clicks / views < 0.1 ? 1 : 0)}%` : "—");
