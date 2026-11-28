import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { FloatingRequest } from "@/components/layout/floating-request";
import { SearchPalette } from "@/components/search/search-palette";
import { Hero } from "@/components/home/hero";
import { Browse } from "@/components/home/browse";
import { TrendingTop10 } from "@/components/home/trending-top10";
import { SourceRow } from "@/components/home/source-row";
import { LatestPacks } from "@/components/home/latest-packs";
import { RequestCta } from "@/components/home/request-cta";
import { ToolsTeaser } from "@/components/home/tools-teaser";
import { categories, newThisWeek, sourcesByCategory } from "@/lib/mock-data";

export default function HomePage() {
  return (
    <>
      <Navbar />
      <main>
        <Hero />

        <div className="mt-10 space-y-12 sm:mt-12 sm:space-y-14">
          <Browse />
          <TrendingTop10 />
          <SourceRow id="new" title="New this week" href="/new" sources={newThisWeek} />
          <LatestPacks />
          {categories.slice(0, 2).map((c) => (
            <SourceRow
              key={c.id}
              id={c.id}
              title={c.plural}
              meta={`${c.titles} titles`}
              href={c.href}
              sources={sourcesByCategory(c.id)}
              showCategory={false}
            />
          ))}
          <RequestCta />
          {categories.slice(2).map((c) => (
            <SourceRow
              key={c.id}
              id={c.id}
              title={c.plural}
              meta={`${c.titles} titles`}
              href={c.href}
              sources={sourcesByCategory(c.id)}
              showCategory={false}
            />
          ))}
          <ToolsTeaser />
        </div>
      </main>
      <Footer />
      <FloatingRequest />
      <SearchPalette />
    </>
  );
}
