import type { Metadata } from "next";
import { AudioCards, type AudioPick } from "@/components/site/audio-card";
import { CfHeading } from "@/components/site/cf";
import { BrowseResources, CategoryRows, HomeHero, LibraryCarousel, SfxFolders, TitleRow } from "@/components/site/home";
import { TutorialRow } from "@/components/site/tutorial-grid";
import { getCatalog, getHomeTitles, getKit, getSiteNav } from "@/db/queries/site";
import { categoryArt, newestTitles, rankWeekly } from "@/lib/catalog";
import { byUse, sfxFolders, type KitTutorial } from "@/lib/kit-pages";
import { popularNames } from "@/lib/search";
import { pageMeta, SITE_DESCRIPTION } from "@/lib/seo";
import { countOf, formatAgo } from "@/lib/utils";

const homeMeta = pageMeta({
  title: "L4PACKS — Free Scenepacks & Clip Packs for Editors",
  description: SITE_DESCRIPTION,
  path: "/",
});
// absolute: homepage pe template ("%s · L4PACKS") nahi lagta, naam pehle se title mein hai
export const metadata: Metadata = { ...homeMeta, title: { absolute: homeMeta.title as string } };

// ISR: admin change pe "catalog" tag naya karta hai, warna 6 ghante mein ek baar (lib/site-cache.ts)
export const revalidate = 21600;

/** Beginner, Intermediate, Advanced sab aayein: baari-baari har level se, phir aasaan pehle */
function tutorialMix(all: KitTutorial[], limit: number) {
  const levels = (["Beginner", "Intermediate", "Advanced"] as const).map((l) => all.filter((t) => t.level === l));
  const picks = levels.map(() => 0);
  let left = Math.min(limit, all.length);
  while (left > 0) {
    levels.forEach((list, i) => {
      if (left > 0 && picks[i] < list.length) {
        picks[i]++;
        left--;
      }
    });
  }
  return levels.flatMap((list, i) => list.slice(0, picks[i]));
}

// Order client ka (27 Dec §01 + §24): hero, Library, trending titles, audios, naye titles, tutorials, SFX, categories, resources.
export default async function HomePage() {
  const [catalog, pinnedSlugs, kit, nav] = await Promise.all([getCatalog(), getHomeTitles(), getKit(), getSiteNav()]);
  const listed = catalog.sources.filter((s) => s.packs > 0);
  const trending = rankWeekly(listed, (s) => s.title);
  const newest = newestTitles(catalog, 14);

  // Kam voice lines hon toh music hi zyada
  const voice = byUse(kit.voice).slice(0, 4);
  const audios: AudioPick[] = [
    ...byUse(kit.music).slice(0, 8 - voice.length).map((item) => ({ item, kit: "music" as const })),
    ...voice.map((item) => ({ item, kit: "voice-line" as const })),
  ];
  const tutorials = tutorialMix(kit.tutorials, 9);
  const folders = sfxFolders(kit);
  const filled = folders.filter((f) => f.count > 0);

  // Category ki row: admin ke chune titles pehle, phir downloads
  const pinned = new Map(pinnedSlugs.map((slug, i) => [slug, i]));
  const rows = catalog.categories
    .filter((c) => c.titles > 0)
    .map((category) => ({
      category,
      sources: listed
        .filter((s) => s.category === category.id)
        .sort((a, b) => (pinned.get(a.slug) ?? Infinity) - (pinned.get(b.slug) ?? Infinity) || b.downloads - a.downloads)
        .slice(0, 16),
    }));

  return (
    // pt-14: fixed header ki jagah
    <div className="pt-14">
      <HomeHero chips={popularNames(catalog.characters, 5)} />
      <div className="space-y-16 sm:space-y-20">
        <LibraryCarousel
          categories={nav.site.hideEmpty ? catalog.categories.filter((c) => c.packs > 0) : catalog.categories}
          art={categoryArt(catalog)}
          kits={catalog.kits}
        />
        {trending.items.length > 0 && (
          <TitleRow
            id="trending"
            ranked
            title={trending.items.length >= 10 ? "Top 10 titles" : "Trending titles"}
            text={trending.weekly ? "Most downloaded in the last 7 days." : "Most downloaded so far."}
            href="/trending"
            linkLabel="Full chart"
            items={trending.items.slice(0, 10).map((source) => ({
              source,
              meta: trending.weekly ? `${countOf(source.week, "download")} this week` : countOf(source.downloads, "download"),
            }))}
          />
        )}
        {audios.length > 0 && (
          <section className="shell">
            <CfHeading title="Audios" text="Press play here, it keeps playing while you browse." href="/music" linkLabel="All music" />
            <div className="mt-6">
              <AudioCards picks={audios} limitPhone />
            </div>
          </section>
        )}
        {newest.titles.length > 0 && (
          <TitleRow
            id="new"
            title={newest.fresh ? "New this week" : "Newest titles"}
            text="Titles that just joined the library."
            href="/new"
            linkLabel="All fresh packs"
            items={newest.titles.map(({ source, hours }) => ({ source, meta: `Added ${formatAgo(hours * 36e5)}` }))}
          />
        )}
        {tutorials.length > 0 && <TutorialRow tutorials={tutorials} />}
        {filled.length > 0 && <SfxFolders folders={filled.length < 6 ? folders.slice(0, 10) : filled} />}
        <CategoryRows rows={rows} />
        <BrowseResources kits={catalog.kits} />
      </div>
    </div>
  );
}
