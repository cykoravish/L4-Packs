import { Hero } from "@/components/home/hero";
import { Browse } from "@/components/home/browse";
import { TrendingTop10 } from "@/components/home/trending-top10";
import { SourceRow } from "@/components/home/source-row";
import { LatestPacks } from "@/components/home/latest-packs";
import { RequestCta } from "@/components/home/request-cta";
import { ResourcesStrip } from "@/components/home/resources-strip";
import { ToolsTeaser } from "@/components/home/tools-teaser";
import { featuredSlides, getCategory, newThisWeek, sources, sourcesByCategory, type CategoryId } from "@/lib/mock-data";

export default function HomePage() {
  const row = (id: CategoryId) => {
    const c = getCategory(id);
    return (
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
  };

  // Actors aur celebrities ki ek mili-juli row (sabse zyada downloads pehle)
  const people = sources
    .filter((s) => s.category === "actor" || s.category === "celebrity")
    .sort((a, b) => b.downloads - a.downloads);

  return (
    <>
      <Hero slides={featuredSlides()} />

      <div className="mt-10 space-y-12 sm:mt-12 sm:space-y-14">
        <Browse />
        <TrendingTop10 />
        <SourceRow id="new" title="New this week" href="/new" sources={newThisWeek} />
        <LatestPacks />
        {row("anime")}
        {row("movie")}
        <RequestCta />
        {row("series")}
        {row("game")}
        <ResourcesStrip />
        {row("manga")}
        {row("sports")}
        {row("streamer")}
        {row("kpop")}
        <SourceRow id="people" title="Actors & celebrities" href="/actors" sources={people} />
        <ToolsTeaser />
      </div>
    </>
  );
}
