"use client";

import type { Creator } from "@/lib/catalog";
import { filterText } from "@/lib/text-match";
import { CreatorCard } from "./creator-bits";
import { KitChip } from "./kit";
import { ToolbarSearch, ToolbarSelect } from "./toolbar";
import { oneOf, useUrlState } from "./use-url-state";

const defaults = { q: "", role: "all", sort: "downloads" };

/** /creators: search + role chips + sort, phir cards ka grid (rank = downloads ke hisaab se) */
export function CreatorDirectory({ creators }: { creators: Creator[] }) {
  const { values, set } = useUrlState(defaults);
  const filter = oneOf(values.role, ["all", "team", "creator"], "all");
  const sort = oneOf(values.sort, ["downloads", "packs", "name"], "downloads");

  // Server se downloads ke hisaab se aate hain
  const ranked = creators;
  const rankOf = new Map(ranked.map((c, i) => [c.slug, i + 1]));

  const list = filterText(creators, values.q, (c) => c.name)
    .filter((c) => filter === "all" || (filter === "team") === (c.role !== "creator"))
    .sort((a, b) =>
      sort === "name"
        ? a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
        : sort === "packs"
          ? b.packs - a.packs
          : b.downloads - a.downloads,
    );

  return (
    <div className="shell">
      <div className="@container rounded-2xl border border-white/[0.07] bg-[#0c0d0e]/[0.97] p-1.5 backdrop-blur-xl">
        <div className="flex flex-wrap items-center gap-1.5">
          <ToolbarSearch value={values.q} onChange={(q) => set({ q })} placeholder="Search creators…" className="basis-full @min-[560px]:basis-auto" />
          <ToolbarSelect
            label="Sort"
            value={sort}
            onChange={(v) => set({ sort: v })}
            options={[
              ["downloads", "Most downloads"],
              ["packs", "Most packs"],
              ["name", "A – Z"],
            ]}
            className="flex flex-1 @min-[560px]:flex-none [&>select]:w-full"
          />
        </div>
        <div className="cfs-chips no-scrollbar mt-1.5 flex items-center gap-1 overflow-x-auto">
          <KitChip on={filter === "all"} onClick={() => set({ role: "all" })} label="Everyone" />
          <KitChip on={filter === "team"} onClick={() => set({ role: "team" })} label="L4 team" />
          <KitChip on={filter === "creator"} onClick={() => set({ role: "creator" })} label="Creators" />
        </div>
      </div>

      {list.length > 0 ? (
        <ul key={`${filter}-${sort}`} className="cfs-swap mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {list.map((c) => (
            <li key={c.slug}>
              <CreatorCard creator={c} rank={rankOf.get(c.slug)} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-6 rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center text-[14px] text-white/50">
          {values.q.trim() ? `No creator called “${values.q.trim()}”.` : "Nobody here yet."}
        </p>
      )}
    </div>
  );
}
