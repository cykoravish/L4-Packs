/**
 * Site ke numbers (About, Advertise, Premium pages). Client (12 Dec): Advertise ke stats asli data
 * se aane chahiye, nakli numbers nahi. 27 Dec: har number ke saath uski muddat, aur jo source jawab na de
 * uska `value` null = "Unavailable". Audience db/queries/audience.ts se, catalog db/queries/site.ts getCatalog se.
 */
import type { Catalog } from "./catalog";

export type SiteStat = {
  key: string;
  label: string;
  /** null = source ne jawab nahi diya */
  value: number | null;
  /** Kis muddat ka number hai */
  period: string;
  /** Number kahan se aata hai (advertisers ko bharosa) */
  source: string;
};

/** visits = Cloudflare ki "visits" (kisi doosri site / seedhe se aana), alag-alag log nahi. Isliye label bhi "Visits" */
export type Audience = { visits: number | null; views: number | null; downloads: number | null; users: number | null; discord: number | null };

export function catalogStats(catalog: Catalog) {
  return {
    packs: catalog.packs.length,
    titles: catalog.sources.filter((s) => s.packs > 0).length,
    characters: catalog.characters.length,
    categories: catalog.categories.length,
    kitFiles: catalog.kits.reduce((n, r) => n + r.count, 0),
  };
}

/** Advertise page ke 6 audience numbers */
export function audienceStats(catalog: Catalog, a: Audience): SiteStat[] {
  const c = catalogStats(catalog);
  return [
    { key: "visitors", label: "Visits", value: a.visits, period: "Last 30 days", source: "Cloudflare Web Analytics" },
    { key: "views", label: "Page views", value: a.views, period: "Last 30 days", source: "Cloudflare Web Analytics" },
    { key: "downloads", label: "Downloads", value: a.downloads, period: "Last 30 days", source: "Repeat downloads not counted" },
    { key: "users", label: "Registered members", value: a.users, period: "Total today", source: "Discord logins" },
    { key: "packs", label: "Packs", value: c.packs, period: "Total today", source: "Live catalog" },
    { key: "discord", label: "Discord members", value: a.discord, period: "Total today", source: "L4 Discord server" },
  ];
}
