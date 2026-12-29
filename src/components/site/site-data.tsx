"use client";

import { createContext, use, useEffect } from "react";
import { setDiscordJoinOffered } from "@/lib/auth-client";
import type { Category, CategoryId, SiteNav } from "@/lib/catalog";
import { defaultDownloadSettings } from "@/lib/download-rules";
import { defaultPremium, planOf } from "@/lib/premium-rules";
import { defaultSiteSettings, discordLink } from "@/lib/site-settings";

/**
 * Header, footer, mobile menu, poster cards: categories (admin naam badal sakta hai) + kit ki ginti. Site layout
 * server pe ek baar laata hai (getSiteNav), yahan se har client component padhta hai. Poora catalog nahi: woh
 * har page ke HTML mein chala jaata.
 */
const SiteData = createContext<SiteNav>({ categories: [], kits: [], downloads: defaultDownloadSettings, site: defaultSiteSettings, today: "", discordJoin: false, premium: planOf(defaultPremium) });

export function SiteDataProvider({ value, children }: { value: SiteNav; children: React.ReactNode }) {
  // Login button (auth-client) context ke bahar chalta hai: use yahin se pata chalta hai ki server join maangna hai
  useEffect(() => setDiscordJoinOffered(value.discordJoin), [value.discordJoin]);
  return <SiteData value={value}>{children}</SiteData>;
}

export const useSiteData = () => use(SiteData);

/** Social links + Discord button (admin → Settings) */
export function useSocial() {
  const { social } = use(SiteData).site;
  return { ...social, discordLink: discordLink(social) };
}

/** Menu, footer aur tabs ke liye: owner chahe toh khaali categories nahi. `keep` = jo page khula hai */
export const shownCategories = (nav: Pick<SiteNav, "categories" | "site">, keep?: CategoryId) =>
  nav.site.hideEmpty ? nav.categories.filter((c) => c.packs > 0 || c.id === keep) : nav.categories;

export function useCategory(id: CategoryId): Category {
  const c = use(SiteData).categories.find((k) => k.id === id);
  // Category kabhi delete nahi hoti (ids fixed), par context khaali ho (galti) toh bhi page na tute
  return c ?? { id, slug: id, label: id, plural: id, href: `/${id}`, description: "", titles: 0, packs: 0, groupLabel: "Characters" };
}
