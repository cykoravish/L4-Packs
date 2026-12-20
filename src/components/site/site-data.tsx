"use client";

import { createContext, use } from "react";
import type { Category, CategoryId, SiteNav } from "@/lib/catalog";
import { defaultDownloadSettings } from "@/lib/download-rules";
import { defaultSiteSettings, discordLink } from "@/lib/site-settings";

/**
 * Header, footer, mobile menu, poster cards: categories (admin naam badal sakta hai) + kit ki ginti. Site layout
 * server pe ek baar laata hai (getSiteNav), yahan se har client component padhta hai. Poora catalog nahi: woh
 * har page ke HTML mein chala jaata.
 */
const SiteData = createContext<SiteNav>({ categories: [], kits: [], downloads: defaultDownloadSettings, site: defaultSiteSettings, today: "" });

export function SiteDataProvider({ value, children }: { value: SiteNav; children: React.ReactNode }) {
  return <SiteData value={value}>{children}</SiteData>;
}

export const useSiteData = () => use(SiteData);

/** Social links + Discord button (admin → Settings) */
export function useSocial() {
  const { social } = use(SiteData).site;
  return { ...social, discordLink: discordLink(social) };
}

export function useCategory(id: CategoryId): Category {
  const c = use(SiteData).categories.find((k) => k.id === id);
  // Category kabhi delete nahi hoti (ids fixed), par context khaali ho (galti) toh bhi page na tute
  return c ?? { id, slug: id, label: id, plural: id, href: `/${id}`, description: "", titles: 0, packs: 0, groupLabel: "Characters" };
}
