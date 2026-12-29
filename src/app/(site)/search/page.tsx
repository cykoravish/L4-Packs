import type { Metadata } from "next";
import { Suspense } from "react";
import { SearchView } from "@/components/site/search-view";
import { SearchSkeleton } from "@/components/ui/skeleton";
import { getCatalog } from "@/db/queries/site";
import { rankWeekly } from "@/lib/catalog";
import { popularNames } from "@/lib/search";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = {
  ...pageMeta({
    title: "Search",
    description: "Search titles, characters, scenepacks, clip packs, intros, music, SFX, pictures, overlays and tutorials.",
    path: "/search",
  }),
  // result pages ek hi content ke anginat variations hain
  robots: { index: false },
};

export const revalidate = 21600;

// ?q= URL mein rehta hai, isliye Suspense (useSearchParams). Results browser mein (search index), khaali wala hissa yahin se
export default async function SearchPage() {
  const { characters, sources } = await getCatalog();
  const ranked = rankWeekly(sources.filter((s) => s.packs > 0), (s) => s.title);
  return (
    <Suspense fallback={<SearchSkeleton />}>
      <SearchView discover={{ weekly: ranked.weekly, popular: popularNames(characters, 6), titles: ranked.items.slice(0, 12) }} />
    </Suspense>
  );
}
