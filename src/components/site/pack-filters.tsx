"use client";

import { packTypes, type CategoryId, type Pack, type PackType, type Quality } from "@/lib/catalog";
import { packText } from "@/lib/search";
import { filterText } from "@/lib/text-match";
import { cn, countOf } from "@/lib/utils";
import { ClearFilters } from "./empty-list";
import { KitChip, KitToolbar } from "./kit";
import { useSiteData } from "./site-data";
import { ToolbarSearch, ToolbarSelect } from "./toolbar";
import { oneOf, pageOf, useUrlState } from "./use-url-state";

const PAGE = 24;
const qualities: Quality[] = ["4K", "2K", "1080p", "REMUX"];
const sortLabels: [string, string][] = [
  ["newest", "Newest"],
  ["downloads", "Most downloaded"],
  ["size", "Biggest"],
];
const defaults = { q: "", type: "all", category: "all", quality: "all", sort: "newest", page: "1" };

/**
 * Packs ki har list ke wahi filters: All packs, Fresh, creator profile (client, 27 Dec). Sab URL mein. Sirf wahi options jinme
 * kuch hai, par chuna hua hamesha dikhta hai (warna hata nahi paoge).
 */
export function usePackFilters<P extends Pack>(packs: readonly P[]) {
  const { categories } = useSiteData();
  const { values, set, active, clear } = useUrlState(defaults);
  const type = oneOf(values.type, packTypes.map(([t]) => t), "all" as PackType | "all");
  const category = oneOf(values.category, categories.map((c) => c.id), "all" as CategoryId | "all");
  const quality = oneOf(values.quality, qualities, "all" as Quality | "all");
  const sort = oneOf(values.sort, sortLabels.map(([s]) => s), "newest");
  const limit = PAGE * pageOf(values.page);

  const fits = (p: P, skip?: "type" | "category" | "quality") =>
    (skip === "type" || type === "all" || p.type === type) &&
    (skip === "category" || category === "all" || p.category === category) &&
    (skip === "quality" || quality === "all" || p.quality === quality);
  const found = filterText(packs, values.q, packText);
  const results = found
    .filter((p) => fits(p))
    .sort((a, b) => (sort === "downloads" ? b.downloads - a.downloads : sort === "size" ? b.sizeGb - a.sizeGb : 0) || b.published - a.published);

  return {
    query: values.q,
    set,
    active,
    clear,
    type,
    category,
    quality,
    sort,
    results,
    limit,
    more: () => set({ page: String(limit / PAGE + 1) }),
    /** Badalte hi list halke se aati hai (cfs-swap ka key) */
    key: `${type}-${category}-${quality}-${sort}`,
    types: packTypes.filter(([t]) => t === type || found.some((p) => p.type === t && fits(p, "type"))),
    categories: categories.filter((c) => c.id === category || found.some((p) => p.category === c.id && fits(p, "category"))),
    qualities: qualities.filter((k) => k === quality || found.some((p) => p.quality === k && fits(p, "quality"))),
  };
}

/** Upar search + category + sort, neeche type aur quality ke chips. `sorted` false: list ka apna kram hai (Fresh) */
export function PackToolbar({ f, placeholder, sorted = true }: { f: ReturnType<typeof usePackFilters>; placeholder: string; sorted?: boolean }) {
  const sel = "flex flex-1 sm:flex-none [&>select]:w-full";
  return (
    <KitToolbar
      search={<ToolbarSearch value={f.query} onChange={(q) => f.set({ q })} placeholder={placeholder} className="max-sm:basis-full" />}
      controls={
        <>
          {f.categories.length > 1 && (
            <ToolbarSelect
              label="Category"
              value={f.category}
              onChange={(category) => f.set({ category })}
              options={[["all", "All categories"], ...f.categories.map((c) => [c.id, c.plural] as [string, string])]}
              className={cn(sel, f.category !== "all" && "ring-accent-400/50")}
            />
          )}
          {sorted && <ToolbarSelect label="Sort" value={f.sort} onChange={(sort) => f.set({ sort })} options={sortLabels} className={sel} />}
          <span aria-live="polite" className="px-2 text-[12.5px] whitespace-nowrap text-white/55 max-sm:hidden">
            {countOf(f.results.length, "pack")}
          </span>
        </>
      }
      chips={
        <>
          <KitChip on={f.type === "all"} onClick={() => f.set({ type: "all" })} label="All packs" />
          {f.types.map(([t, label]) => (
            <KitChip key={t} on={f.type === t} onClick={() => f.set({ type: t })} label={label} />
          ))}
          {f.qualities.length > 0 && <span aria-hidden className="mx-1.5 h-4 w-px shrink-0 self-center bg-white/10" />}
          {f.qualities.map((q) => (
            <KitChip key={q} on={f.quality === q} onClick={() => f.set({ quality: f.quality === q ? "all" : q })} label={q} />
          ))}
          {f.active > 0 && <ClearFilters count={f.active} onClear={f.clear} />}
        </>
      }
    />
  );
}
