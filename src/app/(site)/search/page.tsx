import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { Suspense } from "react";
import { SearchResults } from "@/components/search/search-results";
import { PosterGridSkeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  ...pageMeta({
    title: "Search",
    description: "Search scenepacks and clip packs by title or character.",
    path: "/search",
  }),
  // result pages are endless variations of the same content
  robots: { index: false },
};

export default function SearchPage() {
  return (
    <div className="pt-28 sm:pt-32">
      <Suspense fallback={<PosterGridSkeleton />}>
        <SearchResults />
      </Suspense>
    </div>
  );
}
