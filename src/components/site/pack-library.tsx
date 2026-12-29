"use client";

import { useSearchParams } from "next/navigation";
import { packTypes, type CategoryId, type PackType, type Quality } from "@/lib/catalog";
import { filterText } from "@/lib/text-match";
import type { ListPack } from "./pack-bits";
import { useSiteData } from "./site-data";
import { cn } from "@/lib/utils";
import { PackTicket } from "./cf";
import { ClearFilters, EmptyList } from "./empty-list";
import { KitChip } from "./kit";
import { ToolbarSearch, ToolbarSelect } from "./toolbar";
import { oneOf, pageOf, useUrlState } from "./use-url-state";

const PAGE = 24;
const qualities: Quality[] = ["4K", "2K", "1080p", "REMUX"];

type Sort = "newest" | "downloads" | "size";
const sortLabels: [Sort, string][] = [
  ["newest", "Newest"],
  ["downloads", "Most downloaded"],
  ["size", "Biggest"],
];

const defaults = { q: "", type: "all", category: "all", quality: "all", sort: "newest", page: "1" };

// Phone pe dono selects aadhi-aadhi width (search upar poori line), badi width pe apne size ke
const sel = "flex flex-1 @min-[560px]:flex-none [&>select]:w-full";

/**
 * /packs: saare packs ek library mein. Toolbar = search (character / title), category, sort, count;
 * neeche chips = type + quality. Sab kuch URL mein (?type=clippack&quality=4K…). Sirf wahi options jinme packs hain
 * (client: "4K" pe zero results aate the).
 */
export function PackLibrary({ packs }: { packs: ListPack[] }) {
  const { categories } = useSiteData();
  // Page static hai: ?… wali list sirf browser mein banti hai (Suspense fallback server pe), poori list HTML mein nahi jaati
  useSearchParams();
  const { values, set, active, clear } = useUrlState(defaults);
  const type = oneOf(values.type, packTypes.map(([t]) => t), "all" as PackType | "all");
  const category = oneOf(values.category, categories.map((c) => c.id), "all" as CategoryId | "all");
  const quality = oneOf(values.quality, qualities, "all" as Quality | "all");
  const sort = oneOf(values.sort, sortLabels.map(([s]) => s), "newest");
  const visible = PAGE * pageOf(values.page);

  const q = values.q.trim();
  const fits = (p: ListPack, skip?: "type" | "category" | "quality") =>
    (skip === "type" || type === "all" || p.type === type) &&
    (skip === "category" || category === "all" || p.category === category) &&
    (skip === "quality" || quality === "all" || p.quality === quality);
  const found = filterText(packs, q, (p) => `${p.character} ${p.sourceTitle} ${p.title}`);
  const results = found
    .filter((p) => fits(p))
    .sort((a, b) => (sort === "newest" ? a.hours - b.hours || b.downloads - a.downloads : sort === "downloads" ? b.downloads - a.downloads : b.sizeGb - a.sizeGb));
  const shown = results.slice(0, visible);
  // Chuna hua option hamesha dikhe, warna hata nahi paoge
  const types = packTypes.filter(([t]) => t === type || found.some((p) => p.type === t && fits(p, "type")));
  const cats = categories.filter((c) => c.id === category || found.some((p) => p.category === c.id && fits(p, "category")));
  const quals = qualities.filter((k) => k === quality || found.some((p) => p.quality === k && fits(p, "quality")));

  return (
    <div className="shell">
      {/* -------- Toolbar -------- */}
      <div className="@container z-30 -mx-1.5 rounded-2xl border border-white/[0.07] bg-[#0c0d0e]/[0.97] p-1.5 shadow-[0_18px_40px_-26px_rgb(0_0_0/0.9)] backdrop-blur-xl md:sticky md:top-[62px]">
        <div className="flex flex-wrap items-center gap-1.5">
          <ToolbarSearch
            value={values.q}
            onChange={(v) => set({ q: v })}
            placeholder="Search a character or title…"
            className="basis-full @min-[560px]:basis-auto"
          />
          <ToolbarSelect
            label="Category"
            value={category}
            onChange={(v) => set({ category: v })}
            options={[["all", "All categories"], ...cats.map((c) => [c.id, c.plural] as [string, string])]}
            className={cn(sel, category !== "all" && "ring-accent-400/50")}
          />
          <ToolbarSelect label="Sort" value={sort} onChange={(v) => set({ sort: v })} options={sortLabels} className={sel} />
          <span className="hidden px-2 font-mono text-[11px] whitespace-nowrap text-white/40 @min-[640px]:inline">
            <span className="text-white/80">{results.length}</span> {results.length === 1 ? "pack" : "packs"}
          </span>
        </div>
        <div className="cfs-chips no-scrollbar mt-1.5 flex items-center gap-1 overflow-x-auto">
          <KitChip on={type === "all"} onClick={() => set({ type: "all" })} label="All packs" />
          {types.map(([t, label]) => (
            <KitChip key={t} on={type === t} onClick={() => set({ type: t })} label={label} />
          ))}
          {quals.length > 0 && <span aria-hidden className="mx-1.5 h-4 w-px shrink-0 bg-white/10" />}
          {quals.map((ql) => (
            <KitChip key={ql} on={quality === ql} onClick={() => set({ quality: quality === ql ? "all" : ql })} label={ql} />
          ))}
          {active > 0 && <ClearFilters count={active} onClear={clear} />}
        </div>
      </div>

      {/* -------- Grid -------- */}
      {shown.length > 0 ? (
        <ul key={`${type}-${category}-${quality}-${sort}`} className="cfs-swap mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 min-[1800px]:grid-cols-6">
          {shown.map((p) => (
            <li key={p.id}>
              <PackTicket p={p} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyList title={q ? `No packs for “${q}” yet` : "No packs match these filters"} query={q} onClear={active ? clear : undefined} />
      )}

      {results.length > visible && (
        <div className="mt-10 flex justify-center">
          <button
            type="button"
            onClick={() => set({ page: String(visible / PAGE + 1) })}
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
