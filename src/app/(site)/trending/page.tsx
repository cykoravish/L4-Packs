import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { TitleGrid } from "@/components/browse/title-grid";
import { TrendingTop10 } from "@/components/home/trending-top10";
import { sources } from "@/lib/mock-data";

export const metadata: Metadata = pageMeta({
  title: "Trending scenepacks",
  description: "The most downloaded scenepacks and clip packs on L4PACKS this week.",
  path: "/trending",
});

export default function TrendingPage() {
  const byDownloads = [...sources].sort((a, b) => b.downloads - a.downloads);

  return (
    <div className="pt-28 sm:pt-32">
      <TitleGrid
        title="Trending"
        description="The most downloaded titles this week, across anime, movies, series and games."
        sources={byDownloads}
        searchPlaceholder="Search trending titles…"
        showCategory
      >
        <div className="mt-10">
          <TrendingTop10 viewAll={false} />
        </div>
      </TitleGrid>
    </div>
  );
}
