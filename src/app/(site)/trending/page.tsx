import type { Metadata } from "next";
import { ArrowUp, Flame, TrendingUp } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { PageHeader } from "@/components/site/page-header";
import { Avatar } from "@/components/site/pack-bits";
import { TrendingBoard, type Chart, type TrendingCharts } from "@/components/site/trending-board";
import { getCatalog } from "@/db/queries/site";
import { rankWeekly, type Catalog, type CategoryId, type Source } from "@/lib/catalog";
import { pageMeta } from "@/lib/seo";
import { formatCount } from "@/lib/utils";

export const metadata: Metadata = pageMeta({
  title: "Trending scenepacks",
  description: "This week's chart: the most downloaded characters, titles and packs on L4PACKS.",
  path: "/trending",
});

// /trending (naya design, 12 Dec): "is hafte ka chart". Header ke saath "Biggest movers" panel,
// neeche TrendingBoard (category chips → top characters, title chart, top packs).
export const revalidate = 21600;

/** Ek filter ka chart. Title ka move = pichle hafte ki rank − is hafte ki (isi list ke andar) */
function chartFor(catalog: Catalog, category: CategoryId | null): Chart {
  const fits = (s: { category: CategoryId }) => !category || s.category === category;
  const slugs = new Set(catalog.sources.filter((s) => s.packs > 0 && fits(s)).map((s) => s.slug));
  const listed = catalog.sources.filter((s) => slugs.has(s.slug));
  const prevRank = new Map([...listed].sort((a, b) => b.prevWeek - a.prevWeek || b.downloads - a.downloads).map((s, i) => [s.slug, i]));
  const ranked = rankWeekly(listed, (s) => s.title);
  const titles = ranked.items.slice(0, 20).map((s: Source, i) => ({ ...s, move: s.week > 0 && s.prevWeek > 0 ? prevRank.get(s.slug)! - i : 0 }));
  // Teeno lists ek hi packs se bani hain, isliye weekly / all time teeno ka same
  return {
    weekly: ranked.weekly,
    characters: rankWeekly(catalog.characters.filter((c) => slugs.has(c.sourceSlug)), (c) => c.name).items.slice(0, 12),
    titles,
    packs: rankWeekly(catalog.packs.filter((p) => slugs.has(p.sourceSlug)), (p) => p.character).items.slice(0, 8),
  };
}

export default async function TrendingPage() {
  const catalog = await getCatalog();
  const all = catalog.characters;
  // Top 40 mein se jo sabse zyada upar chadhe
  const movers = all
    .slice(0, 40)
    .filter((c) => c.move > 0)
    .sort((a, b) => b.move - a.move)
    .slice(0, 4);
  const charts: TrendingCharts = { all: chartFor(catalog, null) };
  for (const c of catalog.categories) if (c.titles > 0) charts[c.id] = chartFor(catalog, c.id);
  const weekDownloads = catalog.packs.reduce((n, p) => n + p.week, 0);
  const top = charts.all?.titles[0];

  return (
    // pt-14: fixed header ki jagah
    <div className="pt-14">
      <PageHeader
        crumb="Trending"
        icon={<TrendingUp />}
        title={
          <>
            This week&apos;s <span className="text-accent-300">chart</span>
          </>
        }
        text="What editors downloaded the most this week, across anime, movies, series, games and more. Updated every day."
        stats={[
          { value: formatCount(weekDownloads), label: weekDownloads === 1 ? "download in the last 7 days" : "downloads in the last 7 days" },
          ...(charts.all!.weekly ? [{ value: all.filter((c) => c.week > 0).length, label: "characters ranked" }] : []),
          ...(top ? [{ value: top.title, label: charts.all!.weekly ? "is the #1 title" : "is the #1 title of all time" }] : []),
        ]}
        aside={
          movers.length > 0 && (
          <aside aria-label="Biggest movers" className="rounded-2xl border border-white/[0.07] bg-[#0c0d0e]/80 p-1.5 shadow-[0_30px_60px_-30px_rgb(0_0_0/0.9)] backdrop-blur-xl">
            <p className="flex items-center justify-between px-2.5 pt-2 pb-2.5 font-mono text-[10.5px] tracking-[0.14em] text-white/45 uppercase">
              Biggest movers <Flame className="size-3.5 text-accent-300" />
            </p>
            <ol>
              {movers.map((c) => {
                const own = c.portrait;
                return (
                  <li key={c.key}>
                    <Link href={c.href} className="group flex items-center gap-3 rounded-xl p-1.5 pr-2.5 transition-colors hover:bg-white/[0.045]">
                      <Avatar name={c.name} image={own ? c.image : null} className="size-9" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-semibold text-white/90 group-hover:text-white">{c.name}</span>
                        <span className="block truncate text-[11.5px] text-white/45">{c.sourceTitle}</span>
                      </span>
                      <span className="inline-flex items-center gap-0.5 rounded-md bg-accent-400/12 px-1.5 py-0.5 font-mono text-[11px] text-accent-300">
                        <ArrowUp className="size-3" />
                        {c.move}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </aside>
          )
        }
      />

      <div className="mt-10">
        <TrendingBoard charts={charts} />
      </div>
    </div>
  );
}
