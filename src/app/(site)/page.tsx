import type { Metadata } from "next";
import { CfHero } from "@/components/site/cf-hero";
import { LibrarySwitcher } from "@/components/site/library-switcher";
import { CfHeading, CharacterWall, CreatorKit, FreshDrops, TrendingCharacters } from "@/components/site/cf";
import { getCatalog, getHomeFeatured } from "@/db/queries/site";
import { portraitFirst, rankWeekly, type CharacterEntry } from "@/lib/catalog";
import { popularNames } from "@/lib/search";
import { pageMeta, SITE_DESCRIPTION } from "@/lib/seo";
import { formatCount } from "@/lib/utils";

const homeMeta = pageMeta({
  title: "L4PACKS — Free Scenepacks & Clip Packs for Editors",
  description: SITE_DESCRIPTION,
  path: "/",
});
// absolute: homepage pe template ("%s · L4PACKS") nahi lagta, naam pehle se title mein hai
export const metadata: Metadata = { ...homeMeta, title: { absolute: homeMeta.title as string } };

// ISR: admin change pe "catalog" tag naya karta hai, warna 6 ghante mein ek baar (lib/site-cache.ts)
export const revalidate = 21600;

// Homepage (Concept C "Character First", client ne 8 Dec approve kiya), ab D1 ke data pe (Phase 4).
// Search sabse aage, characters ki wall, trending characters, ek switchable Library, fresh drops, creator kit.
export default async function HomePage() {
  const [catalog, featured] = await Promise.all([getCatalog(), getHomeFeatured()]);
  const all = portraitFirst(catalog.characters);
  const wall = all.slice(0, 28);
  const trending = rankWeekly(catalog.characters, (c) => c.name);
  const trendingList = trending.items.slice(0, 6);

  // Spotlight: admin ki picks (Admin → Homepage). Na hon toh trending ke baad ke characters, har title se ek
  let spotlight: CharacterEntry[];
  if (featured.spotlight.length) {
    const byKey = new Map(catalog.characters.map((c) => [c.key, c]));
    spotlight = featured.spotlight.map((k) => byKey.get(k)).filter((c) => c !== undefined);
  } else {
    const seen = new Set<string>();
    const rest = all.length > 11 ? all.slice(6) : all;
    spotlight = rest.filter((c) => !seen.has(c.sourceSlug) && seen.add(c.sourceSlug)).slice(0, 5);
  }

  const listed = catalog.sources.filter((s) => s.packs > 0);
  const stats = [
    { value: formatCount(catalog.packs.length), label: "Packs" },
    { value: formatCount(listed.length), label: "Titles" },
    { value: formatCount(listed.reduce((n, s) => n + s.downloads, 0)), label: "Downloads" },
  ];

  // Library: har category ke top titles; admin ke chune titles apni category mein sabse pehle
  const pinned = new Map(featured.library.map((slug, i) => [slug, i]));
  const tabs = catalog.categories
    .filter((c) => c.titles > 0)
    .map((category) => ({
      category,
      sources: listed
        .filter((s) => s.category === category.id)
        .sort((a, b) => (pinned.get(a.slug) ?? Infinity) - (pinned.get(b.slug) ?? Infinity) || b.downloads - a.downloads)
        .slice(0, 12),
    }));

  return (
    // pt-14: fixed header ki jagah
    <div className="pt-14">
      <CfHero spotlight={spotlight} chips={popularNames(catalog.characters, 5)} stats={stats} />

      {/* Character wall: hero ke neeche do chalti rows (kam characters hon toh nahi) */}
      {wall.length >= 8 && (
        <div>
          <CharacterWall top={wall.slice(0, Math.ceil(wall.length / 2))} bottom={wall.slice(Math.ceil(wall.length / 2))} />
        </div>
      )}

      <div className="mt-20 space-y-20">
        {trendingList.length > 0 && <TrendingCharacters list={trendingList} weekly={trending.weekly} />}
        {tabs.length > 0 && (
          <section className="shell">
            <CfHeading id="library" title="The library" text="Pick a category. Top titles first." />
            <div className="mt-6">
              <LibrarySwitcher tabs={tabs} />
            </div>
          </section>
        )}
        {catalog.packs.length > 0 && <FreshDrops packs={catalog.packs.slice(0, 8)} />}
        <CreatorKit kits={catalog.kits} />
      </div>
    </div>
  );
}
