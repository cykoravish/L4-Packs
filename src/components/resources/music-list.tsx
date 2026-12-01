"use client";

import { useState } from "react";
import { Info } from "lucide-react";
import { music, musicKinds, type MusicKind } from "@/lib/mock-resources";
import { agoToHours } from "@/lib/mock-data";
import { AudioRow } from "@/components/audio/audio-row";
import { FilterChip, FilterLabel } from "@/components/browse/filter-chip";
import { EmptyState, SearchField } from "./search-field";

const sorts = {
  trending: { label: "Trending", fn: (a: (typeof music)[number], b: (typeof music)[number]) => b.downloads - a.downloads },
  newest: { label: "Newest", fn: (a: (typeof music)[number], b: (typeof music)[number]) => agoToHours(a.ago) - agoToHours(b.ago) },
  az: { label: "A–Z", fn: (a: (typeof music)[number], b: (typeof music)[number]) => a.title.localeCompare(b.title) },
};

/** /music: search + genre chips (count ke saath) + sort, phir tracks ki list */
export function MusicList() {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<"all" | MusicKind>("all");
  const [sort, setSort] = useState<keyof typeof sorts>("trending");

  const q = query.trim().toLowerCase();
  const counts = Object.fromEntries(musicKinds.map((k) => [k.id, music.filter((m) => m.kind === k.id).length]));
  const list = music
    .filter((m) => (kind === "all" || m.kind === kind) && (!q || `${m.title} ${m.subtitle}`.toLowerCase().includes(q)))
    .sort(sorts[sort].fn);

  return (
    <div className="shell mt-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-3">
          <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 sm:flex-wrap">
            <FilterChip active={kind === "all"} count={music.length} onClick={() => setKind("all")}>
              All
            </FilterChip>
            {musicKinds.map((k) => (
              <FilterChip key={k.id} active={kind === k.id} count={counts[k.id]} onClick={() => setKind(k.id)}>
                {k.label}
              </FilterChip>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <FilterLabel>Sort</FilterLabel>
            {Object.entries(sorts).map(([id, s]) => (
              <FilterChip key={id} active={sort === id} onClick={() => setSort(id as keyof typeof sorts)}>
                {s.label}
              </FilterChip>
            ))}
          </div>
        </div>
        <SearchField value={query} onChange={setQuery} placeholder="Search tracks or artists…" />
      </div>

      <p className="mt-6 flex items-center gap-2.5 rounded-2xl border border-accent-400/20 bg-accent-400/[0.05] px-4 py-3 text-[13px] text-white/75">
        <Info className="size-4 shrink-0 text-accent-300" />
        Don&apos;t forget to credit the audio creators in your edits.
      </p>

      <div className="scroll-reveal mt-4 space-y-2">
        {list.map((m) => (
          <AudioRow key={m.id} item={m} />
        ))}
        {list.length === 0 && <EmptyState>No tracks match “{query}”.</EmptyState>}
      </div>
    </div>
  );
}
