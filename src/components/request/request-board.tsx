"use client";

import { useState } from "react";
import { Check, ChevronUp, Clock, Sparkles } from "lucide-react";
import { getCategory, requests, type RequestStatus } from "@/lib/mock-data";
import { FilterChip } from "@/components/browse/filter-chip";
import { cn } from "@/lib/utils";

const statusUi: Record<RequestStatus, { label: string; className: string; icon: typeof Clock }> = {
  open: { label: "Open", className: "bg-white/[0.06] text-white/60 ring-white/10", icon: Clock },
  "in-progress": { label: "In progress", className: "bg-amber-400/12 text-amber-300 ring-amber-300/25", icon: Sparkles },
  done: { label: "Uploaded", className: "bg-accent-400/12 text-accent-300 ring-accent-400/25", icon: Check },
};

const filters: { id: "all" | RequestStatus; label: string }[] = [
  { id: "all", label: "All" },
  { id: "open", label: "Open" },
  { id: "in-progress", label: "In progress" },
  { id: "done", label: "Uploaded" },
];

/** Most-requested board with local upvotes (votes persist once requests live in Postgres). */
export function RequestBoard() {
  const [filter, setFilter] = useState<(typeof filters)[number]["id"]>("all");
  const [voted, setVoted] = useState<Record<string, boolean>>({});

  const list = requests
    .filter((r) => filter === "all" || r.status === filter)
    .sort((a, b) => b.votes + (voted[b.id] ? 1 : 0) - (a.votes + (voted[a.id] ? 1 : 0)));

  return (
    <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 px-1 pt-1">
        <h2 className="font-display text-[18px] font-bold text-white">Most requested</h2>
        <span className="font-mono text-[10.5px] tracking-[0.14em] text-white/35 uppercase">Vote to bump</span>
      </div>

      <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto px-1">
        {filters.map((f) => (
          <FilterChip key={f.id} active={filter === f.id} onClick={() => setFilter(f.id)}>
            {f.label}
          </FilterChip>
        ))}
      </div>

      <ul className="mt-3 divide-y divide-white/[0.05]">
        {list.map((r) => {
          const s = statusUi[r.status];
          const on = !!voted[r.id];
          return (
            <li key={r.id} className="flex items-center gap-3 px-1 py-3">
              <button
                type="button"
                onClick={() => setVoted((v) => ({ ...v, [r.id]: !v[r.id] }))}
                aria-pressed={on}
                aria-label={`Upvote ${r.title}`}
                disabled={r.status === "done"}
                className={cn(
                  "flex w-11 shrink-0 flex-col items-center rounded-xl py-1.5 ring-1 transition-colors duration-300 disabled:opacity-40",
                  on ? "bg-accent-400/15 text-accent-200 ring-accent-400/40" : "text-white/55 ring-white/10 hover:text-white",
                )}
              >
                <ChevronUp className="size-4" />
                <span className="font-mono text-[11px]">{r.votes + (on ? 1 : 0)}</span>
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium text-white/90">{r.title}</p>
                <p className="mt-0.5 truncate font-mono text-[11px] text-white/40">
                  {r.source} · {getCategory(r.category).label} · {r.ago}
                </p>
              </div>
              <span
                className={cn(
                  "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] ring-1",
                  s.className,
                )}
              >
                <s.icon className="size-3" />
                <span className="max-sm:hidden">{s.label}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
