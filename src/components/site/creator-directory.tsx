"use client";

import { useState } from "react";
import { creators, type CreatorRole } from "@/lib/mock-creators";
import { CreatorCard, totalsFor } from "./creator-bits";
import { KitChip } from "./kit";
import { ToolbarSearch, ToolbarSelect } from "./toolbar";

type Sort = "downloads" | "packs" | "name";
type Filter = "all" | "team" | CreatorRole | "verified";

/** /creators: search + role chips + sort, phir cards ka grid (rank = downloads ke hisaab se) */
export function CreatorDirectory() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("downloads");

  const ranked = [...creators].sort((a, b) => totalsFor(b).downloads - totalsFor(a).downloads);
  const rankOf = new Map(ranked.map((c, i) => [c.slug, i + 1]));

  const q = query.trim().toLowerCase();
  const list = creators
    .filter(
      (c) =>
        (!q || c.name.toLowerCase().includes(q)) &&
        (filter === "all" ||
          (filter === "team" && c.role !== "creator") ||
          (filter === "creator" && c.role === "creator") ||
          (filter === "verified" && c.verified)),
    )
    .sort((a, b) =>
      sort === "name"
        ? a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
        : sort === "packs"
          ? totalsFor(b).packs - totalsFor(a).packs
          : totalsFor(b).downloads - totalsFor(a).downloads,
    );

  return (
    <div className="shell">
      <div className="@container rounded-2xl border border-white/[0.07] bg-[#0c0d0e]/[0.97] p-1.5 backdrop-blur-xl">
        <div className="flex flex-wrap items-center gap-1.5">
          <ToolbarSearch value={query} onChange={setQuery} placeholder="Search creators…" className="basis-full @min-[560px]:basis-auto" />
          <ToolbarSelect
            label="Sort"
            value={sort}
            onChange={(v) => setSort(v as Sort)}
            options={[
              ["downloads", "Most downloads"],
              ["packs", "Most packs"],
              ["name", "A – Z"],
            ]}
            className="flex flex-1 @min-[560px]:flex-none [&>select]:w-full"
          />
        </div>
        <div className="cfs-chips no-scrollbar mt-1.5 flex items-center gap-1 overflow-x-auto">
          <KitChip on={filter === "all"} onClick={() => setFilter("all")} label="Everyone" />
          <KitChip on={filter === "team"} onClick={() => setFilter("team")} label="L4 team" />
          <KitChip on={filter === "creator"} onClick={() => setFilter("creator")} label="Creators" />
          <KitChip on={filter === "verified"} onClick={() => setFilter("verified")} label="Verified" />
        </div>
      </div>

      {list.length > 0 ? (
        <ul key={`${filter}-${sort}`} className="cfs-swap mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {list.map((c) => (
            <li key={c.slug}>
              <CreatorCard creator={c} rank={rankOf.get(c.slug)} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-6 rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center text-[14px] text-white/50">
          No creator called “{query.trim()}”.
        </p>
      )}
    </div>
  );
}
