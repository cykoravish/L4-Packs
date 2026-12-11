import type { Metadata } from "next";
import { Suspense } from "react";
import { pageMeta } from "@/lib/seo";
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

// Search page (naya design, 11 Dec): bada search box, phir Characters → Titles → Packs (tabs + count).
// ?q= URL mein rehta hai, isliye Suspense (useSearchParams).
export default function SearchPage() {
  return (
    <Suspense fallback={<SearchSkeleton />}>
      <SearchView />
    </Suspense>
  );
}
