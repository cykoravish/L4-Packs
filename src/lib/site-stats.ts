/**
 * Site ke numbers (About, Advertise, Premium pages). Client (12 Dec): Advertise ke stats asli data
 * se aane chahiye, nakli numbers nahi. Isliye jo abhi track nahi hota uska `value` null hai aur page
 * "Live at launch" dikhata hai. Phase E mein yahi function D1 / Cloudflare Analytics / Discord se
 * bharega (catalog counts abhi mock catalog se, baad mein D1 se).
 */
import { categories, packs, sources } from "./mock-data";
import { resources } from "./mock-resources";

export type SiteStat = {
  key: string;
  label: string;
  /** null = abhi track nahi hota (launch pe asli source se) */
  value: number | null;
  /** Number kahan se aata hai (advertisers ko bharosa) */
  source: string;
};

export function catalogStats() {
  const characters = new Set(packs.map((p) => `${p.sourceSlug}:${p.character}`)).size;
  return {
    packs: packs.length,
    titles: sources.length,
    characters,
    categories: categories.length,
    kitFiles: resources.reduce((n, r) => n + r.count, 0),
  };
}

/** Advertise page ke 6 audience numbers */
export function audienceStats(): SiteStat[] {
  const c = catalogStats();
  return [
    { key: "visitors", label: "Monthly visitors", value: null, source: "Cloudflare Web Analytics" },
    { key: "views", label: "Monthly page views", value: null, source: "Cloudflare Web Analytics" },
    { key: "downloads", label: "Monthly downloads", value: null, source: "L4 download log" },
    { key: "users", label: "Registered users", value: null, source: "Discord logins" },
    { key: "packs", label: "Total packs", value: c.packs, source: "Live catalog" },
    { key: "discord", label: "Discord members", value: null, source: "L4 Discord server" },
  ];
}
