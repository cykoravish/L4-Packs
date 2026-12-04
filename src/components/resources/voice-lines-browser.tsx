"use client";

import Image from "next/image";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { getCategory, type CategoryId } from "@/lib/mock-data";
import { voiceLines, voiceLinesBySource } from "@/lib/mock-resources";
import { AudioRow } from "@/components/audio/audio-row";
import { FilterChip } from "@/components/browse/filter-chip";
import { EmptyState, SearchField } from "./search-field";

// Voice lines abhi sirf in categories se hain
const lineCategories: CategoryId[] = ["anime", "movie", "series", "game"];

/** /voice-lines: search + category chips, phir lines title-wise groups mein (chhote poster ke saath) */
export function VoiceLinesBrowser() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | CategoryId>("all");

  const q = query.trim().toLowerCase();
  const list = voiceLines.filter(
    (v) =>
      (category === "all" || v.category === category) &&
      (!q || `${v.title} ${v.character} ${v.sourceSlug.replace(/-/g, " ")}`.toLowerCase().includes(q)),
  );
  const groups = voiceLinesBySource(list);

  return (
    <div className="shell mt-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 sm:flex-wrap">
          <FilterChip active={category === "all"} count={voiceLines.length} onClick={() => setCategory("all")}>
            All
          </FilterChip>
          {lineCategories.map((c) => (
            <FilterChip
              key={c}
              active={category === c}
              count={voiceLines.filter((v) => v.category === c).length}
              onClick={() => setCategory(c)}
            >
              {getCategory(c).plural}
            </FilterChip>
          ))}
        </div>
        <SearchField value={query} onChange={setQuery} placeholder="Search a line, character or title…" />
      </div>

      <div className="mt-8 space-y-10">
        {groups.map(({ source, lines }) => (
          <section key={source.slug} aria-labelledby={`vl-${source.slug}`}>
            <div className="flex items-center justify-between gap-4">
              <h2 id={`vl-${source.slug}`} className="flex min-w-0 items-center gap-3">
                <span className="relative aspect-[2/3] w-9 shrink-0 overflow-hidden rounded-md ring-1 ring-white/10">
                  <Image src={source.poster} alt="" fill sizes="36px" quality={60} className="object-cover" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[17px] font-bold text-white">{source.title}</span>
                  <span className="block font-mono text-[11px] text-white/40">
                    {getCategory(source.category).label} · {lines.length} {lines.length === 1 ? "line" : "lines"}
                  </span>
                </span>
              </h2>
              <Link
                href={`/source/${source.slug}`}
                className="group inline-flex shrink-0 items-center gap-0.5 text-[13px] font-medium text-white/55 transition-colors hover:text-white"
              >
                Packs
                <ChevronRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" />
              </Link>
            </div>
            <div className="scroll-reveal mt-4 space-y-2">
              {lines.map((v) => (
                <AudioRow key={v.id} item={v} />
              ))}
            </div>
          </section>
        ))}
        {groups.length === 0 && <EmptyState>No voice lines match “{query}”.</EmptyState>}
      </div>
    </div>
  );
}
