"use client";

import { useState } from "react";
import { AudioWaveform, ChevronDown, Folder } from "lucide-react";
import { sfx, sfxFolders, type SfxFolder } from "@/lib/mock-resources";
import { AudioRow } from "@/components/audio/audio-row";
import { FilterChip } from "@/components/browse/filter-chip";
import { cn } from "@/lib/utils";
import { EmptyState, SearchField } from "./search-field";

const PREVIEW = 3;

/** /sfx: folder chips + search, phir har folder ka apna section (pehle 3 sounds, baaki "Show all" pe) */
export function SfxBrowser() {
  const [query, setQuery] = useState("");
  const [folder, setFolder] = useState<"all" | SfxFolder>("all");
  const [open, setOpen] = useState<Record<string, boolean>>({});

  const q = query.trim().toLowerCase();
  const matches = sfx.filter((s) => !q || s.title.toLowerCase().includes(q));
  const groups = sfxFolders
    .filter((f) => folder === "all" || f.id === folder)
    .map((f) => ({ ...f, items: matches.filter((s) => s.folder === f.id) }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="shell mt-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 sm:flex-wrap">
          <FilterChip active={folder === "all"} count={sfx.length} onClick={() => setFolder("all")}>
            All
          </FilterChip>
          {sfxFolders.map((f) => (
            <FilterChip
              key={f.id}
              active={folder === f.id}
              count={sfx.filter((s) => s.folder === f.id).length}
              onClick={() => setFolder(f.id)}
            >
              {f.label}
            </FilterChip>
          ))}
        </div>
        <SearchField value={query} onChange={setQuery} placeholder="Search sound effects…" />
      </div>

      <div className="mt-8 space-y-10">
        {groups.map((g) => {
          // search ya single folder ho toh sab dikhao, warna pehle PREVIEW items
          const expanded = open[g.id] || Boolean(q) || folder !== "all";
          const shown = expanded ? g.items : g.items.slice(0, PREVIEW);
          return (
            <section key={g.id} aria-labelledby={`sfx-${g.id}`}>
              <div className="flex items-center justify-between gap-4">
                <h2 id={`sfx-${g.id}`} className="flex items-center gap-2.5 text-[17px] font-bold text-white">
                  <span className="grid size-8 place-items-center rounded-lg bg-white/[0.05] text-accent-300 ring-1 ring-white/10">
                    <Folder className="size-4" />
                  </span>
                  {g.label}
                  <span className="font-mono text-[11px] font-normal text-white/35">{g.items.length}</span>
                </h2>
                {g.items.length > PREVIEW && !q && folder === "all" && (
                  <button
                    type="button"
                    onClick={() => setOpen((o) => ({ ...o, [g.id]: !o[g.id] }))}
                    className="inline-flex items-center gap-1 text-[13px] font-medium text-white/55 transition-colors hover:text-white"
                  >
                    {open[g.id] ? "Show less" : `Open folder (${g.items.length})`}
                    <ChevronDown className={cn("size-4 transition-transform duration-300", open[g.id] && "rotate-180")} />
                  </button>
                )}
              </div>
              <div className="scroll-reveal mt-4 space-y-2">
                {shown.map((s) => (
                  <AudioRow key={s.id} item={s} icon={<AudioWaveform className="size-5" />} />
                ))}
              </div>
            </section>
          );
        })}
        {groups.length === 0 && <EmptyState>No sound effects match “{query}”.</EmptyState>}
      </div>
    </div>
  );
}
