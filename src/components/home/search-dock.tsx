"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { trendingSearches } from "@/lib/mock-data";
import { openSearch } from "@/lib/utils";

/** Search bar placed directly under the hero (no overlap). Opens the command palette. */
export function SearchDock() {
  const [hint, setHint] = useState(0);

  useEffect(() => {
    const t = window.setInterval(() => setHint((h) => (h + 1) % trendingSearches.length), 3000);
    return () => window.clearInterval(t);
  }, []);

  return (
    <div className="mx-auto mt-8 max-w-2xl px-5 sm:mt-10 sm:px-8">
      <button
        type="button"
        onClick={() => openSearch()}
        className="group flex h-13 w-full items-center gap-3 rounded-full border border-white/10 bg-white/[0.03] pr-2 pl-5 text-left transition-colors duration-300 hover:border-white/20 hover:bg-white/[0.05]"
        aria-label="Search scenepacks, characters and titles"
      >
        <Search className="size-[18px] shrink-0 text-white/50" />
        <span className="relative h-6 flex-1 overflow-hidden text-[14.5px] text-white/45">
          <span className="absolute inset-0 flex items-center truncate">
            <span className="hidden sm:inline">Search a character or title, e.g.&nbsp;</span>
            <span key={hint} className="animate-fade-up text-white/75">
              {trendingSearches[hint]}
            </span>
          </span>
        </span>
        <kbd className="hidden rounded-md border border-white/10 bg-white/[0.05] px-1.5 py-0.5 font-mono text-[10.5px] text-white/45 sm:block">
          Ctrl K
        </kbd>
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-gradient text-white">
          <Search className="size-4" />
        </span>
      </button>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
        <span className="mr-1 font-mono text-[10px] tracking-[0.16em] text-white/35 uppercase">Popular</span>
        {trendingSearches.slice(0, 6).map((term) => (
          <button
            key={term}
            type="button"
            onClick={() => openSearch(term)}
            className="rounded-full px-2.5 py-1 text-[12px] text-white/55 transition-colors duration-300 hover:bg-white/[0.06] hover:text-white"
          >
            {term}
          </button>
        ))}
      </div>
    </div>
  );
}
