"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { CategoryIcon } from "@/components/ui/category-icon";
import { PosterCard } from "@/components/ui/poster-card";
import type { Category, Source } from "@/lib/mock-data";
import { cn, formatCount } from "@/lib/utils";

export type LibraryTab = { category: Category; sources: Source[] };

/**
 * Har category ki alag row ki jagah ek hi "Library": upar tabs, neeche us category ke top titles ka grid.
 * Homepage chhota aur saaf rehta hai, aur saari 10 categories ek jagah milti hain.
 */
export function LibrarySwitcher({ tabs }: { tabs: LibraryTab[] }) {
  const [active, setActive] = useState(0);
  const tab = tabs[active];

  return (
    <div>
      <div className="no-scrollbar -mx-(--gutter) overflow-x-auto px-(--gutter)">
        <div role="tablist" className="flex w-max gap-1 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-1">
          {tabs.map((t, i) => (
            <button
              key={t.category.id}
              role="tab"
              aria-selected={i === active}
              onClick={() => setActive(i)}
              className={cn(
                "flex h-10 items-center gap-2 rounded-xl px-3.5 text-[13px] whitespace-nowrap transition-colors",
                i === active ? "bg-accent-400 font-semibold text-on-accent" : "text-white/60 hover:bg-white/[0.04] hover:text-white",
              )}
            >
              <CategoryIcon id={t.category.id} className="size-4" />
              {t.category.plural}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-[14px] text-white/55">
          <span className="text-white">{tab.category.titles} titles</span> · {formatCount(tab.category.packs)} packs · {tab.category.description}
        </p>
        <Link href={tab.category.href} className="inline-flex items-center gap-1.5 text-[13px] text-accent-300 hover:text-accent-200">
          Open {tab.category.plural} <ArrowRight className="size-3.5" />
        </Link>
      </div>

      <div key={tab.category.id} className="cf-grid mt-5 grid grid-cols-3 gap-3 sm:grid-cols-4 sm:gap-4 lg:grid-cols-6">
        {tab.sources.map((s, i) => (
          // Asli PosterCard (purana hover motion), bas stagger ke liye wrapper
          <div key={s.slug} style={{ ["--i" as string]: i }}>
            <PosterCard source={s} fluid showCategory={false} href={`/lab/c/source/${s.slug}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
