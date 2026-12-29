"use client";

import { useState } from "react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { countOf } from "@/lib/utils";
import { Portrait } from "./pack-bits";

const FIRST = 8;

export type CastCard = { slug: string; name: string; image: string | null; note: string };

/** Title page: cast (client §Title page). Shuru mein 8, "View all" pe poori list. Har card us insaan ke page pe */
export function CastStrip({ title, people }: { title: string; people: CastCard[] }) {
  const [all, setAll] = useState(false);
  return (
    <section aria-label={title}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[13.5px] font-semibold text-white/80">{title}</h2>
        {people.length > FIRST && (
          <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="-my-2 flex min-h-10 items-center text-[12.5px] text-accent-300 hover:text-accent-200">
            {all ? "Show less" : `View all ${countOf(people.length, "person", "people")}`}
          </button>
        )}
      </div>
      {/* Phone: ek line, side mein swipe. Poori list: grid */}
      <ul className={all ? "mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4" : "no-scrollbar -mx-(--gutter) mt-1 flex snap-x scroll-px-(--gutter) gap-2 overflow-x-auto px-(--gutter) py-1.5 lg:mx-0 lg:mt-2.5 lg:grid lg:grid-cols-3 lg:overflow-visible lg:p-0 xl:grid-cols-4"}>
        {(all ? people : people.slice(0, FIRST)).map((p) => (
          <li key={`${p.slug}-${p.note}`} className={all ? "min-w-0" : "w-[200px] shrink-0 snap-start lg:w-auto lg:min-w-0"}>
            <Link href={`/people/${p.slug}`} data-tilt className="group block outline-none">
              <span className="soft-frame relative flex items-center gap-2.5 rounded-2xl border border-white/[0.08] bg-[#0c0d0e]/80 p-1.5 pr-3 group-focus-visible:border-accent-400">
              <span aria-hidden className="poster-edge" />
              <Portrait name={p.name} image={p.image} sizes="96px" className="size-12 text-[16px]" />
              <span className="min-w-0">
                <span className="block truncate text-[13px] leading-tight font-semibold text-white group-hover:text-accent-200">{p.name}</span>
                <span className="mt-0.5 block truncate text-[11.5px] text-white/50">{p.note}</span>
              </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
