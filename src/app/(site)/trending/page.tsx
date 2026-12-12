import type { Metadata } from "next";
import { ArrowUp, Flame, TrendingUp } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { characterEntries } from "@/components/site/characters";
import { PageHeader } from "@/components/site/page-header";
import { Avatar } from "@/components/site/pack-bits";
import { TrendingBoard } from "@/components/site/trending-board";
import { getSource, packs, sources } from "@/lib/mock-data";
import { pageMeta } from "@/lib/seo";
import { formatCount } from "@/lib/utils";

export const metadata: Metadata = pageMeta({
  title: "Trending scenepacks",
  description: "This week's chart: the most downloaded characters, titles and packs on L4PACKS.",
  path: "/trending",
});

// /trending (naya design, 12 Dec): "is hafte ka chart". Header ke saath "Biggest movers" panel,
// neeche TrendingBoard (category chips → top characters, title chart, top packs).
export default function TrendingPage() {
  const all = characterEntries();
  // Top 40 mein se jo sabse zyada upar chadhe
  const movers = all
    .slice(0, 40)
    .filter((c) => c.move > 0)
    .sort((a, b) => b.move - a.move)
    .slice(0, 4);
  const weekDownloads = packs.reduce((n, p) => n + p.downloads, 0);
  const top = [...sources].sort((a, b) => b.downloads - a.downloads)[0];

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
          { value: formatCount(weekDownloads), label: "downloads this week" },
          { value: all.length, label: "characters ranked" },
          { value: top.title, label: "is #1" },
        ]}
        aside={
          <aside aria-label="Biggest movers" className="rounded-2xl border border-white/[0.07] bg-[#0c0d0e]/80 p-1.5 shadow-[0_30px_60px_-30px_rgb(0_0_0/0.9)] backdrop-blur-xl">
            <p className="flex items-center justify-between px-2.5 pt-2 pb-2.5 font-mono text-[10.5px] tracking-[0.14em] text-white/45 uppercase">
              Biggest movers <Flame className="size-3.5 text-accent-300" />
            </p>
            <ol>
              {movers.map((c) => {
                const own = c.image !== getSource(c.sourceSlug).poster;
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
        }
      />

      <div className="mt-10">
        <TrendingBoard />
      </div>
    </div>
  );
}
