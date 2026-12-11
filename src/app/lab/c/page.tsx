import { CfHero } from "@/components/lab/c/cf-hero";
import { characterEntries } from "@/components/lab/c/characters";
import { LibrarySwitcher } from "@/components/lab/c/library-switcher";
import { CfFooter, CfHeader, CfHeading, CharacterWall, CreatorKit, FreshDrops, TrendingCharacters } from "@/components/lab/c/cf";
import { categories, getSource, latestPacks, siteStats, sourcesByCategory, trendingSearches } from "@/lib/mock-data";
import { formatCount } from "@/lib/utils";

// Concept C: "Character First". Search sabse aage, characters ki wall, aur ek hi switchable Library.
export const metadata = { title: "Concept C · Character First" };

export default function ConceptC() {
  const all = characterEntries();
  const withPortrait = all.filter((c) => c.image !== getSource(c.sourceSlug).poster);
  const others = all.filter((c) => c.image === getSource(c.sourceSlug).poster);
  const wall = [...withPortrait, ...others].slice(0, 28);
  const trendingList = withPortrait.slice(0, 6);
  // Spotlight: trending ke baad ke characters, har title se sirf ek (repeat na lage)
  const seen = new Set<string>();
  const spotlight = withPortrait.slice(6).filter((c) => !seen.has(c.sourceSlug) && seen.add(c.sourceSlug)).slice(0, 5);
  const stats = [
    { value: formatCount(siteStats.packs), label: "Packs" },
    { value: formatCount(siteStats.titles), label: "Titles" },
    { value: siteStats.downloads, label: "Downloads" },
  ];
  const tabs = categories.map((category) => ({
    category,
    sources: sourcesByCategory(category.id).sort((a, b) => b.downloads - a.downloads).slice(0, 12),
  }));

  return (
    <div className="min-h-dvh">
      <CfHeader />

      <CfHero spotlight={spotlight} chips={trendingSearches.slice(0, 5)} stats={stats} />

      {/* Character wall: hero ke neeche do chalti rows */}
      <div className="-mt-4">
        <CharacterWall top={wall.slice(0, 14)} bottom={wall.slice(14, 28)} />
      </div>

      <div className="mt-20 space-y-20">
        <TrendingCharacters list={trendingList} />
        <section className="shell">
          <CfHeading id="library" title="The library" text="Pick a category. Top titles first." />
          <div className="mt-6">
            <LibrarySwitcher tabs={tabs} />
          </div>
        </section>
        <FreshDrops packs={latestPacks.slice(0, 8)} />
        <CreatorKit />
      </div>
      <CfFooter />
    </div>
  );
}
