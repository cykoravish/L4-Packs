"use client";

import { PosterCard } from "@/components/ui/poster-card";
import type { Source } from "@/lib/catalog";
import { filterText } from "@/lib/text-match";
import { cn } from "@/lib/utils";
import { ClearFilters, EmptyList } from "./empty-list";
import { ToolbarSearch, ToolbarSelect } from "./toolbar";
import { oneOf, pageOf, useUrlState } from "./use-url-state";

type Sort = "downloads" | "packs" | "newest" | "az";
const sortLabels: [Sort, string][] = [
  ["downloads", "Most downloaded"],
  ["packs", "Most packs"],
  ["newest", "Newest release"],
  ["az", "A–Z"],
];
const sorters: Record<Sort, (a: Source, b: Source) => number> = {
  downloads: (a, b) => b.downloads - a.downloads,
  packs: (a, b) => b.packs - a.packs,
  newest: (a, b) => (b.year ?? 0) - (a.year ?? 0),
  az: (a, b) => a.title.localeCompare(b.title),
};

// Phone pe dono selects aadhi-aadhi width (search upar poori line), badi width pe apne size ke
const sel = "flex flex-1 @min-[560px]:flex-none [&>select]:w-full";

/** Saal → daur ("2020s", "2010s", "2000s", baaki "Older") */
const eraOf = (year: number | null) => (!year ? "Unknown" : year >= 2000 ? `${Math.floor(year / 10) * 10}s` : "Older");
/** Nayi decades pehle, phir "Older", aakhir mein "Unknown" */
const eraRank = (e: string) => (e === "Unknown" ? 2 : e === "Older" ? 1 : 0);

const defaults = { q: "", era: "all", sort: "downloads", page: "1" };

type TitleLibraryProps = {
  sources: Source[];
  /** e.g. "Search anime or a character…" */
  searchPlaceholder: string;
  /** Mixed lists (/trending) mein card pe category chip */
  showCategory?: boolean;
  /** Asli log (streamers, actors): saal ka filter nahi */
  people?: boolean;
  pageSize?: number;
};

/**
 * Category page ki title library: ek compact sticky toolbar (search, daur, sort, count) aur neeche
 * poster grid + "Show more". Search title aur character dono pe chalta hai ("gojo" → Jujutsu Kaisen). Sab URL mein.
 */
export function TitleLibrary({ sources, searchPlaceholder, showCategory = false, people = false, pageSize = 24 }: TitleLibraryProps) {
  const { values, set, active, clear } = useUrlState(defaults);

  // Sirf wahi daur jinke titles hain, naye pehle
  const eras = people ? [] : [...new Set(sources.map((s) => eraOf(s.year)))].sort((a, b) => eraRank(a) - eraRank(b) || b.localeCompare(a));

  const era = oneOf(values.era, eras, "all");
  const sort = oneOf(values.sort, sortLabels.map(([s]) => s), "downloads");
  const visible = pageSize * pageOf(values.page);

  const q = values.q.trim();
  // Title ka naam pehle; na mile toh characters mein (dono ek saath jodo toh lambi list mein sab kuch milne lagta)
  const byTitle = filterText(sources, q, (s) => s.title);
  const names = q ? new Set(filterText([...new Set(sources.flatMap((s) => s.characters))], q, (c) => c)) : null;
  const found = names ? sources.filter((s) => byTitle.includes(s) || s.characters.some((c) => names.has(c))) : sources;
  const results = found.filter((s) => era === "all" || eraOf(s.year) === era).sort(sorters[sort]);
  const shown = results.slice(0, visible);

  // Khaali category: dhoondhne ko kuch hai hi nahi, search box bhi nahi
  if (!sources.length) return <EmptyList title="No packs here yet" query="" browse />;

  return (
    <div>
      {/* -------- Toolbar: phone pe search ki poori line, neeche daur + sort; badi width pe sab ek line -------- */}
      <div className="@container z-30 -mx-1.5 rounded-2xl border border-white/[0.07] bg-[#0c0d0e]/[0.97] p-1.5 shadow-[0_18px_40px_-26px_rgb(0_0_0/0.9)] backdrop-blur-xl md:sticky md:top-[62px]">
        <div className="flex flex-wrap items-center gap-1.5">
          <ToolbarSearch value={values.q} onChange={(v) => set({ q: v })} placeholder={searchPlaceholder} className="basis-full @min-[560px]:basis-auto" />

          {eras.length > 1 && (
            <ToolbarSelect
              label="Release"
              value={era}
              onChange={(v) => set({ era: v })}
              options={[["all", "All years"], ...eras.map((e) => [e, e] as [string, string])]}
              className={cn(sel, era !== "all" && "ring-accent-400/50")}
            />
          )}
          <ToolbarSelect label="Sort" value={sort} onChange={(v) => set({ sort: v })} options={sortLabels} className={sel} />
          <span className="hidden px-2 font-mono text-[11px] whitespace-nowrap text-white/40 @min-[640px]:inline">
            <span className="text-white/80">{results.length}</span> {results.length === 1 ? "title" : "titles"}
          </span>
          {active > 0 && <ClearFilters count={active} onClear={clear} />}
        </div>
      </div>

      {/* -------- Grid -------- */}
      {shown.length > 0 ? (
        <div className="poster-grid mt-6">
          {shown.map((s) => (
            <PosterCard key={s.slug} source={s} fluid showCategory={showCategory} />
          ))}
        </div>
      ) : (
        <EmptyList title={q ? `Nothing for “${q}” yet` : "No titles here yet"} query={q} onClear={active ? clear : undefined} />
      )}

      {results.length > visible && (
        <div className="mt-10 flex justify-center">
          <button
            type="button"
            onClick={() => set({ page: String(visible / pageSize + 1) })}
            className="inline-flex h-10 items-center gap-2.5 rounded-xl border border-white/12 px-5 text-[13px] font-medium text-white/85 transition-colors hover:border-accent-400/50 hover:text-white"
          >
            Show more
            <span className="font-mono text-[11px] text-white/40">{results.length - visible} left</span>
          </button>
        </div>
      )}
    </div>
  );
}
