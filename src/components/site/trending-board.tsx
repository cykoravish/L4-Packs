"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { categories, getCategory, getSource, packs, sources, type CategoryId, type Source } from "@/lib/mock-data";
import { cn, formatCount } from "@/lib/utils";
import { CfHeading, CharacterCard, Move, PackTicket } from "./cf";
import { characterEntries } from "./characters";
import { KitChip } from "./kit";

type Filter = "all" | CategoryId;

// Mock: pichle hafte se rank kitni badli (slug se tay, har build pe same). Phase E: asli weekly snapshot.
const moves = [2, 0, -1, 4, 0, 1, -2, 3, 0, -1, 6, -3];
const moveOf = (slug: string) => moves[[...slug].reduce((n, ch) => n + ch.charCodeAt(0), 0) % moves.length];

/**
 * /trending ka "is hafte ka chart": upar category chips (sab sections pe lagte hain), phir top characters,
 * titles ka chart (rank, upar/neeche, downloads ki bar) aur sabse zyada download hue packs.
 */
export function TrendingBoard() {
  const [filter, setFilter] = useState<Filter>("all");
  const all = useMemo(() => characterEntries(), []);

  const inFilter = (s: Source) => filter === "all" || s.category === filter;

  // Asli portrait wale characters pehle (poster wale baad mein), category page jaisa
  const own = all.filter((c) => inFilter(getSource(c.sourceSlug)));
  const isPortrait = (c: (typeof all)[number]) => c.image !== getSource(c.sourceSlug).poster;
  const topCharacters = [...own.filter(isPortrait), ...own.filter((c) => !isPortrait(c))].slice(0, 12);

  const titles = sources.filter(inFilter).sort((a, b) => b.downloads - a.downloads).slice(0, 20);
  const topPacks = packs.filter((p) => inFilter(getSource(p.sourceSlug))).sort((a, b) => b.downloads - a.downloads).slice(0, 8);

  // "Top Anime characters", K-Pop / actors pe "Top K-Pop moments" (category ka groupLabel)
  const cat = filter === "all" ? null : getCategory(filter);
  const label = cat ? `${cat.label} ` : "";
  const group = (cat?.groupLabel ?? "Characters").toLowerCase();
  const counts = useMemo(() => new Map(categories.map((c) => [c.id, sources.filter((s) => s.category === c.id).length])), []);

  return (
    <div>
      {/* -------- Category chips: sticky, teeno sections ko filter karte hain -------- */}
      <div className="shell z-30 md:sticky md:top-[62px]">
        <div className="-mx-1.5 rounded-2xl border border-white/[0.07] bg-[#0c0d0e]/[0.97] p-1.5 shadow-[0_18px_40px_-26px_rgb(0_0_0/0.9)] backdrop-blur-xl">
          <div role="group" aria-label="Category" className="cfs-chips no-scrollbar flex gap-1 overflow-x-auto">
            <KitChip on={filter === "all"} onClick={() => setFilter("all")} label="Everything" />
            {categories.map((c) => (
              <KitChip key={c.id} on={filter === c.id} onClick={() => setFilter(c.id)} label={c.plural} count={counts.get(c.id)} />
            ))}
          </div>
        </div>
      </div>

      {/* key: filter badalne pe sections phir se fade-in (cfs-swap) */}
      <div key={filter} className="cfs-swap mt-12 space-y-16">
        {topCharacters.length > 0 && (
          <section className="shell">
            <CfHeading title={`Top ${label}${group}`} text="Ranked by downloads this week. Arrows show the move since last week." />
            <ol className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
              {topCharacters.map((c, i) => (
                <li key={c.key} className="max-sm:nth-[n+7]:hidden">
                  <CharacterCard c={c} rank={i + 1} />
                </li>
              ))}
            </ol>
          </section>
        )}

        <section className="shell">
          <CfHeading title={`The ${label}title chart`} text={`Top ${titles.length} titles by downloads this week.`} />
          <TitleChart titles={titles} />
        </section>

        {topPacks.length > 0 && (
          <section className="shell">
            <CfHeading title="Most downloaded packs" text="The single packs editors grabbed the most." href="/packs" linkLabel="All packs" />
            <ul className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {topPacks.map((p) => (
                <li key={p.id}>
                  <PackTicket p={p} meta={`${formatCount(p.downloads)} dl`} />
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
function TitleChart({ titles }: { titles: Source[] }) {
  const max = titles[0]?.downloads ?? 1;
  const rows = Math.ceil(titles.length / 2);
  return (
    <ol
      style={{ ["--rows" as string]: rows }}
      className="mt-6 grid gap-x-6 gap-y-1 rounded-2xl border border-white/[0.07] bg-white/[0.015] p-1.5 xl:grid-flow-col xl:grid-cols-2 xl:grid-rows-[repeat(var(--rows),auto)]"
    >
      {titles.map((s, i) => {
        const category = getCategory(s.category);
        const move = moveOf(s.slug);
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
                  {!category.people && ` · ${s.year}`} · {s.packs} packs
                </span>
              </span>
              {/* Bar sirf jab jagah ho */}
              <span className="hidden h-1 w-24 overflow-hidden rounded-full bg-white/[0.06] sm:block lg:w-32">
                <span className="block h-full rounded-full bg-accent-400/70" style={{ width: `${Math.max(6, (s.downloads / max) * 100)}%` }} />
              </span>
              <span className="w-12 text-right font-mono text-[11.5px] text-white/55">{formatCount(s.downloads)}</span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
