"use client";

import Image from "next/image";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ChevronRight, Search, TrendingUp, User, X } from "lucide-react";
import { findPack, findSource, trending, trendingSearches } from "@/lib/mock-data";
import { searchCharacters, searchPacks, searchTitles, type SearchResult } from "@/lib/search";
import { PosterCard } from "@/components/ui/poster-card";
import { PackRow } from "@/components/packs/pack-row";
import { cn } from "@/lib/utils";

const tabs = ["all", "titles", "characters", "packs"] as const;
type Tab = (typeof tabs)[number];
const PACKS_PAGE = 20;

/** Full search results page (/search?q=…). The query lives in the URL so results are shareable. */
export function SearchResults() {
  const urlQuery = useSearchParams().get("q") ?? "";
  // remount on a new query (e.g. a search from the palette while already here) so the input and tab reset
  return <ResultsView key={urlQuery} urlQuery={urlQuery} />;
}

function ResultsView({ urlQuery }: { urlQuery: string }) {
  const router = useRouter();
  const pathname = usePathname();

  const [input, setInput] = useState(urlQuery);
  const [tab, setTab] = useState<Tab>("all");
  const [packLimit, setPackLimit] = useState(PACKS_PAGE);

  const q = urlQuery.trim();
  const titles = q ? searchTitles(q) : [];
  const characters = searchCharacters(q);
  const packResults = searchPacks(q);
  const counts: Record<Tab, number> = {
    all: titles.length + characters.length + packResults.length,
    titles: titles.length,
    characters: characters.length,
    packs: packResults.length,
  };

  const submit = (value: string) => {
    const next = value.trim();
    setTab("all");
    setPackLimit(PACKS_PAGE);
    router.replace(next ? `${pathname}?q=${encodeURIComponent(next)}` : pathname, { scroll: false });
  };

  const sourcesOf = (results: SearchResult[]) =>
    results.map((r) => findSource(r.href.replace("/source/", ""))).filter((s) => s !== undefined);
  const packsOf = (results: SearchResult[]) =>
    results.map((r) => findPack(r.id.slice(2))).filter((p) => p !== undefined);

  return (
    <section className="shell" aria-labelledby="search-title">
      <h1 id="search-title" className="sr-only">
        Search
      </h1>

      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          submit(input);
        }}
        className="mx-auto flex h-14 max-w-3xl items-center gap-3 rounded-full border border-white/12 bg-white/[0.03] pr-2 pl-5 transition-colors focus-within:border-accent-400/50"
      >
        <Search className="size-5 shrink-0 text-accent-300" />
        <label htmlFor="search-page-input" className="sr-only">
          Search titles, characters and packs
        </label>
        <input
          id="search-page-input"
          type="search"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Search titles, characters, packs…"
          autoFocus={!urlQuery}
          className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-white outline-none placeholder:text-white/35 [&::-webkit-search-cancel-button]:hidden"
        />
        {input && (
          <button
            type="button"
            onClick={() => {
              setInput("");
              submit("");
            }}
            className="grid size-9 place-items-center rounded-full text-white/50 hover:bg-white/[0.06] hover:text-white"
            aria-label="Clear search"
          >
            <X className="size-4" />
          </button>
        )}
        <button
          type="submit"
          className="h-10 shrink-0 rounded-full bg-accent-gradient px-5 text-[13.5px] font-semibold text-on-accent"
        >
          Search
        </button>
      </form>

      {!q ? (
        <EmptyQuery onPick={(t) => { setInput(t); submit(t); }} />
      ) : counts.all === 0 ? (
        <NoResults query={q} />
      ) : (
        <>
          <p className="mt-8 text-center text-[14px] text-(--subtle)">
            <span className="font-semibold text-white">{counts.all}</span> results for “{q}”
          </p>

          <div role="tablist" aria-label="Result type" className="no-scrollbar mt-5 flex justify-center gap-2 overflow-x-auto">
            {tabs.map((t) => (
              <button
                key={t}
                role="tab"
                type="button"
                aria-selected={tab === t}
                disabled={counts[t] === 0}
                onClick={() => setTab(t)}
                className={cn(
                  "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-[13px] font-medium capitalize transition-colors disabled:opacity-35",
                  tab === t ? "bg-white text-ink-950" : "bg-white/[0.04] text-white/70 ring-1 ring-white/10 hover:text-white",
                )}
              >
                {t}
                <span className={cn("font-mono text-[10.5px]", tab === t ? "text-ink-950/55" : "text-white/35")}>{counts[t]}</span>
              </button>
            ))}
          </div>

          <div className="mt-10 space-y-14">
            {(tab === "all" || tab === "titles") && titles.length > 0 && (
              <Group title="Titles" count={titles.length} onMore={tab === "all" && titles.length > 12 ? () => setTab("titles") : undefined}>
                <div className="poster-grid">
                  {sourcesOf(tab === "all" ? titles.slice(0, 12) : titles).map((s) => (
                    <PosterCard key={s.slug} source={s} fluid />
                  ))}
                </div>
              </Group>
            )}

            {(tab === "all" || tab === "characters") && characters.length > 0 && (
              <Group
                title="Characters"
                count={characters.length}
                onMore={tab === "all" && characters.length > 9 ? () => setTab("characters") : undefined}
              >
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {(tab === "all" ? characters.slice(0, 9) : characters).map((c) => (
                    <CharacterLink key={c.id} result={c} />
                  ))}
                </div>
              </Group>
            )}

            {(tab === "all" || tab === "packs") && packResults.length > 0 && (
              <Group title="Packs" count={packResults.length} onMore={tab === "all" && packResults.length > 6 ? () => setTab("packs") : undefined}>
                <div className="space-y-2">
                  {packsOf(tab === "all" ? packResults.slice(0, 6) : packResults.slice(0, packLimit)).map((p) => (
                    <PackRow key={p.id} pack={p} />
                  ))}
                </div>
                {tab === "packs" && packResults.length > packLimit && (
                  <div className="mt-6 flex justify-center">
                    <button
                      type="button"
                      onClick={() => setPackLimit((n) => n + PACKS_PAGE)}
                      className="inline-flex h-11 items-center gap-2 rounded-full border border-white/12 px-6 text-[13.5px] font-medium text-white/85 hover:border-white/25"
                    >
                      Load more <span className="font-mono text-[11px] text-white/40">{packResults.length - packLimit} left</span>
                    </button>
                  </div>
                )}
              </Group>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function Group({
  title,
  count,
  onMore,
  children,
}: {
  title: string;
  count: number;
  onMore?: () => void;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={title}>
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="flex items-center gap-3 font-display text-[clamp(1.15rem,1.4vw,1.4rem)] font-bold tracking-[-0.02em] text-white">
          <span aria-hidden className="h-[0.85em] w-[3px] rounded-full bg-accent-400" />
          {title}
          <span className="font-mono text-[11px] font-normal tracking-normal text-white/35">{count}</span>
        </h2>
        {onMore && (
          <button type="button" onClick={onMore} className="inline-flex items-center gap-0.5 text-[13px] font-medium text-white/55 hover:text-white">
            See all <ChevronRight className="size-4" />
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

function CharacterLink({ result }: { result: SearchResult }) {
  return (
    <Link
      href={result.href}
      className="group flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-2.5 transition-colors hover:border-white/15 hover:bg-white/[0.04]"
    >
      <span suppressHydrationWarning className="img-skeleton relative aspect-[2/3] w-10 shrink-0 overflow-hidden rounded-lg bg-ink-800 ring-1 ring-white/10">
        <Image src={result.image} alt="" fill sizes="40px" quality={60} className="object-cover" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 truncate text-[14px] font-medium text-white">
          <User className="size-3.5 shrink-0 text-accent-300" />
          {result.title}
        </span>
        <span className="block truncate text-[12.5px] text-white/45">{result.subtitle}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-white/30 transition-transform group-hover:translate-x-0.5 group-hover:text-white/70" />
    </Link>
  );
}

function EmptyQuery({ onPick }: { onPick: (term: string) => void }) {
  return (
    <div className="mt-10">
      <p className="flex items-center justify-center gap-1.5 font-mono text-[11px] tracking-[0.16em] text-white/45 uppercase">
        <TrendingUp className="size-3.5" /> Popular searches
      </p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {trendingSearches.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => onPick(t)}
            className="rounded-full bg-white/[0.04] px-3.5 py-1.5 text-[13px] text-white/75 ring-1 ring-white/10 transition-colors hover:bg-accent-400/15 hover:text-white"
          >
            {t}
          </button>
        ))}
      </div>

      <h2 className="mt-14 mb-4 flex items-center gap-3 font-display text-[clamp(1.15rem,1.4vw,1.4rem)] font-bold tracking-[-0.02em] text-white">
        <span aria-hidden className="h-[0.85em] w-[3px] rounded-full bg-accent-400" />
        Trending now
      </h2>
      <div className="poster-grid">
        {trending.map((s) => (
          <PosterCard key={s.slug} source={s} fluid />
        ))}
      </div>
    </div>
  );
}

function NoResults({ query }: { query: string }) {
  return (
    <div className="mx-auto mt-12 max-w-xl rounded-2xl border border-dashed border-white/10 px-6 py-14 text-center">
      <p className="font-display text-[20px] font-bold text-white">No packs for “{query}” yet</p>
      <p className="mt-2 text-[14px] text-(--subtle)">Request it and we&apos;ll prioritise it for the next drop.</p>
      <Link
        href={`/request?q=${encodeURIComponent(query)}`}
        className="mt-6 inline-flex h-11 items-center rounded-full bg-accent-gradient px-6 text-[13.5px] font-semibold text-on-accent"
      >
        Request “{query}”
      </Link>
    </div>
  );
}
