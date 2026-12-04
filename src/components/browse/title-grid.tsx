"use client";

import { IntentLink as Link } from "@/components/ui/intent-link";
import { useState } from "react";
import { Search, X } from "lucide-react";
import type { Source } from "@/lib/mock-data";
import { PosterCard } from "@/components/ui/poster-card";
import { FilterChip, FilterLabel } from "./filter-chip";

const sorts = [
  { id: "featured", label: "Featured" },
  { id: "downloads", label: "Most downloaded" },
  { id: "newest", label: "Newest" },
  { id: "az", label: "A–Z" },
  { id: "za", label: "Z–A" },
] as const;

type SortId = (typeof sorts)[number]["id"];

const sorters: Record<SortId, (a: Source, b: Source) => number> = {
  featured: () => 0,
  downloads: (a, b) => b.downloads - a.downloads,
  newest: (a, b) => b.year - a.year,
  az: (a, b) => a.title.localeCompare(b.title),
  za: (a, b) => b.title.localeCompare(a.title),
};

type TitleGridProps = {
  title: string;
  description: string;
  sources: Source[];
  /** e.g. "Search anime…" */
  searchPlaceholder: string;
  /** Rendered between the header and the grid (e.g. a "New this week" row) */
  children?: React.ReactNode;
  pageSize?: number;
  /** Show the category under each title (mixed lists like /trending) instead of the year */
  showCategory?: boolean;
};

/**
 * Category listing like editpacks: page title + scoped search, sort chips, a poster grid and "Load more".
 * Search matches titles and character names ("gojo" finds Jujutsu Kaisen).
 */
export function TitleGrid({
  title,
  description,
  sources,
  searchPlaceholder,
  children,
  pageSize = 18,
  showCategory = false,
}: TitleGridProps) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortId>("featured");
  const [visible, setVisible] = useState(pageSize);

  const q = query.trim().toLowerCase();
  const results = sources
    .filter((s) => !q || s.title.toLowerCase().includes(q) || s.characters.some((c) => c.toLowerCase().includes(q)))
    .sort(sorters[sort]);
  const shown = results.slice(0, visible);

  const update = (fn: () => void) => {
    fn();
    setVisible(pageSize);
  };

  return (
    <section aria-labelledby="listing-title">
      <div className="shell">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div className="min-w-0">
            <h1
              id="listing-title"
              className="flex items-center gap-3 font-display text-[clamp(1.75rem,3vw,2.4rem)] leading-tight font-bold tracking-[-0.03em] text-white"
            >
              <span aria-hidden className="h-[0.8em] w-1 shrink-0 rounded-full bg-accent-400" />
              {title}
            </h1>
            <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-(--subtle)">{description}</p>
          </div>

          <label className="flex h-11 w-full items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.03] pr-1.5 pl-4 transition-colors focus-within:border-accent-400/50 sm:w-80 lg:w-96">
            <Search className="size-4 shrink-0 text-white/45" />
            <span className="sr-only">{searchPlaceholder}</span>
            <input
              type="search"
              value={query}
              onChange={(e) => update(() => setQuery(e.target.value))}
              placeholder={searchPlaceholder}
              className="h-full min-w-0 flex-1 bg-transparent text-[14px] text-white outline-none placeholder:text-white/35 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => update(() => setQuery(""))}
                className="grid size-8 place-items-center rounded-full text-white/50 hover:bg-white/[0.06] hover:text-white"
                aria-label="Clear search"
              >
                <X className="size-4" />
              </button>
            )}
          </label>
        </div>
      </div>

      {children}

      <div className="shell">
        <div className="mt-8 flex flex-wrap items-center gap-x-2 gap-y-2.5">
          <FilterLabel>Sort</FilterLabel>
          <div className="no-scrollbar -mx-(--gutter) flex gap-2 overflow-x-auto px-(--gutter) sm:mx-0 sm:flex-wrap sm:px-0">
            {sorts.map((s) => (
              <FilterChip key={s.id} active={sort === s.id} onClick={() => update(() => setSort(s.id))}>
                {s.label}
              </FilterChip>
            ))}
          </div>
          <span className="ml-auto font-mono text-[11px] text-white/35 max-sm:hidden">
            {results.length} {results.length === 1 ? "title" : "titles"}
          </span>
        </div>

        {shown.length > 0 ? (
          <div className="poster-grid mt-6">
            {shown.map((s) => (
              <PosterCard key={s.slug} source={s} fluid showCategory={showCategory} />
            ))}
          </div>
        ) : (
          <div className="mt-6 rounded-2xl border border-dashed border-white/10 px-6 py-14 text-center">
            <p className="font-display text-[18px] font-bold text-white">Nothing for “{query}” yet</p>
            <p className="mt-1.5 text-[13.5px] text-(--subtle)">Request it and we&apos;ll prioritise it for the next drop.</p>
            <Link
              href={`/request?q=${encodeURIComponent(query)}`}
              className="mt-5 inline-flex h-10 items-center rounded-full bg-accent-gradient px-5 text-[13px] font-semibold text-on-accent"
            >
              Request “{query}”
            </Link>
          </div>
        )}

        {results.length > visible && (
          <div className="mt-10 flex justify-center">
            <button
              type="button"
              onClick={() => setVisible((v) => v + pageSize)}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-white/12 px-6 text-[13.5px] font-medium text-white/85 transition-colors hover:border-white/25 hover:bg-white/[0.04] hover:text-white"
            >
              Load more
              <span className="font-mono text-[11px] text-white/40">{results.length - visible} left</span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
