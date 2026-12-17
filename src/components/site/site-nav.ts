import { Gem, History, Settings, Upload, UserRound } from "lucide-react";

/**
 * Header, mobile menu aur footer ke links ek jagah (12 Dec, client ka navbar + footer round).
 * Naya page bane toh link yahin jodo, teeno jagah apne aap aa jayega.
 */

export type NavLink = { label: string; href: string; note?: string };

/** Official links. Discord invite abhi client se lena hai: tab tak Support page ka Discord section. */
export const social = {
  instagram: "https://www.instagram.com/l4scenepacks/",
  discord: null as string | null,
};
export const discordHref = social.discord ?? "/support#discord";
export const discordExternal = social.discord !== null;

/** Browse dropdown ka "Discover" hissa */
export const discoverLinks: NavLink[] = [
  { label: "This week's chart", href: "/trending", note: "Biggest movers right now" },
  { label: "Fresh drops", href: "/new", note: "Every pack, newest first" },
  { label: "All packs", href: "/packs", note: "Filter by type and quality" },
  { label: "Creators", href: "/creators", note: "The people cutting the packs" },
];

/** L4 ke baare mein (footer + mobile menu) */
export const companyLinks: NavLink[] = [
  { label: "L4 Premium", href: "/premium" },
  { label: "Support us", href: "/support" },
  { label: "Advertise", href: "/advertise" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

export const legalLinks: NavLink[] = [
  { label: "Terms", href: "/terms" },
  { label: "Privacy", href: "/privacy" },
  { label: "Refunds", href: "/refunds" },
  { label: "Digital delivery", href: "/delivery" },
  { label: "DMCA", href: "/dmca" },
];

/** User menu: account pages (step 5 mein bante hain) */
export const accountLinks: (NavLink & { key: "profile" | "downloads" | "uploads" | "subscription" | "settings" })[] = [
  { key: "profile", label: "Profile", href: "/account" },
  { key: "downloads", label: "Download history", href: "/account/downloads" },
  { key: "uploads", label: "My uploads", href: "/account/uploads" },
  { key: "subscription", label: "Subscription", href: "/account/subscription" },
  { key: "settings", label: "Settings", href: "/account/settings" },
];

/** Account links ke icons (user menu + account pages ka nav) */
export const accountIcons = { profile: UserRound, downloads: History, uploads: Upload, subscription: Gem, settings: Settings };

/** Official emails (Cloudflare Email Routing → client ka Gmail, 3 Dec) */
export const emails = {
  support: "support@l4packs.com",
  contact: "contact@l4packs.com",
  // 13 Dec: copyright notices ke liye alag address (client point 18)
  dmca: "dmca@l4packs.com",
};
