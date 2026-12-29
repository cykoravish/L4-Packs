import type { Category } from "@/lib/catalog";
import { Gem, History, Settings, Upload, UserRound } from "lucide-react";

/**
 * Header, phone ki bottom nav aur footer ke links ek jagah (12 Dec, client ka navbar + footer round).
 * Naya page bane toh link yahin jodo, teeno jagah apne aap aa jayega.
 */

export type NavLink = { label: string; href: string; note?: string };

// Social links, Discord invite aur emails: admin → Settings (lib/site-settings.ts, useSocial / getSiteSettings)

/** Browse dropdown ka "Discover" hissa */
export const discoverLinks: NavLink[] = [
  { label: "This week's chart", href: "/trending", note: "Biggest movers right now" },
  { label: "Fresh drops", href: "/new", note: "Every pack, newest first" },
  { label: "All packs", href: "/packs", note: "Filter by type and quality" },
  { label: "Creators", href: "/creators", note: "The people cutting the packs" },
];

/** Phone ke "More" mein sabse upar */
export const moreLinks: NavLink[] = [
  { label: "Your account", href: "/account", note: "Downloads, saved packs, settings" },
  { label: "L4 Premium", href: "/premium", note: "Unlimited downloads, no wait" },
  { label: "Request a pack", href: "/request", note: "Vote or add to the queue" },
  { label: "Audios", href: "/music", note: "Music and voice lines" },
];

/** L4 ke baare mein (footer + phone ka More) */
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

const browsePaths = ["/trending", "/new", "/packs", "/creators", "/source/", "/pack/"];
/** Kaunsa menu item jale: header aur phone ki bottom nav dono yahi use karte hain */
export const inBrowse = (path: string, categories: Pick<Category, "href">[]) => categories.some((c) => path === c.href) || browsePaths.some((p) => path.startsWith(p));
export const inAudios = (path: string) => path === "/music" || path === "/voice-lines";
export const inKit = (path: string) => ["/resources", "/pictures", "/overlays", "/tutorials"].includes(path) || path.startsWith("/sfx");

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

