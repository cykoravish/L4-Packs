"use client";

import Image from "next/image";
import { IntentLink as Link } from "@/components/ui/intent-link";
import type { CategoryId, CharacterEntry, Pack, Source } from "@/lib/catalog";
import { cn, countOf, formatCount } from "@/lib/utils";
import { CfHeading, CharacterCard, Move, PackTicket } from "./cf";
import { KitChip } from "./kit";
import { useCategory, useSiteData } from "./site-data";
import { oneOf, useUrlState } from "./use-url-state";

type Filter = "all" | CategoryId;
const defaults = { category: "all" };

/** Ek filter (sab ya ek category) ka chart, server pe bana (app/(site)/trending/page.tsx) */
export type ChartTitle = Source & { move: number };
/** weekly: numbers aur rank pichle 7 din ke. Warna is hafte koi download nahi, sab kuch "all time" */
export type Chart = { weekly: boolean; characters: CharacterEntry[]; titles: ChartTitle[]; packs: Pack[] };
export type TrendingCharts = Partial<Record<Filter, Chart>>;

/**
 * /trending ka "is hafte ka chart": upar category chips (sab sections pe lagte hain), phir top characters,
 * titles ka chart (rank, upar/neeche, downloads ki bar) aur sabse zyada download hue packs.
 */
export function TrendingBoard({ charts }: { charts: TrendingCharts }) {
  const { categories } = useSiteData();
  const { values, set } = useUrlState(defaults);
  const filter: Filter = oneOf(values.category, Object.keys(charts) as Filter[], "all");
  const setFilter = (category: Filter) => set({ category });
  const chart = charts[filter] ?? { weekly: true, characters: [], titles: [], packs: [] };
  const topCharacters = chart.characters;
  const titles = chart.titles;
  const topPacks = chart.packs;
  const { weekly } = chart;
  const span = weekly ? "in the last 7 days" : "of all time";

  // "Top Anime characters", K-Pop / actors pe "Top K-Pop moments" (category ka groupLabel)
  const cat = filter === "all" ? null : categories.find((c) => c.id === filter);
  const label = cat ? `${cat.label} ` : "";
  const group = (cat?.groupLabel ?? "Characters").toLowerCase();
  // Sirf wahi categories jinke titles hain
  const shown = categories.filter((c) => c.titles > 0);

  return (
    <div>
      {/* -------- Category chips: sticky, teeno sections ko filter karte hain -------- */}
      <div className="shell z-30 md:sticky md:top-[62px]">
        <div className="-mx-1.5 rounded-2xl border border-white/[0.07] bg-[#0c0d0e]/[0.97] p-1.5 shadow-[0_18px_40px_-26px_rgb(0_0_0/0.9)] backdrop-blur-xl">
          <div role="group" aria-label="Category" className="cfs-chips no-scrollbar flex gap-1 overflow-x-auto">
            <KitChip on={filter === "all"} onClick={() => setFilter("all")} label="Everything" />
            {shown.map((c) => (
              <KitChip key={c.id} on={filter === c.id} onClick={() => setFilter(c.id)} label={c.plural} />
            ))}
          </div>
        </div>
      </div>

      {/* key: filter badalne pe sections phir se fade-in (cfs-swap) */}
      <div key={filter} className="cfs-swap mt-12 space-y-16">
        {/* Chart khali (launch ke shuru me): ek saaf message, khali jagah nahi */}
        {topCharacters.length + titles.length + topPacks.length === 0 && (
          <section className="shell">
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center">
              <p className="font-display text-[18px] font-bold text-white">The chart fills up soon</p>
              <p className="mt-1.5 text-[13.5px] text-white/50">It ranks what editors download, so it needs a few packs first.</p>
            </div>
          </section>
        )}
        {topCharacters.length > 0 && (
          <section className="shell">
            <CfHeading title={`Top ${label}${group}`} text={weekly ? "Ranked by downloads in the last 7 days. Arrows show the move since the week before." : "No downloads this week yet, so this is the all-time ranking."} />
            <ol className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
              {topCharacters.map((c, i) => (
                <li key={c.key} className="max-sm:nth-[n+7]:hidden">
                  <CharacterCard c={c} rank={i + 1} weekly={weekly} />
                </li>
              ))}
            </ol>
          </section>
        )}

        {titles.length > 0 && (
          <section className="shell">
            <CfHeading title={`The ${label}title chart`} text={`${countOf(titles.length, "title")}, ranked by downloads ${span}.`} />
            <TitleChart titles={titles} weekly={weekly} />
          </section>
        )}

        {topPacks.length > 0 && (
          <section className="shell">
            <CfHeading title="Most downloaded packs" text={`The single packs editors grabbed the most ${span}.`} href="/packs" linkLabel="All packs" />
            <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {topPacks.map((p) => (
                <li key={p.id}>
                  <PackTicket p={p} meta={weekly ? `${formatCount(p.week)} this week` : `${formatCount(p.downloads)} dl`} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

/** Ranked list: xl pe do columns (1–10 left, 11–20 right), har row mein #1 ke mukable downloads ki bar */
function TitleChart({ titles, weekly }: { titles: ChartTitle[]; weekly: boolean }) {
  const value = (s: Source) => (weekly ? s.week : s.downloads);
  const max = Math.max(1, value(titles[0]));
  const rows = Math.ceil(titles.length / 2);
  return (
    <ol
      style={{ ["--rows" as string]: rows }}
      className="mt-6 grid grid-cols-1 gap-x-6 gap-y-1 rounded-2xl border border-white/[0.07] bg-white/[0.015] p-1.5 xl:grid-flow-col xl:grid-cols-2 xl:grid-rows-[repeat(var(--rows),auto)]"
    >
      {titles.map((s, i) => (
        <ChartRow key={s.slug} s={s} i={i} value={value(s)} max={max} />
      ))}
    </ol>
  );
}

function ChartRow({ s, i, value, max }: { s: ChartTitle; i: number; value: number; max: number }) {
  const category = useCategory(s.category);
  const move = s.move;
        return (
          <li key={s.slug}>
            <Link href={`/source/${s.slug}`} className="group flex items-center gap-3 rounded-xl p-1.5 pr-3 transition-colors hover:bg-white/[0.045] sm:gap-4">
              <span className={cn("w-7 text-center font-display text-[17px] font-extrabold tracking-[-0.04em] tabular-nums", i < 3 ? "text-accent-300" : "text-white/55")}>{i + 1}</span>
              <span className="w-9 font-mono text-[10.5px]">
                {s.status === "new" ? <span className="rounded bg-accent-400/15 px-1 py-0.5 text-accent-300">NEW</span> : <Move move={move} />}
              </span>
              <span suppressHydrationWarning className="img-skeleton relative aspect-[2/3] w-10 shrink-0 overflow-hidden rounded-md bg-ink-800">
                <Image src={s.poster} alt="" fill sizes="96px" className={cn("object-cover transition-transform duration-500 group-hover:scale-110", category.people && "object-top")} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-semibold text-white/90 group-hover:text-white">{s.title}</span>
                <span className="mt-0.5 block truncate text-[12px] text-white/45">
                  {category.label}
                  {!category.people && s.year ? ` · ${s.year}` : ""} · {countOf(s.packs, "pack")}
                </span>
              </span>
              {/* Bar sirf jab jagah ho */}
              <span className="hidden h-1 w-24 overflow-hidden rounded-full bg-white/[0.06] sm:block lg:w-32">
                <span className="block h-full rounded-full bg-accent-400/70" style={{ width: `${Math.max(6, (value / max) * 100)}%` }} />
              </span>
              <span className="w-12 text-right font-mono text-[11.5px] text-white/55">{formatCount(value)}</span>
            </Link>
          </li>
        );
}
