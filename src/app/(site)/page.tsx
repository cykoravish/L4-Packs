import { Hero } from "@/components/home/hero";
import { Browse } from "@/components/home/browse";
import { TrendingTop10 } from "@/components/home/trending-top10";
import { SourceRow } from "@/components/home/source-row";
import { LatestPacks } from "@/components/home/latest-packs";
import { RequestCta } from "@/components/home/request-cta";
import { ToolsTeaser } from "@/components/home/tools-teaser";
import { categories, featuredSlides, newThisWeek, sourcesByCategory } from "@/lib/mock-data";

export default function HomePage() {
  const row = (c: (typeof categories)[number]) => (
    <SourceRow
      key={c.id}
      id={c.id}
      title={c.plural}
      meta={`${c.titles} titles`}
      href={c.href}
      sources={sourcesByCategory(c.id)}
      showCategory={false}
    />
  );

  return (
    <>
      <Hero slides={featuredSlides()} />

      <div className="mt-10 space-y-12 sm:mt-12 sm:space-y-14">
        <Browse />
        <TrendingTop10 />
        <SourceRow id="new" title="New this week" href="/new" sources={newThisWeek} />
        <LatestPacks />
        {categories.slice(0, 2).map(row)}
        <RequestCta />
        {categories.slice(2).map(row)}
        <ToolsTeaser />
      </div>
    </>
  );
}
