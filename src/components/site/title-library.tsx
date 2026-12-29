"use client";

import { PosterCard } from "@/components/ui/poster-card";
import { packTypes, type PackType, type Source } from "@/lib/catalog";
import { filterText } from "@/lib/text-match";
import { cn, countOf } from "@/lib/utils";
import { ClearFilters, EmptyList, ShowMore } from "./empty-list";
import { KitChip, KitToolbar } from "./kit";
import { ToolbarSearch, ToolbarSelect } from "./toolbar";
import { oneOf, pageOf, useUrlState } from "./use-url-state";

const PAGE = 24;
type Sort = "downloads" | "week" | "packs" | "newest" | "az";
const sortLabels: [Sort, string][] = [
  ["downloads", "Most downloaded"],
  ["week", "Top this week"],
  ["packs", "Most packs"],
  ["newest", "Newest release"],
  ["az", "A–Z"],
];
const sorters: Record<Sort, (a: Source, b: Source) => number> = {
  downloads: (a, b) => b.downloads - a.downloads,
  week: (a, b) => b.week - a.week || b.downloads - a.downloads,
  packs: (a, b) => b.packs - a.packs,
  newest: (a, b) => (b.year ?? 0) - (a.year ?? 0),
  az: (a, b) => a.title.localeCompare(b.title),
};
const sel = "flex flex-1 sm:flex-none [&>select]:w-full";

/** Saal → daur ("2020s", "2010s", "2000s", baaki "Older") */
const eraOf = (year: number | null) => (!year ? "Unknown" : year >= 2000 ? `${Math.floor(year / 10) * 10}s` : "Older");
/** Nayi decades pehle, phir "Older", aakhir mein "Unknown" */
const eraRank = (e: string) => (e === "Unknown" ? 2 : e === "Older" ? 1 : 0);

const defaults = { q: "", type: "all", genre: "all", era: "all", sort: "downloads", page: "1" };

/**
 * Category page ke titles: search (title ya character, "gojo" → Jujutsu Kaisen), genre, daur, sort, pack type; neeche posters.
 * Sab URL mein. `people`: asli log (streamers, actors), unpe saal ka filter nahi.
 */
export function TitleLibrary({ sources, searchPlaceholder, people = false }: { sources: Source[]; searchPlaceholder: string; people?: boolean }) {
  const { values, set, active, clear } = useUrlState(defaults);

  // Sirf wahi options jinke titles hain
  const eras = people ? [] : [...new Set(sources.map((s) => eraOf(s.year)))].sort((a, b) => eraRank(a) - eraRank(b) || b.localeCompare(a));
  const genres = [...new Set(sources.flatMap((s) => s.genres))].sort();
  const types = packTypes.filter(([t]) => sources.some((s) => s.types.includes(t)));
  const era = oneOf(values.era, eras, "all");
  const genre = oneOf(values.genre, genres, "all");
  const type = oneOf(values.type, types.map(([t]) => t), "all" as PackType | "all");
  const sort = oneOf(values.sort, sortLabels.map(([s]) => s), "downloads");
  const limit = PAGE * pageOf(values.page);

  const q = values.q.trim();
  // Title ka naam pehle; na mile toh characters mein (dono ek saath jodo toh lambi list mein sab kuch milne lagta)
  const byTitle = filterText(sources, q, (s) => s.title);
  const names = q ? new Set(filterText([...new Set(sources.flatMap((s) => s.characters))], q, (c) => c)) : null;
  const results = sources
    .filter((s) => !names || byTitle.includes(s) || s.characters.some((c) => names.has(c)))
    .filter((s) => (era === "all" || eraOf(s.year) === era) && (genre === "all" || s.genres.includes(genre)) && (type === "all" || s.types.includes(type)))
    .sort(sorters[sort]);

  // Khaali category: dhoondhne ko kuch hai hi nahi, search box bhi nahi
  if (!sources.length) return <EmptyList title="No packs here yet" query="" browse />;

  return (
    <div>
      <KitToolbar
        search={<ToolbarSearch value={values.q} onChange={(v) => set({ q: v })} placeholder={searchPlaceholder} className="max-md:basis-full" />}
        controls={
          <>
            {genres.length > 1 && (
              <ToolbarSelect label="Genre" value={genre} onChange={(v) => set({ genre: v })} options={[["all", "All genres"], ...genres.map((g) => [g, g] as [string, string])]} className={cn(sel, genre !== "all" && "ring-accent-400/50")} />
            )}
            {eras.length > 1 && (
              <ToolbarSelect label="Release" value={era} onChange={(v) => set({ era: v })} options={[["all", "All years"], ...eras.map((e) => [e, e] as [string, string])]} className={cn(sel, era !== "all" && "ring-accent-400/50")} />
            )}
            <ToolbarSelect label="Sort" value={sort} onChange={(v) => set({ sort: v })} options={sortLabels} className={sel} />
            <span aria-live="polite" className="px-2 text-[12.5px] whitespace-nowrap text-white/55 max-md:hidden">
              {countOf(results.length, "title")}
            </span>
          </>
        }
        chips={
          (types.length > 1 || active > 0) && (
            <>
              <KitChip on={type === "all"} onClick={() => set({ type: "all" })} label="All titles" />
              {types.map(([t, label]) => (
                <KitChip key={t} on={type === t} onClick={() => set({ type: t })} label={`With ${label}`} />
              ))}
              {active > 0 && <ClearFilters count={active} onClear={clear} />}
            </>
          )
        }
      />

      {results.length > 0 ? (
        <div className="poster-grid mt-6">
          {results.slice(0, limit).map((s) => (
            <PosterCard key={s.slug} source={s} fluid showCategory={false} />
          ))}
        </div>
      ) : (
        <EmptyList title={q ? `Nothing for “${q}” yet` : "No titles match these filters"} query={q} onClear={active ? clear : undefined} />
      )}
      <ShowMore left={results.length - limit} onMore={() => set({ page: String(limit / PAGE + 1) })} />
    </div>
  );
}
