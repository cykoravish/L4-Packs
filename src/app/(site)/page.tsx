import type { Metadata } from "next";
import { CfHero } from "@/components/site/cf-hero";
import { characterEntries } from "@/components/site/characters";
import { LibrarySwitcher } from "@/components/site/library-switcher";
import { CfHeading, CharacterWall, CreatorKit, FreshDrops, TrendingCharacters } from "@/components/site/cf";
import { categories, getSource, latestPacks, siteStats, sourcesByCategory, trendingSearches } from "@/lib/mock-data";
import { pageMeta, SITE_DESCRIPTION } from "@/lib/seo";
import { formatCount } from "@/lib/utils";

const homeMeta = pageMeta({
  title: "L4PACKS — Free Scenepacks & Clip Packs for Editors",
  description: SITE_DESCRIPTION,
  path: "/",
});
// absolute: homepage pe template ("%s · L4PACKS") nahi lagta, naam pehle se title mein hai
export const metadata: Metadata = { ...homeMeta, title: { absolute: homeMeta.title as string } };

// Naya homepage (Concept C "Character First", client ne 8 Dec approve kiya).
// Search sabse aage, characters ki wall, trending characters, ek switchable Library, fresh drops, creator kit.
export default function HomePage() {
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
    // pt-14: fixed header ki jagah
    <div className="pt-14">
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
    </div>
  );
}
