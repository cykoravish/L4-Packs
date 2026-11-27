"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, CornerDownLeft, Search, TrendingUp, User, X } from "lucide-react";
import { getCategory, getSource, packs, sources, trending, trendingSearches } from "@/lib/mock-data";
import { cn, formatCount } from "@/lib/utils";

type Result = {
  id: string;
  group: "Titles" | "Characters" | "Packs";
  title: string;
  subtitle: string;
  image: string;
  href: string;
  meta?: string;
};

const MAX_PER_GROUP = 5;

function search(q: string): Result[] {
  const query = q.trim().toLowerCase();
  if (!query) {
    return trending.slice(0, 5).map((s) => ({
      id: `t-${s.slug}`,
      group: "Titles",
      title: s.title,
      subtitle: `${getCategory(s.category).label} · ${s.year}`,
      image: s.poster,
      href: `/source/${s.slug}`,
      meta: `${s.packs} packs`,
    }));
  }

  // Prefix matches first ("go" → "God of War" before "House of the Dragon")
  const rank = (text: string) => (text.toLowerCase().startsWith(query) ? 0 : 1);

  const titles: Result[] = sources
    .filter((s) => s.title.toLowerCase().includes(query))
    .sort((a, b) => rank(a.title) - rank(b.title))
    .slice(0, MAX_PER_GROUP)
    .map((s) => ({
      id: `t-${s.slug}`,
      group: "Titles",
      title: s.title,
      subtitle: `${getCategory(s.category).label} · ${s.year}`,
      image: s.poster,
      href: `/source/${s.slug}`,
      meta: `${s.packs} packs`,
    }));

  const characters: Result[] = sources
    .flatMap((s) => s.characters.map((c) => ({ c, s })))
    .filter(({ c }) => c.toLowerCase().includes(query))
    .sort((a, b) => Math.min(rank(a.c), ...a.c.split(" ").map(rank)) - Math.min(rank(b.c), ...b.c.split(" ").map(rank)))
    .slice(0, MAX_PER_GROUP)
    .map(({ c, s }) => ({
      id: `c-${s.slug}-${c}`,
      group: "Characters",
      title: c,
      subtitle: s.title,
      image: s.poster,
      href: `/source/${s.slug}?character=${encodeURIComponent(c)}`,
    }));

  const packResults: Result[] = packs
    .filter((p) => {
      const s = getSource(p.sourceSlug);
      return p.character.toLowerCase().includes(query) || s.title.toLowerCase().includes(query);
    })
    .slice(0, MAX_PER_GROUP)
    .map((p) => ({
      id: `p-${p.id}`,
      group: "Packs",
      title: `${p.character} ${p.type === "scenepack" ? "Scenepack" : "Clip pack"}`,
      subtitle: `${getSource(p.sourceSlug).title} · ${p.quality} · ${p.sizeGb} GB`,
      image: p.thumb,
      href: `/pack/${p.id}`,
      meta: `${formatCount(p.downloads)} dl`,
    }));

  return [...titles, ...characters, ...packResults];
}

/** Ctrl/Cmd+K command palette. Opened from anywhere via the `l4:open-search` event. */
export function SearchPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const results = useMemo(() => search(query), [query]);

  useEffect(() => {
    const onOpen = (e: Event) => {
      const q = (e as CustomEvent<{ query?: string }>).detail?.query ?? "";
      setQuery(q);
      setActive(0);
      setOpen(true);
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "Escape") {
        setOpen(false);
      } else if (e.key === "/" && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("l4:open-search", onOpen);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("l4:open-search", onOpen);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    document.documentElement.style.overflow = "hidden";
    const t = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => {
      window.clearTimeout(t);
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const close = () => setOpen(false);
  const go = (r: Result) => {
    close();
    router.push(r.href);
  };

  const onInputKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter" && results[active]) {
      e.preventDefault();
      go(results[active]);
    } else if (e.key === "Escape") {
      close();
    }
  };

  const groups = (["Titles", "Characters", "Packs"] as const)
    .map((g) => ({ g, items: results.map((r, i) => ({ r, i })).filter(({ r }) => r.group === g) }))
    .filter((x) => x.items.length);

  return (
    <div
      className={cn("fixed inset-0 z-[80] transition-[visibility] duration-300", open ? "visible" : "invisible")}
      role="dialog"
      aria-modal="true"
      aria-label="Search"
    >
      <div
        onClick={close}
        className={cn(
          "absolute inset-0 bg-ink-950/75 backdrop-blur-md transition-opacity duration-300",
          open ? "opacity-100" : "opacity-0",
        )}
      />

      <div
        className={cn(
          "glass-strong relative mx-auto mt-3 flex max-h-[min(640px,calc(100dvh-24px))] w-[calc(100%-24px)] max-w-2xl flex-col overflow-hidden rounded-[26px] transition-all duration-500 ease-(--ease-out-expo) sm:mt-[12vh]",
          open ? "translate-y-0 scale-100 opacity-100" : "-translate-y-3 scale-[0.98] opacity-0",
        )}
      >
        {/* Input */}
        <div className="flex items-center gap-3 border-b border-white/[0.07] px-5">
          <Search className="size-5 shrink-0 text-accent-300" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onInputKey}
            placeholder="Search titles, characters, packs…"
            className="h-16 flex-1 bg-transparent text-[16px] text-white outline-none placeholder:text-white/35 sm:text-[17px]"
            aria-label="Search query"
            aria-controls="search-results"
            aria-activedescendant={results[active] ? `r-${active}` : undefined}
          />
          <button
            type="button"
            onClick={close}
            className="grid size-8 place-items-center rounded-lg bg-white/[0.06] text-white/60 transition-colors hover:text-white"
            aria-label="Close search"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Results */}
        <div ref={listRef} id="search-results" role="listbox" className="flex-1 overflow-y-auto overscroll-contain p-2.5">
          {!query && (
            <div className="px-2.5 pt-2 pb-3">
              <p className="eyebrow mb-3 flex items-center gap-1.5 text-white/45">
                <TrendingUp className="size-3.5" /> Trending searches
              </p>
              <div className="flex flex-wrap gap-2">
                {trendingSearches.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setQuery(t)}
                    className="rounded-full bg-white/[0.05] px-3 py-1.5 text-[13px] text-white/75 ring-1 ring-white/[0.08] transition-colors hover:bg-accent-500/20 hover:text-white"
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          )}

          {groups.map(({ g, items }) => (
            <div key={g} className="mb-1">
              <p className="eyebrow px-2.5 pt-3 pb-2 text-white/45">{query ? g : "Popular right now"}</p>
              {items.map(({ r, i }) => (
                <button
                  key={r.id}
                  id={`r-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={i === active}
                  type="button"
                  onMouseMove={() => setActive(i)}
                  onClick={() => go(r)}
                  className={cn(
                    "flex w-full items-center gap-3.5 rounded-2xl p-2 text-left transition-colors",
                    i === active ? "bg-white/[0.07] ring-1 ring-white/10" : "hover:bg-white/[0.04]",
                  )}
                >
                  <span
                    className={cn(
                      "relative shrink-0 overflow-hidden rounded-lg bg-ink-800 ring-1 ring-white/10",
                      r.group === "Packs" ? "aspect-video w-[72px]" : "aspect-[2/3] w-10",
                    )}
                  >
                    <Image src={r.image} alt="" fill sizes="72px" quality={60} className="object-cover" />
                    {r.group === "Characters" && (
                      <span className="absolute right-0.5 bottom-0.5 grid size-4 place-items-center rounded-full bg-accent-500">
                        <User className="size-2.5 text-white" />
                      </span>
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-medium text-white">
                      <Highlight text={r.title} query={query} />
                    </span>
                    <span className="block truncate text-[12.5px] text-white/50">{r.subtitle}</span>
                  </span>
                  {r.meta && <span className="shrink-0 font-mono text-[11px] text-white/40">{r.meta}</span>}
                  <ArrowRight
                    className={cn(
                      "size-4 shrink-0 transition-all",
                      i === active ? "translate-x-0 text-accent-300 opacity-100" : "-translate-x-1 opacity-0",
                    )}
                  />
                </button>
              ))}
            </div>
          ))}

          {query && results.length === 0 && (
            <div className="px-6 py-12 text-center">
              <p className="font-display text-[20px] font-bold text-white">No packs for “{query}” yet</p>
              <p className="mt-2 text-[14px] text-white/55">Request it and we&apos;ll prioritise it for the next drop.</p>
              <a
                href="#request"
                onClick={close}
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-accent-gradient px-5 py-2.5 text-[13.5px] font-semibold text-white"
              >
                Request “{query}” <ArrowRight className="size-4" />
              </a>
            </div>
          )}
        </div>

        {/* Footer hints */}
        <div className="hidden items-center gap-4 border-t border-white/[0.07] px-5 py-3 font-mono text-[10.5px] text-white/40 sm:flex">
          <span className="inline-flex items-center gap-1.5">
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd> navigate
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Kbd>
              <CornerDownLeft className="size-3" />
            </Kbd>
            open
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Kbd>esc</Kbd> close
          </span>
          <span className="ml-auto">{results.length} results</span>
        </div>
      </div>
    </div>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-grid h-5 min-w-5 place-items-center rounded border border-white/10 bg-white/[0.06] px-1 text-white/60">
      {children}
    </kbd>
  );
}

function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded bg-accent-500/30 px-0.5 text-white">{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}
