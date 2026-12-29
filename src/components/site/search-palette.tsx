"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, CornerDownLeft, FileText, Gem, Layers, LayoutGrid, MessageSquarePlus, Search, Sparkles, TrendingUp, X } from "lucide-react";
import { portraitFirst, sourceLine } from "@/lib/catalog";
import { searchCharacterEntries, searchPacks, searchTitles } from "@/lib/search";
import { cn, formatCount, formatGb, countOf } from "@/lib/utils";
import { useSearchIndex } from "./search-index";
import { companyLinks, legalLinks } from "./site-nav";
import { Portrait, rowTitle } from "./pack-bits";

type Kind = "page" | "character" | "title" | "pack";
type Item = {
  id: string;
  kind: Kind;
  title: string;
  subtitle: string;
  href: string;
  /** character: null = monogram */
  image?: string | null;
  icon?: React.ReactNode;
  meta?: string;
};

const PER_GROUP = 4;

// Khaali palette: seedha in pages pe
const shortcuts: Item[] = [
  { id: "g-trending", kind: "page", title: "This week's chart", subtitle: "Top characters, titles and packs", href: "/trending", icon: <TrendingUp /> },
  { id: "g-new", kind: "page", title: "Fresh drops", subtitle: "Every new pack, day by day", href: "/new", icon: <Sparkles /> },
  { id: "g-packs", kind: "page", title: "All packs", subtitle: "Search and filter the library", href: "/packs", icon: <Layers /> },
  { id: "g-kit", kind: "page", title: "Creator Kit", subtitle: "Music, SFX, voice lines, pictures, overlays, tutorials", href: "/resources", icon: <LayoutGrid /> },
  { id: "g-request", kind: "page", title: "Request a pack", subtitle: "Can't find them? Ask", href: "/request", icon: <MessageSquarePlus /> },
];

// Type karne pe in pages ke naam bhi milte hain ("premium", "dmca", "contact"…)
const sitePages: Item[] = [
  ...shortcuts,
  ...[...companyLinks, ...legalLinks, { label: "Creators", href: "/creators" }].map<Item>((l) => ({
    id: `g-${l.href}`,
    kind: "page",
    title: l.label,
    subtitle: `l4packs.com${l.href}`,
    href: l.href,
    icon: l.href === "/premium" ? <Gem /> : <FileText />,
  })),
];

const groupLabels: Record<Kind, string> = { page: "Jump to", character: "Characters", title: "Titles", pack: "Packs" };

/**
 * Ctrl/Cmd+K (ya "/") palette, naya design (12 Dec). Kahin se bhi `l4:open-search` event se khulta hai.
 * Search page jaisa hi order: characters pehle (gol avatar), phir titles, phir packs.
 * Khaali ho toh "Jump to" pages + trending characters. ↑/↓ + Enter se chalta hai.
 */
export function SearchPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const q = query.trim().toLowerCase();
  // Pehli baar khulne pe index aata hai (band palette kuch nahi laata)
  const index = useSearchIndex(open);
  // Band palette kuch nahi banata (har page ke SSR / hydration pe kaam bachta hai)
  const items = useMemo<Item[]>(() => {
    if (!open) return [];
    const pages = sitePages.filter((p) => p.title.toLowerCase().includes(q)).slice(0, 3);
    if (!index) return q ? pages : shortcuts;
    if (!q) {
      const trending = portraitFirst(index.characters)
        .slice(0, 4)
        .map<Item>((c) => ({ id: `c-${c.key}`, kind: "character", title: c.name, subtitle: c.sourceTitle, href: c.href, image: c.portrait ? c.image : null, meta: countOf(c.packs, "pack") }));
      return [...shortcuts, ...trending];
    }
    const categoryById = new Map(index.categories.map((c) => [c.id, c]));
    const characters = searchCharacterEntries(index, q)
      .slice(0, PER_GROUP)
      .map<Item>((c) => ({ id: `c-${c.key}`, kind: "character", title: c.name, subtitle: c.sourceTitle, href: c.href, image: c.portrait ? c.image : null, meta: countOf(c.packs, "pack") }));
    const titles = searchTitles(index, q, PER_GROUP).map<Item>((s) => {
      const c = categoryById.get(s.category);
      return { id: `t-${s.slug}`, kind: "title", title: s.title, subtitle: c ? sourceLine(s, c) : "", href: `/source/${s.slug}`, image: s.poster, meta: countOf(s.packs, "pack") };
    });
    const packs = searchPacks(index, q, PER_GROUP).map<Item>((p) => ({
      id: `p-${p.id}`,
      kind: "pack",
      title: rowTitle(p),
      subtitle: `${p.sourceTitle} · ${p.quality} · ${formatGb(p.sizeGb)}`,
      href: `/pack/${p.id}`,
      image: p.image,
      meta: `${formatCount(p.downloads)} dl`,
    }));
    return [...pages, ...characters, ...titles, ...packs];
  }, [q, open, index]);

  useEffect(() => {
    const onOpen = (e: Event) => {
      const next = (e as CustomEvent<{ query?: string }>).detail?.query ?? "";
      setQuery(next);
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

  // Khula ho toh page scroll band + input pe focus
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
  const go = (href: string) => {
    close();
    router.push(href);
  };
  const seeAll = () => go(`/search?q=${encodeURIComponent(query.trim())}`);

  const onInputKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, items.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (items[active]) go(items[active].href);
      else if (q) go(`/request?q=${encodeURIComponent(query.trim())}`);
    } else if (e.key === "Escape") {
      close();
    }
  };

  // Lagaatar same kind = ek group (index flat list ka hi rehta hai, arrows ke liye)
  const groups: { kind: Kind; rows: { item: Item; i: number }[] }[] = [];
  items.forEach((item, i) => {
    const last = groups.at(-1);
    if (last?.kind === item.kind) last.rows.push({ item, i });
    else groups.push({ kind: item.kind, rows: [{ item, i }] });
  });

  return (
    <div
      className={cn("fixed inset-0 z-[80] transition-[visibility] duration-300", open ? "visible" : "invisible")}
      role="dialog"
      aria-modal="true"
      aria-label="Search"
    >
      <div onClick={close} className={cn("absolute inset-0 bg-[#060707]/75 backdrop-blur-sm transition-opacity duration-300", open ? "opacity-100" : "opacity-0")} />

      <div
        className={cn(
          "relative mx-auto mt-3 flex max-h-[min(620px,calc(100dvh-24px))] w-[calc(100%-24px)] max-w-[640px] flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0c0d0e] shadow-[0_40px_100px_-30px_rgb(0_0_0/0.95)] transition-all duration-500 ease-(--ease-out-expo) sm:mt-[12vh]",
          open ? "translate-y-0 scale-100 opacity-100" : "-translate-y-3 scale-[0.98] opacity-0",
        )}
      >
        {/* -------- Input -------- */}
        <div className="flex items-center gap-3 border-b border-white/[0.07] px-4">
          <Search className="size-[18px] shrink-0 text-accent-300" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onInputKey}
            placeholder="Search a character, title or pack…"
            className="h-14 min-w-0 flex-1 bg-transparent text-[15.5px] text-white outline-none placeholder:text-white/35"
            aria-label="Search query"
            aria-controls="palette-results"
            aria-activedescendant={items[active] ? `pr-${active}` : undefined}
          />
          <button
            type="button"
            onClick={close}
            aria-label="Close search"
            className="grid h-7 place-items-center rounded-md border border-white/10 bg-white/[0.04] px-1.5 font-mono text-[10.5px] text-white/55 transition-colors hover:text-white"
          >
            <span className="max-sm:hidden">esc</span>
            <X className="size-3.5 sm:hidden" />
          </button>
        </div>

        {/* -------- Results -------- */}
        <div ref={listRef} id="palette-results" role="listbox" aria-label="Results" className="flex-1 overflow-y-auto overscroll-contain p-1.5">
          {groups.map(({ kind, rows }) => (
            <div key={kind} role="group" aria-label={groupLabels[kind]}>
              <p className="px-2.5 pt-3 pb-1.5 font-mono text-[10.5px] tracking-[0.14em] text-white/40 uppercase">
                {kind === "character" && !q ? "Trending characters" : groupLabels[kind]}
              </p>
              {rows.map(({ item, i }) => (
                <button
                  key={item.id}
                  id={`pr-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={i === active}
                  type="button"
                  onMouseMove={() => setActive(i)}
                  onClick={() => go(item.href)}
                  className={cn("flex w-full items-center gap-3 rounded-xl p-1.5 pr-2.5 text-left transition-colors", i === active ? "bg-white/[0.06]" : "hover:bg-white/[0.03]")}
                >
                  <Thumb item={item} on={i === active} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-medium text-white">
                      <Highlight text={item.title} query={q} />
                    </span>
                    <span className="block truncate text-[12px] text-white/45">{item.subtitle}</span>
                  </span>
                  {item.meta && <span className="shrink-0 font-mono text-[10.5px] text-white/40 max-sm:hidden">{item.meta}</span>}
                  <ArrowRight className={cn("size-4 shrink-0 transition-all", i === active ? "translate-x-0 text-accent-300 opacity-100" : "-translate-x-1 opacity-0")} />
                </button>
              ))}
            </div>
          ))}

          {q && items.length === 0 && (
            <div className="px-6 py-12 text-center">
              <p className="font-display text-[19px] font-bold text-white">Nothing for “{query.trim()}” yet</p>
              <p className="mt-1.5 text-[13.5px] text-white/50">Ask for it and it goes in the queue.</p>
              <button
                type="button"
                onClick={() => go(`/request?q=${encodeURIComponent(query.trim())}`)}
                className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent-400 px-4 text-[13px] font-semibold text-on-accent"
              >
                <MessageSquarePlus className="size-4" /> Request “{query.trim()}”
              </button>
            </div>
          )}
        </div>

        {/* -------- Footer -------- */}
        <div className="flex items-center gap-4 border-t border-white/[0.07] px-4 py-2.5 font-mono text-[10.5px] text-white/40">
          <span className="inline-flex items-center gap-1.5 max-sm:hidden">
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd> move
          </span>
          <span className="inline-flex items-center gap-1.5 max-sm:hidden">
            <Kbd>
              <CornerDownLeft className="size-3" />
            </Kbd>
            open
          </span>
          {q ? (
            <button type="button" onClick={seeAll} className="ml-auto inline-flex items-center gap-1 text-[11.5px] text-accent-300 transition-colors hover:text-accent-200 max-sm:mx-auto">
              See all results <ArrowRight className="size-3" />
            </button>
          ) : (
            <span className="ml-auto max-sm:mx-auto">Type to search {index ? formatCount(index.characters.length) : ""} characters</span>
          )}
        </div>
      </div>
    </div>
  );
}

/** Row ki left image: page = lime icon tile, character = gol avatar, title / pack = 2:3 thumb */
function Thumb({ item, on }: { item: Item; on: boolean }) {
  if (item.kind === "page") {
    return (
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg transition-colors [&>svg]:size-[17px]", on ? "bg-accent-400 text-on-accent" : "bg-white/[0.05] text-white/70")}>
        {item.icon}
      </span>
    );
  }
  if (item.kind === "character") return <Portrait name={item.title} image={item.image ?? null} className="size-9" />;
  return (
    <span suppressHydrationWarning className="img-skeleton relative aspect-[2/3] w-[26px] shrink-0 overflow-hidden rounded-md bg-ink-800 ring-1 ring-white/10 mx-[5px]">
      {item.image && <Image src={item.image} alt="" fill sizes="40px" quality={60} className="object-cover object-top" />}
    </span>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="inline-grid h-5 min-w-5 place-items-center rounded border border-white/10 bg-white/[0.06] px-1 text-white/60">{children}</kbd>;
}

function Highlight({ text, query }: { text: string; query: string }) {
  if (!query) return <>{text}</>;
  const i = text.toLowerCase().indexOf(query);
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded bg-accent-400/25 px-0.5 text-white">{text.slice(i, i + query.length)}</mark>
      {text.slice(i + query.length)}
    </>
  );
}
