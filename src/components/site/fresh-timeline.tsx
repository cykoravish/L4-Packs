"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { cn, countOf } from "@/lib/utils";
import { PackTicket } from "./cf";
import { EmptyList, ShowMore } from "./empty-list";
import type { ListPack } from "./pack-bits";
import { PackToolbar, usePackFilters } from "./pack-filters";

const STEP = 12;
const PHONE_FIRST = 4;

// Timeline ke khaane: kitne ghante tak kaunsa
const buckets = [
  { id: "today", label: "Today", note: "last 24 hours", max: 24 },
  { id: "yesterday", label: "Yesterday", note: "1 day ago", max: 48 },
  { id: "week", label: "Earlier this week", note: "2 to 7 days ago", max: 24 * 7 },
  { id: "month", label: "This month", note: "1 to 4 weeks ago", max: 24 * 30 },
] as const;

/**
 * /new ki timeline: packs din ke hisaab se. lg pe left mein din ka label ek patli lakeer pe, right mein packs; har din ka apna
 * "Show more". Upar wahi filters jo All packs pe (client, 27 Dec).
 */
export function FreshTimeline({ packs }: { packs: ListPack[] }) {
  const f = usePackFilters(packs);
  // Kis din ke kitne khule. Filter badle toh phir se shuru
  const filters = `${f.key}-${f.query}`;
  const [open, setOpen] = useState<{ filters: string; count: Record<string, number> }>({ filters, count: {} });
  const count = open.filters === filters ? open.count : {};
  const list = [...f.results].sort((a, b) => a.hours - b.hours);
  const groups = buckets
    .map((b, i) => ({ ...b, items: list.filter((p) => p.hours < b.max && (i === 0 || p.hours >= buckets[i - 1].max)) }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="shell">
      {packs.length > 0 && <PackToolbar f={f} placeholder="Search the new packs…" sorted={false} />}

      <div key={f.key} className="cfs-swap mt-10">
        {groups.length === 0 && (
          <EmptyList title={packs.length ? "No new packs match these filters" : "No new packs this month"} text="Ask for what you need, or look through all packs." query={f.query} onClear={f.active ? f.clear : undefined} />
        )}

        {groups.map((g) => {
          const shown = count[g.id] ?? STEP;
          // Phone pe pehli baar sirf 4 har din (QA, 13 Dec: bahut lamba page). CSS se chhupte hain, "Show more" dabate hi normal
          const first = count[g.id] === undefined;
          const show = (n: number) => setOpen({ filters, count: { ...count, [g.id]: n } });
          return (
            <section key={g.id} aria-labelledby={`fresh-${g.id}`} className="grid grid-cols-1 lg:grid-cols-[200px_minmax(0,1fr)]">
              {/* Left: din ka label, lakeer pe ek dot (lg+). Aaj wala dot lime + pulse */}
              <div className="relative pb-4 lg:border-r lg:border-white/[0.08] lg:pr-8 lg:pb-14">
                <span aria-hidden className={cn("absolute top-1.5 -right-[5px] hidden size-[9px] rounded-full ring-4 ring-[#08090a] lg:block", g.id === "today" ? "cfn-live bg-accent-400" : "bg-white/30")} />
                <div className="lg:sticky lg:top-[170px]">
                  <h2 id={`fresh-${g.id}`} className="font-display text-[1.35rem] leading-none font-bold tracking-[-0.025em]">
                    {g.label}
                  </h2>
                  <p className="mt-2 text-[12.5px] text-white/50">
                    {countOf(g.items.length, "pack")}, {g.note}
                  </p>
                </div>
              </div>

              <div className="pb-14 lg:pl-8">
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 min-[1800px]:grid-cols-4">
                  {g.items.slice(0, shown).map((p) => (
                    <li key={p.id} className={cn(first && "max-sm:nth-[n+5]:hidden")}>
                      <PackTicket p={p} />
                    </li>
                  ))}
                </ul>
                {/* Pehli baar phone pe 4 dikhte hain, isliye wahan button aur ginti alag */}
                {first && (
                  <div className="sm:hidden">
                    <ShowMore left={g.items.length - PHONE_FIRST} onMore={() => show(STEP)} />
                  </div>
                )}
                <div className={cn(first && "max-sm:hidden")}>
                  <ShowMore left={g.items.length - shown} onMore={() => show(shown + STEP)} />
                </div>
              </div>
            </section>
          );
        })}

        {groups.length > 0 && (
          <Link
            href="/packs"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/12 px-5 text-[13px] font-medium text-white/85 transition-colors hover:border-accent-400/50 hover:text-white lg:ml-[232px]"
          >
            See all packs <ArrowRight className="size-4" />
          </Link>
        )}
      </div>
    </div>
  );
}
