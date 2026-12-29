"use client";

import { useRef, useState } from "react";
import { ArrowRight, MessageSquarePlus, Search, SlidersHorizontal, TrendingUp, X } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { PosterCard } from "@/components/ui/poster-card";
import { packTypes, type PackType, type Source } from "@/lib/catalog";
import { onlySimilar, searchPacks, searchTitles } from "@/lib/search";
import { cn } from "@/lib/utils";
import { CfHeading, PackTicket } from "./cf";
import { CategoryNav } from "./category-nav";
import { ShowMore } from "./empty-list";
import { KitNav } from "./kit";
import { useSearchIndex } from "./search-index";
import { oneOf, pageOf, useUrlState } from "./use-url-state";

/** Khaali query wala hissa server se aata hai (index aane ka intezaar nahi) */
export type SearchDiscover = { weekly: boolean; popular: string[]; titles: Source[] };

type Tab = "all" | PackType;
/** "All" mein har group ke kitne; apne tab mein ek baar mein PAGE */
const FEW = 6;
const PAGE = 24;
const defaults = { q: "", tab: "all", page: "1" };

/**
 * Search page: pehle titles ke posters, phir packs (ScenePacks, Clip Packs, Intros; sirf wahi tabs jinme kuch mila). Characters aur
 * Creator Kit yahan nahi, aur results sirf Enter ya Search button pe badalte hain (client, 29 Dec). Query URL mein rehti hai.
 */
export function SearchView({ discover }: { discover: SearchDiscover }) {
  const { values, set } = useUrlState(defaults);
  const q = values.q.trim();

  // Index pehle se aa jaata hai (page khulte hi), toh likhne tak tayyar
  const index = useSearchIndex();
  const titles = q && index ? searchTitles(index, q) : [];
  const packs = q && index ? searchPacks(index, q) : [];

  const groups = packTypes.map(([id, label]) => ({ id, label, items: packs.filter((p) => p.type === id) })).filter((g) => g.items.length > 0);
  // Jis tab mein ab kuch nahi, woh "All" pe gir jaata hai
  const tab = oneOf(values.tab, groups.map((g) => g.id), "all" as Tab);
  const limit = tab === "all" ? FEW : PAGE * pageOf(values.page);
  const found = titles.length + packs.length;
  const setTab = (next: Tab) => set({ tab: next });
  const pick = (term: string) => set({ q: term, tab: "all" });
  // Seedha kuch nahi mila, milti-julti spelling mili ("captn america")
  const similar = q !== "" && index !== null && found > 0 && onlySimilar(index, q);

  return (
    <div className="pt-14">
      <header className="shell pt-10 sm:pt-14">
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="live-head cfh-in font-display text-[clamp(1.9rem,4vw,2.8rem)] leading-[1.02] font-extrabold tracking-[-0.04em] text-balance wrap-anywhere">
            {q ? (
              <>
                Results for <span className="text-accent-300">“{q}”</span>
              </>
            ) : (
              "Search titles and packs"
            )}
          </h1>
          {/* key: popular chip ya kahin aur se nayi query aaye toh box mein bhi wahi dikhe */}
          <SearchBox key={values.q} value={values.q} onSearch={pick} />
          {!q && discover.popular.length > 0 && (
            <div className="cfh-in mt-5 flex flex-wrap items-center justify-center gap-1.5 [animation-delay:140ms]">
              <span className="mr-1 inline-flex items-center gap-1.5 text-[12.5px] text-white/50">
                <TrendingUp className="size-3.5 text-accent-300" /> Popular
              </span>
              <Terms list={discover.popular.slice(0, 6)} onPick={pick} />
            </div>
          )}
        </div>
      </header>

      {!q ? (
        <Discover data={discover} />
      ) : !index ? (
        <p className="shell mt-12 text-center text-[14px] text-white/50">Searching…</p>
      ) : found === 0 ? (
        <NoResults query={q} popular={discover.popular} onPick={pick} />
      ) : (
        <div className="shell mt-8">
          {similar && (
            <p className="mb-5 text-center text-[13.5px] text-white/65">
              No exact match, these are the closest. Not what you need?{" "}
              <Link href={`/request?q=${encodeURIComponent(q)}`} className="text-accent-300 underline-offset-2 hover:underline">
                Request it
              </Link>
            </p>
          )}

          {groups.length > 0 && (
            <div className="z-30 flex justify-center md:sticky md:top-[62px]">
              <div role="group" aria-label="Result type" className="cfs-chips no-scrollbar max-w-full overflow-x-auto rounded-2xl border border-white/[0.07] bg-[#0c0d0e] p-1 shadow-[0_18px_40px_-26px_rgb(0_0_0/0.9)]">
                <div className="flex w-max gap-1">
                  {[{ id: "all" as Tab, label: "All", count: found }, ...groups.map((g) => ({ ...g, count: g.items.length }))].map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      aria-pressed={tab === g.id}
                      onClick={() => setTab(g.id)}
                      className={cn(
                        "inline-flex h-9 items-center gap-2 rounded-xl px-3.5 text-[13px] whitespace-nowrap transition-colors pointer-coarse:h-11",
                        tab === g.id ? "bg-accent-400 font-semibold text-on-accent" : "text-white/70 hover:bg-white/[0.04] hover:text-white",
                      )}
                    >
                      {g.label}
                      <span className={cn("text-[11.5px] tabular-nums", tab === g.id ? "text-on-accent/65" : "text-white/45")}>{g.count}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="mt-9 space-y-14">
            {titles.length > 0 && (
              <Group title="Titles" count={titles.length}>
                <div className="poster-grid">
                  {titles.slice(0, 12).map((s) => (
                    <PosterCard key={s.slug} source={s} fluid />
                  ))}
                </div>
              </Group>
            )}

            {groups
              .filter((g) => tab === "all" || tab === g.id)
              .map((g) => (
                <Group key={g.id} title={g.label} count={g.items.length} onAll={tab === "all" && g.items.length > FEW ? () => setTab(g.id) : undefined} more={tab === g.id ? `/packs?type=${g.id}&q=${encodeURIComponent(q)}` : undefined}>
                  <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                    {g.items.slice(0, limit).map((p) => (
                      <li key={p.id}>
                        <PackTicket p={p} />
                      </li>
                    ))}
                  </ul>
                  {tab === g.id && <ShowMore left={g.items.length - limit} onMore={() => set({ page: String(limit / PAGE + 1) })} />}
                </Group>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- Pieces ---------------- */

/** Likhna yahin rehta hai: upar tak sirf Enter ya button pe jaata hai */
function SearchBox({ value, onSearch }: { value: string; onSearch: (q: string) => void }) {
  const [text, setText] = useState(value);
  const ref = useRef<HTMLInputElement>(null);
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        // Phone ka keyboard hate, results dikhein
        ref.current?.blur();
        onSearch(text.trim());
      }}
      className="cf-search mt-6 flex h-14 items-center gap-1 rounded-2xl border border-white/12 bg-[#111213] pr-2 pl-5 text-left transition-shadow"
    >
      <Search className="mr-2 size-5 shrink-0 text-accent-300" />
      <input
        ref={ref}
        type="search"
        enterKeyHint="search"
        aria-label="Search titles, characters and packs"
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={100}
        placeholder="Title, character or pack"
        autoFocus={!value}
        autoComplete="off"
        className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-white outline-none placeholder:text-white/40 [&::-webkit-search-cancel-button]:hidden"
      />
      {text && (
        <button
          type="button"
          onClick={() => {
            setText("");
            ref.current?.focus();
          }}
          aria-label="Clear search"
          className="grid size-10 shrink-0 place-items-center rounded-xl text-white/60 hover:bg-white/[0.06] hover:text-white"
        >
          <X className="size-4" />
        </button>
      )}
      <button className="h-10 shrink-0 rounded-xl bg-accent-400 px-4 text-[13.5px] font-semibold text-on-accent transition-colors hover:bg-accent-300">Search</button>
    </form>
  );
}

/** onAll: "All" tab se is group ke tab pe. more: isi search ke saath us type ka apna page (zyada filters) */
function Group({ title, count, onAll, more, children }: { title: string; count: number; onAll?: () => void; more?: string; children: React.ReactNode }) {
  const quiet = "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-white/12 px-3.5 text-[12.5px] text-white/75 transition-colors hover:border-white/30 hover:text-white";
  return (
    <section aria-label={title}>
      <div className="mb-5 flex items-center justify-between gap-4">
        <h2 className="font-display text-[1.4rem] leading-none font-bold tracking-[-0.025em]">
          {title} <span className="ml-1 text-[13px] font-normal tracking-normal text-white/45">{count}</span>
        </h2>
        {onAll && (
          <button
            type="button"
            onClick={() => {
              onAll();
              window.scrollTo({ top: 0 });
            }}
            className={quiet}
          >
            See all {count} <ArrowRight className="size-3.5" />
          </button>
        )}
        {more && (
          <Link href={more} className={quiet}>
            <SlidersHorizontal className="size-3.5" /> More filters
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

function Terms({ list, onPick }: { list: string[]; onPick: (t: string) => void }) {
  return list.map((t) => (
    <button
      key={t}
      type="button"
      onClick={() => onPick(t)}
      className="h-9 rounded-xl bg-white/[0.05] px-3 text-[13px] text-white/75 transition-colors hover:bg-accent-400/15 hover:text-white pointer-coarse:h-11"
    >
      {t}
    </button>
  ));
}

/** Khaali query: top titles, phir categories aur Creator Kit */
function Discover({ data }: { data: SearchDiscover }) {
  return (
    <div className="shell mt-14 space-y-14">
      {data.titles.length > 0 && (
        <section>
          <CfHeading title={data.weekly ? "Trending titles" : "Top titles"} text={data.weekly ? "Most downloaded in the last 7 days." : "Most downloaded so far."} href="/trending" linkLabel="Full chart" />
          <div className="poster-grid mt-6">
            {data.titles.map((s) => (
              <PosterCard key={s.slug} source={s} fluid />
            ))}
          </div>
        </section>
      )}
      <section>
        <CfHeading title="Browse" text="Jump into a category or the Creator Kit." />
        <div className="mt-6 space-y-3">
          <CategoryNav />
          <KitNav />
        </div>
      </section>
    </div>
  );
}

function NoResults({ query, popular, onPick }: { query: string; popular: string[]; onPick: (t: string) => void }) {
  return (
    <div className="shell mt-12">
      <div className="mx-auto flex max-w-xl flex-col items-center rounded-2xl border border-dashed border-white/12 px-6 py-12 text-center">
        <p className="max-w-full font-display text-[20px] font-bold break-words text-white">Nothing for “{query}” yet</p>
        <p className="mt-2 text-[14px] text-white/55">Check the spelling, or request it and we&apos;ll look at it for the next drop.</p>
        <Link href={`/request?q=${encodeURIComponent(query)}`} className="mt-6 inline-flex h-11 max-w-full items-center gap-1.5 rounded-xl bg-accent-400 px-5 text-[13.5px] font-semibold text-on-accent">
          <MessageSquarePlus className="size-4 shrink-0" /> <span className="truncate">Request “{query}”</span>
        </Link>
        {popular.length > 0 && (
          <>
            <p className="mt-8 text-[12.5px] text-white/50">Or try</p>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              <Terms list={popular.slice(0, 5)} onPick={onPick} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
