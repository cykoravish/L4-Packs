"use client";

import { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { packTypes, type CategoryId, type PackType } from "@/lib/catalog";
import { cn } from "@/lib/utils";
import { PackTicket } from "./cf";
import type { ListPack } from "./pack-bits";
import { useSiteData } from "./site-data";
import { KitChip } from "./kit";
import { ToolbarSelect } from "./toolbar";
import { ClearFilters } from "./empty-list";
import { oneOf, useUrlState } from "./use-url-state";

const STEP = 12;
const PHONE_FIRST = 4;

// Timeline ke khaane: kitne ghante tak kaunsa
const buckets = [
  { id: "today", label: "Today", note: "last 24h", max: 24 },
  { id: "yesterday", label: "Yesterday", note: "1 day ago", max: 48 },
  { id: "week", label: "Earlier this week", note: "2–7 days ago", max: 24 * 7 },
  { id: "month", label: "This month", note: "1–4 weeks ago", max: 24 * 30 },
] as const;

type TypeFilter = "all" | PackType;
const typeLabels: [TypeFilter, string][] = [["all", "All drops"], ...packTypes];
const defaults = { type: "all", category: "all" };

/**
 * /new ki timeline: packs din ke hisaab se (Today → This month). lg pe left mein sticky din ka label
 * ek patli lakeer pe, right mein tickets; har khaane ka apna "Show more". Upar type chips + category.
 */
export function FreshTimeline({ packs }: { packs: ListPack[] }) {
  const { categories } = useSiteData();
  const { values, set, active, clear } = useUrlState(defaults);
  const type = oneOf(values.type, typeLabels.map(([t]) => t), "all");
  const category = oneOf(values.category, categories.map((c) => c.id), "all" as CategoryId | "all");
  const [open, setOpen] = useState<Record<string, number>>({});

  // Ek baar: har pack ke ghante (sort + khaane ke liye)
  const recent = useMemo(
    () =>
      packs
        .map((p) => ({ p, hours: p.hours, category: p.category }))
        .filter((x) => x.hours < 24 * 30)
        .sort((a, b) => a.hours - b.hours || b.p.downloads - a.p.downloads),
    [packs],
  );

  const list = recent.filter((x) => (type === "all" || x.p.type === type) && (category === "all" || x.category === category));
  const groups = buckets
    .map((b, i) => ({ ...b, items: list.filter((x) => x.hours < b.max && (i === 0 || x.hours >= buckets[i - 1].max)) }))
    .filter((g) => g.items.length > 0);

  const reset = (fn: () => void) => {
    fn();
    setOpen({});
  };

  return (
    <div className="shell">
      {/* -------- Toolbar: type chips + category -------- */}
      <div className="@container z-30 -mx-1.5 rounded-2xl border border-white/[0.07] bg-[#0c0d0e]/[0.97] p-1.5 shadow-[0_18px_40px_-26px_rgb(0_0_0/0.9)] backdrop-blur-xl md:sticky md:top-[62px]">
        <div className="flex items-center gap-1.5">
          <div role="group" aria-label="Pack type" className="cfs-chips no-scrollbar flex min-w-0 flex-1 gap-1 overflow-x-auto">
            {typeLabels
              .filter(([id]) => id === "all" || id === type || recent.some((x) => x.p.type === id))
              .map(([id, label]) => (
                <KitChip key={id} on={type === id} onClick={() => reset(() => set({ type: id }))} label={label} />
              ))}
            {active > 0 && <ClearFilters count={active} onClear={() => reset(clear)} />}
          </div>
          <ToolbarSelect
            label="Category"
            value={category}
            onChange={(v) => reset(() => set({ category: v }))}
            options={[["all", "All categories"], ...categories.filter((c) => c.id === category || recent.some((x) => x.category === c.id)).map((c) => [c.id, c.plural] as [string, string])]}
            className={cn("flex max-[420px]:max-w-[42%] [&>select]:w-full", category !== "all" && "ring-accent-400/50")}
          />
          <span className="hidden px-2 font-mono text-[11px] whitespace-nowrap text-white/40 @min-[640px]:inline">
            <span className="text-white/80">{list.length}</span> drops
          </span>
        </div>
      </div>

      {/* -------- Timeline -------- */}
      <div key={`${type}-${category}`} className="cfs-swap mt-10">
        {groups.length === 0 && (
          <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/10 px-6 py-14 text-center">
            <p className="font-display text-[18px] font-bold text-white">Nothing new here this month</p>
            <p className="mt-1.5 text-[13.5px] text-white/50">Try another category, or ask for what you need.</p>
            <Link href="/request" className="mt-5 inline-flex h-9 items-center rounded-xl bg-accent-400 px-4 text-[13px] font-semibold text-on-accent">
              Request a pack
            </Link>
          </div>
        )}

        {groups.map((g) => {
          const shown = open[g.id] ?? STEP;
          // Phone pe pehli baar sirf 4 tickets har din (QA, 13 Dec: 4 din × 12 = bahut lamba page).
          // CSS se chhupte hain (SSR / hydration same), "Show more" dabate hi normal paging.
          const collapsed = open[g.id] === undefined;
          const moreDesktop = g.items.length > shown;
          const moreMobile = collapsed ? g.items.length > PHONE_FIRST : moreDesktop;
          return (
            <section key={g.id} aria-labelledby={`fresh-${g.id}`} className="grid lg:grid-cols-[200px_minmax(0,1fr)]">
              {/* Left: din ka label, lakeer pe ek dot (lg+). Aaj wala dot lime + pulse */}
              <div className="relative pb-4 lg:border-r lg:border-white/[0.08] lg:pr-8 lg:pb-14">
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-1.5 -right-[5px] hidden size-[9px] rounded-full ring-4 ring-[#08090a] lg:block",
                    g.id === "today" ? "cfn-live bg-accent-400" : "bg-white/30",
                  )}
                />
                <div className="lg:sticky lg:top-[130px]">
                  <h2 id={`fresh-${g.id}`} className="font-display text-[1.35rem] leading-none font-bold tracking-[-0.025em]">
                    {g.label}
                  </h2>
                  <p className="mt-2 font-mono text-[11px] text-white/45">
                    <span className="text-white/80">{g.items.length}</span> {g.items.length === 1 ? "drop" : "drops"} · {g.note}
                  </p>
                </div>
              </div>

              {/* Right: tickets */}
              <div className="pb-14 lg:pl-8">
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                  {g.items.slice(0, shown).map(({ p }) => (
                    <li key={p.id} className={cn(collapsed && "max-sm:nth-[n+5]:hidden")}>
                      <PackTicket p={p} />
                    </li>
                  ))}
                </ul>
                {(moreDesktop || moreMobile) && (
                  <button
                    type="button"
                    onClick={() => {
                      const phone = collapsed && matchMedia("(max-width: 639px)").matches;
                      setOpen((o) => ({ ...o, [g.id]: phone ? STEP : shown + STEP }));
                    }}
                    className={cn(!moreDesktop && "sm:hidden", !moreMobile && "max-sm:hidden", "mt-4 inline-flex h-9 items-center gap-2.5 rounded-xl border border-white/12 px-4 text-[12.5px] font-medium text-white/80 transition-colors hover:border-accent-400/50 hover:text-white")}
                  >
                    Show more
                    <span className="font-mono text-[11px] text-white/40">
                      {collapsed ? (
                        <>
                          <span className="sm:hidden">{g.items.length - PHONE_FIRST}</span>
                          <span className="max-sm:hidden">{g.items.length - shown}</span>
                        </>
                      ) : (
                        g.items.length - shown
                      )}{" "}
                      left
                    </span>
                  </button>
                )}
              </div>
            </section>
          );
        })}

        {groups.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-[200px_minmax(0,1fr)]">
            <div className="max-lg:hidden" />
            <div className="lg:pl-8">
              <Link
                href="/packs"
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/12 px-5 text-[13px] font-medium text-white/85 transition-colors hover:border-accent-400/50 hover:text-white"
              >
                Older drops are in the pack library <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
