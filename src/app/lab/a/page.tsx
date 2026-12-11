import { SuiteHero } from "@/components/lab/a/suite-hero";
import { ProjectBins, RecentImports, RenderQueue, SuiteFooter, SuiteHeader, TrackRow } from "@/components/lab/a/suite";
import { featuredSlides, getCategory, latestPacks, newThisWeek, requests, sourcesByCategory, trending, type CategoryId } from "@/lib/mock-data";
import { waveform } from "@/lib/mock-resources";

// Concept A: "Editing Suite". Site ek editing app jaisi: program monitor, bins, timeline, render queue.
export const metadata = { title: "Concept A · Editing Suite" };

export default function ConceptA() {
  const row = (id: CategoryId, track: string) => {
    const c = getCategory(id);
    const list = sourcesByCategory(id).sort((a, b) => b.downloads - a.downloads);
    return <TrackRow key={id} track={track} title={c.plural} meta={`${c.titles} titles`} href={c.href} sources={list} />;
  };

  return (
    <div className="min-h-dvh bg-[#08090a]">
      <SuiteHeader />
      <SuiteHero slides={featuredSlides()} clips={latestPacks} wave={waveform("suite-hero", 64)} />
      <div className="mt-12 space-y-12 sm:mt-14 sm:space-y-14">
        <TrackRow track="V1" title="Trending this week" meta="Top 10" href="/trending" sources={trending.slice(0, 10)} ranked />
        <ProjectBins />
        <TrackRow track="V2" title="New this week" href="/new" sources={newThisWeek} />
        <RecentImports packs={latestPacks.slice(0, 8)} />
        {row("anime", "V3")}
        {row("movie", "V4")}
        <RenderQueue requests={requests.slice(0, 6)} />
        {row("series", "V5")}
        {row("game", "V6")}
      </div>
      <SuiteFooter />
    </div>
  );
}
