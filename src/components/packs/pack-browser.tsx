"use client";

import { IntentLink as Link } from "@/components/ui/intent-link";
import { useState } from "react";
import { Search, User, X } from "lucide-react";
import { characterSlug, type Pack, type PackType } from "@/lib/mock-data";
import { FilterChip, FilterLabel } from "@/components/browse/filter-chip";
import { PackRow } from "./pack-row";

const CHARACTER_PREVIEW = 8;

/** "S2 EP5" → "S2", "Chapter 3" → "Chapter 3" (season filter groups episodes together) */
const seasonOf = (p: Pack) => p.season?.split(" EP")[0];

const countBy = <T,>(list: T[], key: (item: T) => string | undefined) =>
  list.reduce<Record<string, number>>((acc, item) => {
    const k = key(item);
    if (k) acc[k] = (acc[k] ?? 0) + 1;
    return acc;
  }, {});

type PackBrowserProps = {
  packs: Pack[];
  /** Character order for the groups (the title's main cast first) */
  characters: string[];
  sourceTitle: string;
  /** "Characters", ya asli logon ke liye "Roles" / "Moments" */
  groupLabel?: string;
};

/**
 * Source-page pack list like editpacks: search + type / season / character filters,
 * then packs grouped under each character (each group has an #c-<slug> anchor for deep links).
 */
export function PackBrowser({ packs, characters, sourceTitle, groupLabel = "Characters" }: PackBrowserProps) {
  // chip row label ke liye "Characters" → "Character"
  const groupOne = groupLabel.replace(/s$/, "");
  const [query, setQuery] = useState("");
  const [type, setType] = useState<"all" | PackType>("all");
  const [season, setSeason] = useState("all");
  const [character, setCharacter] = useState("all");
  const [allCharacters, setAllCharacters] = useState(false);

  const typeCounts = countBy(packs, (p) => p.type);
  const seasonCounts = countBy(packs, seasonOf);
  const characterCounts = countBy(packs, (p) => p.character);
  const seasons = Object.keys(seasonCounts).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const castWithPacks = characters.filter((c) => characterCounts[c]);
  const castShown = allCharacters ? castWithPacks : castWithPacks.slice(0, CHARACTER_PREVIEW);

  const q = query.trim().toLowerCase();
  const filtered = packs.filter(
    (p) =>
      (type === "all" || p.type === type) &&
      (season === "all" || seasonOf(p) === season) &&
      (character === "all" || p.character === character) &&
      (!q || `${p.character} ${p.description} ${p.season ?? ""}`.toLowerCase().includes(q)),
  );
  const groups = castWithPacks
    .map((name) => ({ name, items: filtered.filter((p) => p.character === name) }))
    .filter((g) => g.items.length);

  const reset = () => {
    setQuery("");
    setType("all");
    setSeason("all");
    setCharacter("all");
  };

  return (
    <div>
      {/* Filters */}
      <div className="space-y-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3 sm:p-4">
        <label className="flex h-10 items-center gap-2.5 rounded-full border border-white/10 bg-ink-950/50 pr-1.5 pl-4 transition-colors focus-within:border-accent-400/50">
          <Search className="size-4 shrink-0 text-white/45" />
          <span className="sr-only">Search packs</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${sourceTitle} packs…`}
            className="h-full min-w-0 flex-1 bg-transparent text-[13.5px] text-white outline-none placeholder:text-white/35 [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="grid size-7 place-items-center rounded-full text-white/50 hover:bg-white/[0.06] hover:text-white"
              aria-label="Clear search"
            >
              <X className="size-3.5" />
            </button>
          )}
        </label>

        <ChipRow label="Type">
          <FilterChip active={type === "all"} count={packs.length} onClick={() => setType("all")}>
            All
          </FilterChip>
          <FilterChip active={type === "scenepack"} count={typeCounts.scenepack ?? 0} onClick={() => setType("scenepack")}>
            Scenepacks
          </FilterChip>
          <FilterChip active={type === "clippack"} count={typeCounts.clippack ?? 0} onClick={() => setType("clippack")}>
            Clips
          </FilterChip>
        </ChipRow>

        {seasons.length > 1 && (
          <ChipRow label="Season">
            <FilterChip active={season === "all"} onClick={() => setSeason("all")}>
              All
            </FilterChip>
            {seasons.map((s) => (
              <FilterChip key={s} active={season === s} count={seasonCounts[s]} onClick={() => setSeason(s)}>
                {s}
              </FilterChip>
            ))}
          </ChipRow>
        )}

        <ChipRow label={groupOne}>
          <FilterChip active={character === "all"} onClick={() => setCharacter("all")}>
            All {groupLabel.toLowerCase()}
          </FilterChip>
          {castShown.map((c) => (
            <FilterChip key={c} active={character === c} count={characterCounts[c]} onClick={() => setCharacter(c)}>
              {c}
            </FilterChip>
          ))}
          {castWithPacks.length > CHARACTER_PREVIEW && (
            <button
              type="button"
              onClick={() => setAllCharacters((v) => !v)}
              className="h-8 shrink-0 rounded-full px-3 text-[12.5px] font-medium text-accent-300 hover:text-accent-200"
            >
              {allCharacters ? "Show less" : `+${castWithPacks.length - CHARACTER_PREVIEW} more`}
            </button>
          )}
        </ChipRow>
      </div>

      {/* Grouped list */}
      <div className="mt-8 space-y-9">
        {groups.map((g) => (
          <section key={g.name} id={`c-${characterSlug(g.name)}`} aria-label={`${g.name} packs`} className="scroll-mt-28">
            <h2 className="mb-3 flex items-center gap-2.5 text-[16px] font-semibold text-white">
              <span className="grid size-7 place-items-center rounded-full bg-white/[0.05] text-white/60 ring-1 ring-white/10">
                <User className="size-3.5" />
              </span>
              {g.name}
              <span className="font-mono text-[11px] font-normal text-white/35">{g.items.length}</span>
            </h2>
            <div className="scroll-reveal space-y-2">
              {g.items.map((p) => (
                <PackRow key={p.id} pack={p} />
              ))}
            </div>
          </section>
        ))}

        {groups.length === 0 && (
          <div className="rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center">
            <p className="font-display text-[18px] font-bold text-white">No packs match these filters</p>
            <p className="mt-1.5 text-[13.5px] text-(--subtle)">Try another filter, or request what you need.</p>
            <div className="mt-5 flex justify-center gap-2">
              <button
                type="button"
                onClick={reset}
                className="inline-flex h-10 items-center rounded-full border border-white/12 px-5 text-[13px] font-medium text-white/85 hover:border-white/25"
              >
                Clear filters
              </button>
              <Link
                href={`/request?q=${encodeURIComponent(query || sourceTitle)}`}
                className="inline-flex h-10 items-center rounded-full bg-accent-gradient px-5 text-[13px] font-semibold text-on-accent"
              >
                Request a pack
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ChipRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
      <FilterLabel>{label}</FilterLabel>
      {/* phones: one scrollable line instead of a tall wrap */}
      <div className="no-scrollbar -mx-3 flex min-w-0 flex-1 gap-2 overflow-x-auto px-3 sm:mx-0 sm:flex-wrap sm:px-0">
        {children}
      </div>
    </div>
  );
}
