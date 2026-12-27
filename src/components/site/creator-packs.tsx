"use client";

import { useMemo, useState } from "react";
import type { Pack, PackType } from "@/lib/catalog";
import { PackTicket } from "./cf";
import { KitChip } from "./kit";
import { ToolbarSearch, ToolbarSelect } from "./toolbar";

const PAGE = 24;
type Sort = "newest" | "downloads";

/**
 * Creator profile: us creator ke saare packs (client: "profile = all packs by that creator").
 * Search (character / title), type chips, sort, "Show more".
 */
export function CreatorPacks({ name, packs }: { name: string; packs: Pack[] }) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState<"all" | PackType>("all");
  const [sort, setSort] = useState<Sort>("newest");
  const [visible, setVisible] = useState(PAGE);

  const rows = useMemo(
    () =>
      packs.map((p) => ({ p, title: p.sourceTitle.toLowerCase() })),
    [packs],
  );
  const counts = { scenepack: rows.filter((r) => r.p.type === "scenepack").length, clippack: rows.filter((r) => r.p.type === "clippack").length };

  const q = query.trim().toLowerCase();
  const results = rows
    .filter((r) => (type === "all" || r.p.type === type) && (!q || r.p.character.toLowerCase().includes(q) || r.title.includes(q)))
    .sort((a, b) => (sort === "newest" ? b.p.published - a.p.published || b.p.downloads - a.p.downloads : b.p.downloads - a.p.downloads));
  const shown = results.slice(0, visible);
  const reset = (fn: () => void) => {
    fn();
    setVisible(PAGE);
  };

  return (
    <div>
      <div className="@container z-30 rounded-2xl border border-white/[0.07] bg-[#0c0d0e]/[0.97] p-1.5 shadow-[0_18px_40px_-26px_rgb(0_0_0/0.9)] backdrop-blur-xl md:sticky md:top-[62px]">
        <div className="flex flex-wrap items-center gap-1.5">
          <ToolbarSearch
            value={query}
            onChange={(v) => reset(() => setQuery(v))}
            placeholder={`Search ${name}'s packs…`}
            className="basis-full @min-[560px]:basis-auto"
          />
          <ToolbarSelect
            label="Sort"
            value={sort}
            onChange={(v) => reset(() => setSort(v as Sort))}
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
          <KitChip on={type === "all"} onClick={() => reset(() => setType("all"))} label="All packs" count={rows.length} />
          <KitChip on={type === "scenepack"} onClick={() => reset(() => setType("scenepack"))} label="Scenepacks" count={counts.scenepack} />
          <KitChip on={type === "clippack"} onClick={() => reset(() => setType("clippack"))} label="Clip packs" count={counts.clippack} />
        </div>
      </div>

      {shown.length > 0 ? (
        <ul key={`${type}-${sort}`} className="cfs-swap mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {shown.map(({ p }) => (
            <li key={p.id}>
              <PackTicket p={p} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-6 rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center text-[14px] text-white/50">
          {rows.length === 0 ? `${name} has no packs on L4 yet.` : `No packs match “${query.trim()}”.`}
        </p>
      )}

      {results.length > visible && (
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={() => setVisible((v) => v + PAGE)}
            className="inline-flex h-10 items-center rounded-xl border border-white/12 px-5 text-[13px] text-white/80 transition-colors hover:border-white/25 hover:text-white"
          >
            Show more · {results.length - visible} left
          </button>
        </div>
      )}
    </div>
  );
}
