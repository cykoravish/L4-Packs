// L4 Premium ke rules (Phase 8). Koi import nahi: website, worker.ts (cron, bot) aur browser teeno padhte hain.
//
// Premium hai = Patreon pe chuna hua tier chal raha hai, YA owner ne haath se diya hai. Har jagah (download limit,
// gateway, priority request, Discord role) isi ek SQL se pucha jaata hai.

/** `user` = SQL mein user id ka column / param, jaise "u.id" ya "?1" */
export const PREMIUM_SQL = (user: string) => `(
  EXISTS (SELECT 1 FROM patreon_links pl WHERE pl.user_id = ${user} AND pl.active = 1 AND pl.valid_until > CURRENT_TIMESTAMP)
  OR EXISTS (SELECT 1 FROM premium_grants pg WHERE pg.user_id = ${user} AND (pg.until IS NULL OR pg.until > CURRENT_TIMESTAMP)))`;

export async function hasPremium(db: D1Database, userId: string) {
  return Boolean((await db.prepare(`SELECT ${PREMIUM_SQL("?1")} AS yes`).bind(userId).first<{ yes: number }>())?.yes);
}

export type PatreonTier = { id: string; title: string; cents: number };
export type PatreonPage = { campaignId: string; name: string; url: string; tiers: PatreonTier[] };

/** D1 settings key 'premium'. Tokens yahan nahi (key 'patreon', encrypted, lib/patreon.ts) */
export type PremiumSettings = {
  /** Admin ka switch: site pe "Join" dikhe ya "Launching soon" */
  open: boolean;
  /** Sirf dikhane wale daam. Asli charge Patreon ke tier ka hota hai */
  usd: string;
  inr: string;
  period: string;
  benefits: string[];
  /** Client ka juda hua Patreon page */
  page: PatreonPage | null;
  /** Kaunse Patreon tiers = Premium */
  tierIds: string[];
};

export const MAX_BENEFITS = 8;

export const defaultPremium: PremiumSettings = {
  open: false,
  usd: "$5",
  inr: "₹399",
  period: "month",
  benefits: [
    "Everything in Free",
    "Unlimited downloads",
    "No sponsor page, no countdown",
    "Direct downloads, straight to the file",
    "Selected-clip ZIPs without limits",
    "Priority requests",
    "L4 Premium role on Discord",
  ],
  page: null,
  tierIds: [],
};

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Sirf https://…patreon.com links (browser ko button mein jaata hai) */
export function patreonUrl(v: unknown): string {
  try {
    const u = new URL(String(v), "https://www.patreon.com");
    return u.protocol === "https:" && /(^|\.)patreon\.com$/.test(u.hostname) ? u.href : "https://www.patreon.com";
  } catch {
    return "https://www.patreon.com";
  }
}

/** DB ki value → saaf settings (purana / adhoora ho toh default) */
export function parsePremium(raw: unknown): PremiumSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof PremiumSettings, unknown>>;
  const p = r.page as Partial<PatreonPage> | null | undefined;
  const page =
    p && typeof p.campaignId === "string"
      ? {
          campaignId: p.campaignId,
          name: str(p.name, 100) || "Patreon",
          url: patreonUrl(p.url),
          tiers: (Array.isArray(p.tiers) ? p.tiers : []).map((t) => ({ id: String(t.id), title: str(t.title, 100), cents: Number(t.cents) || 0 })),
        }
      : null;
  const benefits = Array.isArray(r.benefits) ? r.benefits.map((b) => str(b, 90)).filter(Boolean).slice(0, MAX_BENEFITS) : [];
  return {
    open: r.open === true,
    usd: str(r.usd, 12) || defaultPremium.usd,
    inr: str(r.inr, 12) || defaultPremium.inr,
    period: str(r.period, 12) || defaultPremium.period,
    benefits: benefits.length ? benefits : defaultPremium.benefits,
    page,
    tierIds: Array.isArray(r.tierIds) ? r.tierIds.map(String).filter((id) => page?.tiers.some((t) => t.id === id)) : [],
  };
}

/** Public site ko itna hi chahiye. `join` null = abhi khula nahi */
export type PremiumPlan = { usd: string; inr: string; period: string; benefits: string[]; join: string | null };
export const planOf = (s: PremiumSettings): PremiumPlan => ({
  usd: s.usd,
  inr: s.inr,
  period: s.period,
  benefits: s.benefits,
  join: s.open && s.page && s.tierIds.length ? s.page.url : null,
});

/** Account → Subscription ka haal (/api/patreon/status) */
export type PremiumState = {
  premium: boolean;
  patreon: { name: string; tier: string; status: string; active: boolean; /** Cancel kar diya: nextCharge pe payment nahi, Premium khatam */ cancelled: boolean; nextCharge: string | null } | null;
  /** Owner ne diya: until null = koi end date nahi */
  gift: { until: string | null } | null;
};
