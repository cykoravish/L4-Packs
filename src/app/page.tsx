import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { FloatingRequest } from "@/components/layout/floating-request";
import { SearchPalette } from "@/components/search/search-palette";
import { Hero } from "@/components/home/hero";
import { SearchDock } from "@/components/home/search-dock";
import { FeatureStrip } from "@/components/home/feature-strip";
import { CategoryTiles } from "@/components/home/category-tiles";
import { TrendingTop10 } from "@/components/home/trending-top10";
import { MarqueeBand } from "@/components/home/marquee-band";
import { SourceRow } from "@/components/home/source-row";
import { LatestPacks } from "@/components/home/latest-packs";
import { RequestCta } from "@/components/home/request-cta";
import { ToolsTeaser } from "@/components/home/tools-teaser";
import { newThisWeek, sourcesByCategory } from "@/lib/mock-data";

export default function HomePage() {
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <SearchDock />
        <FeatureStrip />

        <div className="mt-16 space-y-16 sm:mt-20 sm:space-y-20">
          <CategoryTiles />
          <TrendingTop10 />
          <MarqueeBand />
          <SourceRow
            eyebrow="Just dropped"
            title="New this week"
            href="/new"
            sources={newThisWeek}
          />
          <LatestPacks />
          <SourceRow
            eyebrow="Anime"
            title="Anime scenepacks"
            href="/anime"
            sources={sourcesByCategory("anime").slice(0, 12)}
            showCategory={false}
          />
          <SourceRow
            eyebrow="Movies"
            title="Movie scenepacks"
            href="/movies"
            sources={sourcesByCategory("movie")}
            showCategory={false}
          />
          <RequestCta />
          <SourceRow
            eyebrow="TV series"
            title="Series scenepacks"
            href="/series"
            sources={sourcesByCategory("series")}
            showCategory={false}
          />
          <SourceRow
            eyebrow="Games"
            title="Game cinematics"
            href="/games"
            sources={sourcesByCategory("game")}
            showCategory={false}
          />
          <ToolsTeaser />
        </div>
      </main>
      <Footer />
      <FloatingRequest />
      <SearchPalette />
    </>
  );
}
