import type { Metadata } from "next";
import { Suspense } from "react";
import { getCatalog } from "@/db/queries/site";
import { rankWeekly } from "@/lib/catalog";
import { pageMeta } from "@/lib/seo";
import { popularNames } from "@/lib/search";
import { SearchView } from "@/components/site/search-view";
import { SearchSkeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  ...pageMeta({
    title: "Search",
    description: "Search scenepacks and clip packs by character, title or pack.",
    path: "/search",
  }),
  // result pages ek hi content ke anginat variations hain
  robots: { index: false },
};

export const revalidate = 21600;

// Search page (naya design, 11 Dec): bada search box, phir Characters → Titles → Packs (tabs + count).
// ?q= URL mein rehta hai, isliye Suspense (useSearchParams). Results browser mein (search index), khaali wala hissa yahin se.
export default async function SearchPage() {
  const { characters, sources } = await getCatalog();
  const ranked = rankWeekly(characters, (c) => c.name);
  const discover = {
    weekly: ranked.weekly,
    popular: popularNames(characters, 6),
    characters: ranked.items.slice(0, 6),
    titles: sources
      .filter((s) => s.packs > 0)
      .sort((a, b) => b.week - a.week || b.downloads - a.downloads)
      .slice(0, 12),
  };
  return (
    <Suspense fallback={<SearchSkeleton />}>
      <SearchView discover={discover} />
    </Suspense>
  );
}
