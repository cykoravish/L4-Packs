"use client";

import { packTypes, type Pack, type PackType } from "@/lib/catalog";
import { filterText } from "@/lib/text-match";
import { PackTicket } from "./cf";
import { KitChip } from "./kit";
import { ToolbarSearch, ToolbarSelect } from "./toolbar";
import { oneOf, pageOf, useUrlState } from "./use-url-state";
import { ClearFilters } from "./empty-list";

const PAGE = 24;
const sorts = ["newest", "downloads"] as const;
const defaults = { q: "", type: "all", sort: "newest", page: "1" };

/**
 * Creator profile: us creator ke saare packs (client: "profile = all packs by that creator").
 * Search (character / title), type chips, sort, "Show more".
 */
export function CreatorPacks({ name, packs }: { name: string; packs: Pack[] }) {
  const { values, set, active, clear } = useUrlState(defaults);
  const type = oneOf(values.type, packTypes.map(([t]) => t), "all" as PackType | "all");
  const sort = oneOf(values.sort, sorts, "newest");
  const visible = PAGE * pageOf(values.page);

  const results = filterText(packs, values.q, (p) => `${p.character} ${p.sourceTitle}`)
    .filter((p) => type === "all" || p.type === type)
    .sort((a, b) => (sort === "newest" ? b.published - a.published || b.downloads - a.downloads : b.downloads - a.downloads));
  const shown = results.slice(0, visible);

  return (
    <div>
      <div className="@container z-30 rounded-2xl border border-white/[0.07] bg-[#0c0d0e]/[0.97] p-1.5 shadow-[0_18px_40px_-26px_rgb(0_0_0/0.9)] backdrop-blur-xl md:sticky md:top-[62px]">
        <div className="flex flex-wrap items-center gap-1.5">
          <ToolbarSearch
            value={values.q}
            onChange={(v) => set({ q: v })}
            placeholder={`Search ${name}'s packs…`}
            className="basis-full @min-[560px]:basis-auto"
          />
          <ToolbarSelect
            label="Sort"
            value={sort}
            onChange={(v) => set({ sort: v })}
            options={[
              ["newest", "Newest"],
              ["downloads", "Most downloaded"],
            ]}
            className="flex flex-1 @min-[560px]:flex-none [&>select]:w-full"
          />
          <span className="hidden px-2 font-mono text-[11px] whitespace-nowrap text-white/40 @min-[640px]:inline">
            <span className="text-white/80">{results.length}</span> {results.length === 1 ? "pack" : "packs"}
          </span>
        </div>
        <div className="cfs-chips no-scrollbar mt-1.5 flex items-center gap-1 overflow-x-auto">
          <KitChip on={type === "all"} onClick={() => set({ type: "all" })} label="All packs" count={packs.length} />
          {packTypes.map(([t, label]) => {
            const count = packs.filter((p) => p.type === t).length;
            return count > 0 && <KitChip key={t} on={type === t} onClick={() => set({ type: t })} label={label} count={count} />;
          })}
          {active > 0 && <ClearFilters count={active} onClear={clear} />}
        </div>
      </div>

      {shown.length > 0 ? (
        <ul key={`${type}-${sort}`} className="cfs-swap mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {shown.map((p) => (
            <li key={p.id}>
              <PackTicket p={p} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-6 rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center text-[14px] text-white/50">
          {packs.length === 0 ? `${name} has no packs on L4 yet.` : values.q.trim() ? `No packs match “${values.q.trim()}”.` : "No packs match these filters."}
        </p>
      )}

      {results.length > visible && (
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={() => set({ page: String(visible / PAGE + 1) })}
            className="inline-flex h-10 items-center rounded-xl border border-white/12 px-5 text-[13px] text-white/80 transition-colors hover:border-white/25 hover:text-white"
          >
            Show more · {results.length - visible} left
          </button>
        </div>
      )}
    </div>
  );
}
