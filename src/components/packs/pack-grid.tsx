"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Search, X } from "lucide-react";
import { agoToHours, categories, getSource, packs, type CategoryId, type PackType } from "@/lib/mock-data";
import { PackCard } from "@/components/ui/pack-card";
import { FilterChip, FilterLabel } from "@/components/browse/filter-chip";

const PAGE_SIZE = 24;
const isPackType = (v: string | null): v is PackType => v === "scenepack" || v === "clippack";

/**
 * All packs as 2:3 cards. The type filter lives in the URL (?type=scenepack) so the
 * Browse tiles "Scenepacks" / "Clip packs" can link straight to a filtered view.
 */
export function PackGrid() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const typeParam = params.get("type");
  const type: "all" | PackType = isPackType(typeParam) ? typeParam : "all";

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | CategoryId>("all");
  const [sort, setSort] = useState<"newest" | "downloads">("newest");
  const [visible, setVisible] = useState(PAGE_SIZE);

  const setType = (next: "all" | PackType) => {
    const url = next === "all" ? pathname : `${pathname}?type=${next}`;
    router.replace(url, { scroll: false });
    setVisible(PAGE_SIZE);
  };

  const q = query.trim().toLowerCase();
  const results = packs
    .filter((p) => {
      const source = getSource(p.sourceSlug);
      return (
        (type === "all" || p.type === type) &&
        (category === "all" || source.category === category) &&
        (!q || p.character.toLowerCase().includes(q) || source.title.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => (sort === "newest" ? agoToHours(a.ago) - agoToHours(b.ago) : b.downloads - a.downloads));
  const shown = results.slice(0, visible);

  const heading = type === "scenepack" ? "Scenepacks" : type === "clippack" ? "Clip packs" : "Latest packs";

  return (
    <section className="shell" aria-labelledby="packs-title">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="min-w-0">
          <h1
            id="packs-title"
            className="flex items-center gap-3 font-display text-[clamp(1.75rem,3vw,2.4rem)] leading-tight font-bold tracking-[-0.03em] text-white"
          >
            <span aria-hidden className="h-[0.8em] w-1 shrink-0 rounded-full bg-accent-400" />
            {heading}
          </h1>
          <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-(--subtle)">
            Every character pack on L4PACKS — full scenepacks and short clip packs, newest first.
          </p>
        </div>

        <label className="flex h-11 w-full items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.03] pr-1.5 pl-4 transition-colors focus-within:border-accent-400/50 sm:w-80 lg:w-96">
          <Search className="size-4 shrink-0 text-white/45" />
          <span className="sr-only">Search packs</span>
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setVisible(PAGE_SIZE);
            }}
            placeholder="Search a character or title…"
            className="h-full min-w-0 flex-1 bg-transparent text-[14px] text-white outline-none placeholder:text-white/35 [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="grid size-8 place-items-center rounded-full text-white/50 hover:bg-white/[0.06] hover:text-white"
              aria-label="Clear search"
            >
              <X className="size-4" />
            </button>
          )}
        </label>
      </div>

      <div className="mt-8 space-y-3">
        <Row label="Type">
          <FilterChip active={type === "all"} onClick={() => setType("all")}>All</FilterChip>
          <FilterChip active={type === "scenepack"} onClick={() => setType("scenepack")}>Scenepacks</FilterChip>
          <FilterChip active={type === "clippack"} onClick={() => setType("clippack")}>Clip packs</FilterChip>
        </Row>
        <Row label="Category">
          <FilterChip active={category === "all"} onClick={() => setCategory("all")}>All</FilterChip>
          {categories.map((c) => (
            <FilterChip key={c.id} active={category === c.id} onClick={() => setCategory(c.id)}>
              {c.plural}
            </FilterChip>
          ))}
        </Row>
        <Row label="Sort">
          <FilterChip active={sort === "newest"} onClick={() => setSort("newest")}>Newest</FilterChip>
          <FilterChip active={sort === "downloads"} onClick={() => setSort("downloads")}>Most downloaded</FilterChip>
          <span className="ml-auto font-mono text-[11px] text-white/35 max-sm:hidden">{results.length} packs</span>
        </Row>
      </div>

      {shown.length > 0 ? (
        <div className="poster-grid mt-6">
          {shown.map((p) => (
            <PackCard key={p.id} pack={p} fluid />
          ))}
        </div>
      ) : (
        <p className="mt-10 rounded-2xl border border-dashed border-white/10 px-6 py-14 text-center text-[14px] text-(--subtle)">
          No packs match these filters yet.
        </p>
      )}

      {results.length > visible && (
        <div className="mt-10 flex justify-center">
          <button
            type="button"
            onClick={() => setVisible((v) => v + PAGE_SIZE)}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-white/12 px-6 text-[13.5px] font-medium text-white/85 transition-colors hover:border-white/25 hover:bg-white/[0.04] hover:text-white"
          >
            Load more
            <span className="font-mono text-[11px] text-white/40">{results.length - visible} left</span>
          </button>
        </div>
      )}
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
      <FilterLabel>{label}</FilterLabel>
      <div className="no-scrollbar -mx-(--gutter) flex min-w-0 flex-1 gap-2 overflow-x-auto px-(--gutter) sm:mx-0 sm:flex-wrap sm:px-0">
        {children}
      </div>
    </div>
  );
}
