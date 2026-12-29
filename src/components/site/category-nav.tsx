"use client";

import { IntentLink as Link } from "@/components/ui/intent-link";
import { CategoryIcon } from "@/components/ui/category-icon";
import type { CategoryId } from "@/lib/catalog";
import { CenterActive } from "./center-active";
import { shownCategories, useSiteData } from "./site-data";
import { cn } from "@/lib/utils";

/**
 * Category pages ke beech switch: homepage ki Library jaise tabs, par yeh asli links hain.
 * Phone pe side-scroll (fade edges `.cfs-chips` se), active wala lime.
 */
export function CategoryNav({ active }: { active?: CategoryId }) {
  const categories = shownCategories(useSiteData(), active);
  return (
    <nav aria-label="Categories" className="cfs-chips no-scrollbar -mx-(--gutter) overflow-x-auto px-(--gutter)">
      <CenterActive />
      <div className="flex w-max gap-1 rounded-2xl border border-white/[0.07] bg-[#0c0d0e]/70 p-1 backdrop-blur-xl">
        {categories.map((c) => {
          const on = c.id === active;
          return (
            <Link
              key={c.id}
              href={c.href}
              aria-current={on ? "page" : undefined}
              className={cn(
                "flex h-9 items-center gap-2 rounded-xl px-3 text-[13px] whitespace-nowrap transition-colors pointer-coarse:h-11",
                on ? "bg-accent-400 font-semibold text-on-accent" : "text-white/60 hover:bg-white/[0.04] hover:text-white",
              )}
            >
              <CategoryIcon id={c.id} className="size-4" />
              {c.plural}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
