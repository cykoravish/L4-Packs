"use client";

import { useState } from "react";
import { MessageSquarePlus, Search, X } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { PosterCard } from "@/components/ui/poster-card";
import type { Source } from "@/lib/catalog";
import { cn } from "@/lib/utils";
import { ToolbarSelect } from "./toolbar";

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
 * poster grid + "Show more". Search title aur character dono pe chalta hai ("gojo" → Jujutsu Kaisen).
 */
export function TitleLibrary({ sources, searchPlaceholder, showCategory = false, people = false, pageSize = 24 }: TitleLibraryProps) {
  const [query, setQuery] = useState("");
  const [era, setEra] = useState("all");
  const [sort, setSort] = useState<Sort>("downloads");
  const [visible, setVisible] = useState(pageSize);

  // Sirf wahi daur jinke titles hain, naye pehle
  const eras = people ? [] : [...new Set(sources.map((s) => eraOf(s.year)))].sort((a, b) => eraRank(a) - eraRank(b) || b.localeCompare(a));

  const q = query.trim().toLowerCase();
  const results = sources
    .filter((s) => era === "all" || eraOf(s.year) === era)
    .filter((s) => !q || s.title.toLowerCase().includes(q) || s.characters.some((c) => c.toLowerCase().includes(q)))
    .sort(sorters[sort]);
  const shown = results.slice(0, visible);
  const filtered = q !== "" || era !== "all";

  // Filter badla → list phir se pehle page se
  const update = (fn: () => void) => {
    fn();
    setVisible(pageSize);
  };
  const reset = () => update(() => {
    setQuery("");
    setEra("all");
  });

  return (
    <div>
      {/* -------- Toolbar: phone pe search ki poori line, neeche daur + sort; badi width pe sab ek line -------- */}
      <div className="@container z-30 -mx-1.5 rounded-2xl border border-white/[0.07] bg-[#0c0d0e]/[0.97] p-1.5 shadow-[0_18px_40px_-26px_rgb(0_0_0/0.9)] backdrop-blur-xl md:sticky md:top-[62px]">
        <div className="flex flex-wrap items-center gap-1.5">
          <label className="flex h-9 min-w-0 basis-full items-center gap-2 rounded-xl bg-white/[0.04] px-3 ring-1 ring-white/[0.06] transition-shadow focus-within:ring-accent-400/50 @min-[560px]:flex-1 @min-[560px]:basis-auto">
            <Search className="size-[15px] shrink-0 text-white/45" />
            <span className="sr-only">{searchPlaceholder}</span>
            <input
              type="search"
              value={query}
              onChange={(e) => update(() => setQuery(e.target.value))}
              placeholder={searchPlaceholder}
              className="h-full min-w-0 flex-1 bg-transparent text-[13px] text-white outline-none placeholder:text-white/35 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button type="button" onClick={() => update(() => setQuery(""))} aria-label="Clear search" className="grid size-6 place-items-center rounded-md text-white/50 hover:text-white">
                <X className="size-3.5" />
              </button>
            )}
          </label>

          {eras.length > 1 && (
            <ToolbarSelect
              label="Release"
              value={era}
              onChange={(v) => update(() => setEra(v))}
              options={[["all", "All years"], ...eras.map((e) => [e, e] as [string, string])]}
              className={cn(sel, era !== "all" && "ring-accent-400/50")}
            />
          )}
          <ToolbarSelect label="Sort" value={sort} onChange={(v) => update(() => setSort(v as Sort))} options={sortLabels} className={sel} />
          <span className="hidden px-2 font-mono text-[11px] whitespace-nowrap text-white/40 @min-[640px]:inline">
            <span className="text-white/80">{results.length}</span> {results.length === 1 ? "title" : "titles"}
          </span>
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
        <div className="mt-6 flex flex-col items-center rounded-2xl border border-dashed border-white/10 px-6 py-14 text-center">
          <p className="font-display text-[18px] font-bold text-white">{q ? `Nothing for “${query.trim()}” yet` : "No titles here yet"}</p>
          <p className="mt-1.5 text-[13.5px] text-white/50">Request it and we&apos;ll put it in the next drop.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {q && (
              <Link
                href={`/request?q=${encodeURIComponent(query.trim())}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent-400 px-4 text-[13px] font-semibold text-on-accent"
              >
                <MessageSquarePlus className="size-4" /> Request “{query.trim()}”
              </Link>
            )}
            {filtered && (
              <button type="button" onClick={reset} className="inline-flex h-9 items-center rounded-xl border border-white/12 px-4 text-[13px] text-white/75 hover:border-white/25 hover:text-white">
                Clear filters
              </button>
            )}
          </div>
        </div>
      )}

      {results.length > visible && (
        <div className="mt-10 flex justify-center">
          <button
            type="button"
            onClick={() => setVisible((v) => v + pageSize)}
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
