import { CineHero } from "@/components/lab/b/cine-hero";
import { CineIndex, type IndexEntry } from "@/components/lab/b/cine-index";
import { CharactersInFocus, CineFooter, CineHeader, CineHeading, CineRequest, CineRow, CineStats, EditorsPick, TopTen } from "@/components/lab/b/cine";
import { categories, featuredSlides, getCategory, getSource, latestPacks, newThisWeek, requests, sourcesByCategory, trending, type CategoryId } from "@/lib/mock-data";
import { resources } from "@/lib/mock-resources";
import { formatCount } from "@/lib/utils";

// Concept B: "Cinematic". Weekly magazine jaisa: cover story, editor's pick, index, chart.
export const metadata = { title: "Concept B · Cinematic" };

const notes: Record<CategoryId, string> = {
  anime: "Domain expansions, transformations, final fights",
  movie: "4K and REMUX, blockbusters to cult classics",
  series: "Season by season, every big episode",
  game: "Cutscenes and gameplay, captured clean",
  manga: "Panels and colour pages for motion edits",
  sports: "Goals, dunks and celebrations",
  streamer: "Reactions and the clips everyone quotes",
  kpop: "Stages, fancams and music videos",
  actor: "Roles that made the edits",
  celebrity: "Red carpets and interviews",
};

export default function ConceptB() {
  const top = (id: CategoryId) => sourcesByCategory(id).sort((a, b) => b.downloads - a.downloads);
  const entries: IndexEntry[] = [
    ...categories.map((c) => ({
      id: c.id,
      label: c.plural,
      href: c.href,
      count: `${c.titles} titles`,
      poster: top(c.id)[0]?.poster ?? "",
      note: notes[c.id],
    })),
    ...resources.map((r) => ({
      id: r.id,
      label: r.label,
      href: r.href,
      count: `${formatCount(r.count)} files`,
      poster: getSource(r.id === "music" ? "the-batman" : r.id === "sfx" ? "god-of-war" : "jujutsu-kaisen").poster,
      note: r.description.split(":")[0].split(",").slice(0, 2).join(","),
    })),
  ];

  return (
    <div className="min-h-dvh bg-[#08090a]">
      <CineHeader />
      <CineHero slides={featuredSlides()} issue="No. 49 · Week of 6 Dec 2026" />
      <div className="space-y-20 sm:space-y-24">
        <CineStats />
        <EditorsPick pick={getSource("solo-leveling")} also={newThisWeek.filter((s) => s.slug !== "solo-leveling")} />
        <CineRow kicker="Just in" title="New this week" text="Titles added or updated in the last seven days." href="/new" sources={newThisWeek} />
        <section id="index" className="scroll-mt-10">
          <CineHeading kicker="The index" title="Everything, by section" text="Ten libraries of clips, plus the audio your edit needs." />
          <div className="shell mt-8">
            <CineIndex entries={entries} />
          </div>
        </section>
        <TopTen sources={trending} />
        <CharactersInFocus packs={latestPacks} />
        <CineRow kicker="Section 01" title={getCategory("anime").plural} text={getCategory("anime").description} href="/anime" sources={top("anime")} />
        <CineRow kicker="Section 02" title={getCategory("movie").plural} text={getCategory("movie").description} href="/movies" sources={top("movie")} />
        <CineRequest wanted={requests.filter((r) => r.status === "open").slice(0, 3)} />
        <CineRow kicker="Section 03" title={getCategory("series").plural} text={getCategory("series").description} href="/series" sources={top("series")} />
        <CineRow kicker="Section 04" title={getCategory("game").plural} text={getCategory("game").description} href="/games" sources={top("game")} />
      </div>
      <CineFooter />
    </div>
  );
}
