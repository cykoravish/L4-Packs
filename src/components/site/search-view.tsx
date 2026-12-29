"use client";

import Image from "next/image";
import { useDeferredValue } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Download, MessageSquarePlus, Search, TrendingUp, X } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { PosterCard } from "@/components/ui/poster-card";
import type { CharacterEntry, Pack, Source } from "@/lib/catalog";
import { onlySimilar, searchCharacterEntries, searchPacks, searchTitles } from "@/lib/search";
import { cn, formatCount, formatGb } from "@/lib/utils";
import { CfHeading, CharacterCard } from "./cf";
import { CategoryNav } from "./category-nav";
import { cropFor, rowTitle } from "./pack-bits";
import { useSearchIndex } from "./search-index";
import { oneOf, pageOf, useUrlState } from "./use-url-state";

/** Khaali query wala hissa server se aata hai (index aane ka intezaar nahi) */
export type SearchDiscover = { weekly: boolean; popular: string[]; characters: CharacterEntry[]; titles: Source[] };

type Tab = "all" | "characters" | "titles" | "packs";
const tabLabels: [Tab, string][] = [
  ["all", "All"],
  ["characters", "Characters"],
  ["titles", "Titles"],
  ["packs", "Packs"],
];
/** "All" tab mein har group ke kitne; apne tab mein itne ek baar mein ("Show more" se aur) */
const preview: Record<Exclude<Tab, "all">, number> = { characters: 6, titles: 6, packs: 8 };
const PAGE = 24;
const defaults = { q: "", tab: "all", page: "1" };

/** Full search page (/search?q=…). Likhte hi results badalte hain; URL thodi der baad update hota hai (share-able). */
export function SearchView({ discover }: { discover: SearchDiscover }) {
  const urlQuery = useSearchParams().get("q") ?? "";
  const { values, set } = useUrlState(defaults);
  const input = values.q;

  const q = useDeferredValue(input.trim().toLowerCase());
  const rawTab = oneOf(values.tab, tabLabels.map(([t]) => t), "all");
  const setTab = (tab: Tab) => set({ tab });
  const limit = PAGE * pageOf(values.page);
  const more = () => set({ page: String(limit / PAGE + 1) });

  // Index pehle se aa jaata hai (page khulte hi), toh likhne tak tayyar
  const index = useSearchIndex();
  const characters = q && index ? searchCharacterEntries(index, q) : [];
  const titles = q && index ? searchTitles(index, q) : [];
  const packs = q && index ? searchPacks(index, q) : [];
  const counts: Record<Tab, number> = { all: characters.length + titles.length + packs.length, characters: characters.length, titles: titles.length, packs: packs.length };
  // Jis tab mein ab kuch nahi, woh "All" pe gir jaata hai
  const tab = counts[rawTab] ? rawTab : "all";
  const take = (group: Exclude<Tab, "all">) => (tab === "all" ? preview[group] : limit);
  const shows = (group: Exclude<Tab, "all">) => (tab === "all" || tab === group) && counts[group] > 0;

  // Kam results (jaise 1 character + 1 title): dono groups lg pe ek hi row mein, warna har group
  // mein ek akela card aur right side khaali (QA, 13 Dec). Card size 6-column grid jaisa hi rehta hai.
  const shownChars = shows("characters") ? Math.min(characters.length, take("characters")) : 0;
  const shownTitles = shows("titles") ? Math.min(titles.length, take("titles")) : 0;
  const sideBySide = tab === "all" && shownChars > 0 && shownTitles > 0 && shownChars + shownTitles <= 6;
  const gridCols = (n: number) => (sideBySide ? { className: "lg:grid-cols-[repeat(var(--n),minmax(0,1fr))]", style: { ["--n" as string]: n } } : { className: "lg:grid-cols-6" });

  const pick = (term: string) => set({ q: term, tab: "all" });
  // Seedha kuch nahi mila, milti-julti spelling mili ("captn america")
  const similar = q !== "" && index !== null && counts.all > 0 && onlySimilar(index, q);

  return (
    // pt-14: fixed header ki jagah
    <div className="pt-14">
      {/* -------- Search box -------- */}
      <header className="shell pt-10 sm:pt-16">
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="cfh-in font-display text-[clamp(2rem,4.5vw,3.2rem)] leading-[0.98] font-extrabold tracking-[-0.04em] text-balance">
            {q ? (
              <>
                Results for <span className="text-accent-300">“{input.trim()}”</span>
              </>
            ) : (
              "Find any character"
            )}
          </h1>
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              (e.currentTarget.querySelector("input") as HTMLInputElement | null)?.blur();
            }}
            className="cf-search cfh-in mt-7 flex h-14 items-center gap-3 rounded-2xl border border-white/12 bg-[#111213] pr-2 pl-5 text-left transition-shadow [animation-delay:80ms] sm:h-16"
          >
            <Search className="size-5 shrink-0 text-accent-300" />
            <label htmlFor="search-page-input" className="sr-only">
              Search characters, titles and packs
            </label>
            <input
              id="search-page-input"
              type="search"
              value={input}
              onChange={(e) => set({ q: e.target.value })}
              maxLength={100}
              placeholder="Characters, titles, packs…"
              autoFocus={!urlQuery}
              autoComplete="off"
              className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-white outline-none placeholder:text-white/35 sm:text-[17px] [&::-webkit-search-cancel-button]:hidden"
            />
            {input && (
              <button type="button" onClick={() => pick("")} aria-label="Clear search" className="grid size-10 shrink-0 place-items-center rounded-xl text-white/50 hover:bg-white/[0.06] hover:text-white">
                <X className="size-4" />
              </button>
            )}
          </form>
          {!q && discover.popular.length > 0 && (
            <div className="cfh-in mt-5 flex flex-wrap items-center justify-center gap-1.5 [animation-delay:140ms]">
              <span className="mr-1 inline-flex items-center gap-1.5 font-mono text-[10.5px] tracking-[0.14em] text-white/40 uppercase">
                <TrendingUp className="size-3.5 text-accent-300" /> Popular
              </span>
              {discover.popular.slice(0, 6).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => pick(t)}
                  className="h-8 rounded-lg bg-white/[0.04] px-3 text-[12.5px] text-white/70 ring-1 ring-white/[0.07] transition-colors hover:bg-accent-400/15 hover:text-white"
                >
                  {t}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      {!q ? (
        <Discover data={discover} />
      ) : !index ? (
        <p className="shell mt-12 text-center text-[14px] text-white/45">Searching…</p>
      ) : counts.all === 0 ? (
        <NoResults query={input.trim()} popular={discover.popular} onPick={pick} />
      ) : (
        <div className="shell mt-10">
          {similar && (
            <p className="mb-5 text-center text-[13.5px] text-white/60">
              No exact match, these are the closest. Not what you need?{" "}
              <Link href={`/request?q=${encodeURIComponent(input.trim())}`} className="text-accent-300 underline-offset-2 hover:underline">
                Request it
              </Link>
            </p>
          )}
          {/* -------- Tabs (count ke saath), scroll pe header ke neeche chipke -------- */}
          <div className="z-30 flex justify-center md:sticky md:top-[62px]">
            <div role="tablist" aria-label="Result type" className="cfs-chips no-scrollbar max-w-full overflow-x-auto rounded-2xl border border-white/[0.07] bg-[#0c0d0e]/[0.97] p-1 shadow-[0_18px_40px_-26px_rgb(0_0_0/0.9)] backdrop-blur-xl">
              <div className="flex w-max gap-1">
                {tabLabels.map(([t, label]) => (
                  <button
                    key={t}
                    role="tab"
                    type="button"
                    aria-selected={tab === t}
                    disabled={counts[t] === 0}
                    onClick={() => setTab(t)}
                    className={cn(
                      "inline-flex h-9 items-center gap-2 rounded-xl px-3.5 text-[13px] whitespace-nowrap transition-colors disabled:opacity-35",
                      tab === t ? "bg-accent-400 font-semibold text-on-accent" : "text-white/65 hover:bg-white/[0.04] hover:text-white",
                    )}
                  >
                    {label}
                    <span className={cn("font-mono text-[10.5px]", tab === t ? "text-on-accent/60" : "text-white/35")}>{counts[t]}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* sideBySide (lg): characters | titles | packs ek hi row mein */}
          <div className={cn("mt-10 space-y-14", sideBySide && "lg:flex lg:items-start lg:gap-4 lg:space-y-0")}>
            {shows("characters") && (
              <Group title="Characters" count={characters.length} grow={sideBySide ? shownChars : undefined} onAll={tab === "all" && characters.length > preview.characters ? () => setTab("characters") : undefined}>
                <ol className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4", gridCols(shownChars).className)} style={gridCols(shownChars).style}>
                  {characters.slice(0, take("characters")).map((c) => (
                    <li key={c.key}>
                      <CharacterCard c={c} />
                    </li>
                  ))}
                </ol>
                {tab === "characters" && <More left={characters.length - limit} onMore={more} />}
              </Group>
            )}

            {shows("titles") && (
              <Group title="Titles" count={titles.length} grow={sideBySide ? shownTitles : undefined} onAll={tab === "all" && titles.length > preview.titles ? () => setTab("titles") : undefined}>
                <div className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4", gridCols(shownTitles).className)} style={gridCols(shownTitles).style}>
                  {titles.slice(0, take("titles")).map((s) => (
                    <PosterCard key={s.slug} source={s} fluid />
                  ))}
                </div>
                {tab === "titles" && <More left={titles.length - limit} onMore={more} />}
              </Group>
            )}

            {shows("packs") && (
              <Group title="Packs" count={packs.length} fill={sideBySide} onAll={tab === "all" && packs.length > preview.packs ? () => setTab("packs") : undefined}>
                <ul className="divide-y divide-white/[0.05] rounded-2xl border border-white/[0.07] bg-white/[0.015] p-1.5">
                  {packs.slice(0, take("packs")).map((p, i) => (
                    <PackLine key={p.id} p={p} order={Math.min(i, 14)} />
                  ))}
                </ul>
                {tab === "packs" && <More left={packs.length - limit} onMore={more} />}
              </Group>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- Pieces ---------------- */

/** grow: side-by-side row mein group kitne cards jitna chauda ho. fill: row ki bachi jagah le */
function Group({ title, count, grow, fill, onAll, children }: { title: string; count: number; grow?: number; fill?: boolean; onAll?: () => void; children: React.ReactNode }) {
  return (
    <section
      aria-label={title}
      // lg: n cards = 6-column grid ke n columns jitna chauda (gap-4 = 1rem), taaki card size same rahe. fill = bachi jagah
      className={cn("min-w-0", !!grow && "lg:w-(--group-w) lg:flex-none", fill && "lg:ml-4 lg:flex-1")}
      style={grow ? { ["--group-w" as string]: `calc((100% - 5rem) / 6 * ${grow} + ${grow - 1}rem)` } : undefined}
    >
      <div className="mb-5 flex items-end justify-between gap-4">
        <h2 className="font-display text-[1.4rem] leading-none font-bold tracking-[-0.025em]">
          {title} <span className="ml-1 font-mono text-[12px] font-normal tracking-normal text-white/35">{count}</span>
        </h2>
        {onAll && (
          <button
            type="button"
            onClick={() => {
              onAll();
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 px-3 text-[12.5px] text-white/70 transition-colors hover:border-white/25 hover:text-white"
          >
            See all {count} <ArrowRight className="size-3.5" />
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

function More({ left, onMore }: { left: number; onMore: () => void }) {
  if (left <= 0) return null;
  return (
    <div className="mt-8 flex justify-center">
      <button
        type="button"
        onClick={onMore}
        className="inline-flex h-10 items-center gap-2.5 rounded-xl border border-white/12 px-5 text-[13px] font-medium text-white/85 transition-colors hover:border-accent-400/50 hover:text-white"
      >
        Show more <span className="font-mono text-[11px] text-white/40">{left} left</span>
      </button>
    </div>
  );
}

/** Ek pack, source page ki row jaisa compact: thumbnail, character + type, specs, Download */
function PackLine({ p, order }: { p: Pack; order: number }) {
  return (
    <li className="cfs-row cfs-row-in group/row relative grid grid-cols-[84px_minmax(0,1fr)_auto] items-center gap-x-3 rounded-lg px-1.5 py-1.5 sm:grid-cols-[104px_minmax(0,1fr)_auto]" style={{ ["--i" as string]: order }}>
      <Link href={`/pack/${p.id}`} prefetch={false} tabIndex={-1} aria-hidden suppressHydrationWarning className="img-skeleton relative aspect-video w-full overflow-hidden rounded-md bg-ink-800 ring-1 ring-white/[0.07]">
        <Image src={p.thumb} alt="" fill sizes="112px" className="scale-[1.35] object-cover transition-transform duration-700 ease-(--ease-out-expo) group-hover/row:scale-[1.45]" style={{ objectPosition: cropFor(p.id) }} />
        <span className="absolute right-0.5 bottom-0.5 rounded-sm bg-black/70 px-1 font-mono text-[9px] leading-[1.5] text-white/90">{p.duration}</span>
      </Link>
      <div className="min-w-0">
        <p className="truncate text-[13.5px] leading-tight font-semibold text-white">
          <Link href={`/pack/${p.id}`} prefetch={false} className="underline-offset-2 transition-colors hover:text-accent-200 hover:underline">
            {p.character} <span className="font-normal text-white/50">· {rowTitle(p)}</span>
          </Link>
        </p>
        <p className="mt-1 truncate font-mono text-[10.5px] leading-snug whitespace-nowrap text-white/50">
          <span className="text-white/70">{p.sourceTitle}</span> · <span className="font-semibold text-accent-300">{p.quality}</span>{p.fps ? ` · ${p.fps} fps` : ""} · {formatGb(p.sizeGb)}
          <span className="max-sm:hidden"> · ↓ {formatCount(p.downloads)}</span>
        </p>
      </div>
      <Link
        href={`/download/${p.id}`}
        prefetch={false}
        aria-label={`Download ${p.character} ${rowTitle(p)}`}
        className="relative z-10 inline-flex h-9 items-center gap-1.5 rounded-xl bg-white/[0.05] px-2.5 text-[12.5px] font-medium text-white/85 ring-1 ring-white/[0.08] transition-colors hover:bg-accent-400 hover:text-on-accent hover:ring-accent-400 sm:px-3.5"
      >
        <Download className="size-4" /> <span className="max-sm:hidden">Download</span>
      </Link>
    </li>
  );
}

/** Khaali query: trending characters, categories, trending titles */
function Discover({ data }: { data: SearchDiscover }) {
  return (
    <div className="mt-16 space-y-16">
      {data.characters.length > 0 && (
      <section className="shell">
        <CfHeading title={data.weekly ? "Trending characters" : "Top characters"} text={data.weekly ? "Who editors are downloading this week." : "The most downloaded characters so far."} href="/trending" />
        <ol className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
          {data.characters.map((c, i) => (
            <li key={c.key}>
              <CharacterCard c={c} rank={i + 1} weekly={data.weekly} />
            </li>
          ))}
        </ol>
      </section>
      )}
      <section className="shell">
        <CfHeading title="Browse by category" text="Or jump straight into a category." />
        <div className="mt-6">
          <CategoryNav />
        </div>
      </section>
      {data.titles.length > 0 && (
      <section className="shell">
        <CfHeading title="Trending titles" text="The most downloaded titles right now." />
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
          {data.titles.map((s) => (
            <PosterCard key={s.slug} source={s} fluid />
          ))}
        </div>
      </section>
      )}
    </div>
  );
}

function NoResults({ query, popular, onPick }: { query: string; popular: string[]; onPick: (t: string) => void }) {
  return (
    <div className="shell mt-12">
      <div className="mx-auto flex max-w-xl flex-col items-center rounded-2xl border border-dashed border-white/10 px-6 py-14 text-center">
        <p className="font-display text-[20px] font-bold text-white">Nothing for “{query}” yet</p>
        <p className="mt-2 text-[14px] text-white/50">Check the spelling, or request it and we&apos;ll put it in the next drop.</p>
        <Link
          href={`/request?q=${encodeURIComponent(query)}`}
          className="mt-6 inline-flex h-10 items-center gap-1.5 rounded-xl bg-accent-400 px-5 text-[13px] font-semibold text-on-accent"
        >
          <MessageSquarePlus className="size-4" /> Request “{query}”
        </Link>
        {popular.length > 0 && (
          <>
        <p className="mt-8 font-mono text-[10.5px] tracking-[0.14em] text-white/40 uppercase">Or try</p>
        <div className="mt-3 flex flex-wrap justify-center gap-1.5">
          {popular.slice(0, 5).map((t) => (
            <button key={t} type="button" onClick={() => onPick(t)} className="h-8 rounded-lg bg-white/[0.04] px-3 text-[12.5px] text-white/70 ring-1 ring-white/[0.07] hover:text-white">
              {t}
            </button>
          ))}
        </div>
          </>
        )}
      </div>
    </div>
  );
}
