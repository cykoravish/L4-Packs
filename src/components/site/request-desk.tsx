"use client";

import { Suspense, useState } from "react";
import { ArrowUpRight, Check, ChevronUp, Scissors } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { Skeleton } from "@/components/ui/skeleton";
import type { RequestListItem } from "@/db/queries/requests";
import type { RequestStatus } from "@/db/types";
import { cn, formatCount } from "@/lib/utils";
import { CfHeading } from "./cf";
import { RequestComposer } from "./request-composer";

type Lane = Exclude<RequestStatus, "rejected">;
const lanes: { id: Lane; label: string; text: string }[] = [
  { id: "open", label: "Queued", text: "+1 what you want next" },
  { id: "in-progress", label: "Cutting now", text: "On the timeline right now" },
  { id: "done", label: "Just dropped", text: "Requested, cut and live" },
];

/**
 * /request ka client hissa: upar composer, neeche queue ke teen lanes (Queued → Cutting now →
 * Just dropped), jaise ek production pipeline. "+1" dono jagah se chalta hai, isliye state yahan.
 * +1 abhi browser tak (ek user ek vote: request_votes table, Discord login ke saath Phase E).
 */
export function RequestDesk({ requests }: { requests: RequestListItem[] }) {
  const [voted, setVoted] = useState<Set<number>>(new Set());
  const [lane, setLane] = useState<Lane>("open");
  const toggle = (id: number) =>
    setVoted((v) => {
      const next = new Set(v);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const votes = (r: RequestListItem) => r.votes + (voted.has(r.id) ? 1 : 0);
  const byLane = (id: Lane) => requests.filter((r) => r.status === id).sort((a, b) => votes(b) - votes(a));

  return (
    <>
      <Suspense fallback={<Skeleton className="mx-auto h-16 max-w-3xl rounded-2xl" />}>
        <RequestComposer requests={requests} onPlusOne={(id) => !voted.has(id) && toggle(id)} />
      </Suspense>

      <section className="mt-20">
        <CfHeading id="queue" title="The queue" text="Every request, from your idea to a finished pack." />

        {/* Phone: ek lane dikhta hai, upar switch. lg+: teeno saath */}
        <div role="tablist" aria-label="Queue lane" className="mt-5 flex gap-1 rounded-2xl border border-white/[0.07] bg-[#0c0d0e]/70 p-1 lg:hidden">
          {lanes.map((l) => (
            <button
              key={l.id}
              role="tab"
              type="button"
              aria-selected={lane === l.id}
              onClick={() => setLane(l.id)}
              className={cn(
                "flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl text-[12.5px] whitespace-nowrap transition-colors",
                lane === l.id ? "bg-accent-400 font-semibold text-on-accent" : "text-white/60",
              )}
            >
              {l.label}
              <span className={cn("font-mono text-[10px]", lane === l.id ? "text-on-accent/60" : "text-white/35")}>{byLane(l.id).length}</span>
            </button>
          ))}
        </div>

        <div className="mt-5 grid gap-4 lg:mt-6 lg:grid-cols-3">
          {lanes.map((l) => {
            const list = byLane(l.id);
            return (
              <div key={l.id} className={cn("rounded-2xl border border-white/[0.07] bg-white/[0.015] p-1.5", lane !== l.id && "max-lg:hidden")}>
                <header className="flex items-center gap-2 px-2.5 pt-2 pb-2.5">
                  <span className={cn("size-2 rounded-full", l.id === "open" ? "bg-white/40" : l.id === "in-progress" ? "cfq-live bg-amber-300" : "bg-accent-400")} />
                  <h3 className="text-[14px] font-semibold text-white">{l.label}</h3>
                  <span className="font-mono text-[10.5px] text-white/35">{list.length}</span>
                  <span className="ml-auto text-[11.5px] text-white/35 max-xl:hidden">{l.text}</span>
                </header>
                <ol className="space-y-1.5">
                  {list.map((r, i) => (
                    <li key={r.id} className="cfs-row-in" style={{ ["--i" as string]: Math.min(i, 10) }}>
                      <Card r={r} rank={i + 1} votes={votes(r)} on={voted.has(r.id)} onVote={() => toggle(r.id)} />
                    </li>
                  ))}
                  {list.length === 0 && <li className="px-3 py-8 text-center text-[13px] text-white/40">Nothing here right now.</li>}
                </ol>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}

function Card({ r, rank, votes, on, onVote }: { r: RequestListItem; rank: number; votes: number; on: boolean; onVote: () => void }) {
  // "Toji Fushiguro — Hidden Inventory arc" → naam "Toji Fushiguro", detail "Hidden Inventory arc"
  const [name, detail] = r.title.split(" — ");
  const meta = [r.source_name, r.category_label, r.ago].filter(Boolean).join(" · ");

  return (
    <div
      className={cn(
        "relative flex items-center gap-3 overflow-hidden rounded-xl border border-white/[0.06] bg-[#0e0f10] p-3 transition-colors",
        r.status === "open" && "hover:border-white/15",
      )}
    >
      {r.status === "open" && (
        <button
          type="button"
          onClick={onVote}
          aria-pressed={on}
          aria-label={`+1 ${r.title}`}
          className={cn(
            "flex w-11 shrink-0 flex-col items-center rounded-lg py-1.5 ring-1 transition-colors",
            on ? "bg-accent-400 text-on-accent ring-accent-400" : "text-white/60 ring-white/10 hover:text-white hover:ring-white/25",
          )}
        >
          <ChevronUp className="size-4" />
          <span className="font-mono text-[11px] font-semibold">{formatCount(votes)}</span>
        </button>
      )}
      {r.status === "in-progress" && (
        <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-amber-300/10 text-amber-300">
          <Scissors className="size-4.5" />
        </span>
      )}
      {r.status === "done" && (
        <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-accent-400/12 text-accent-300">
          <Check className="size-4.5" />
        </span>
      )}

      <div className="min-w-0 flex-1">
        <p className="truncate text-[13.5px] font-semibold text-white">
          {r.status === "open" && <span className="mr-1.5 font-mono text-[11px] font-normal text-white/35">#{rank}</span>}
          {name}
        </p>
        {detail && <p className="truncate text-[12px] text-white/55">{detail}</p>}
        <p className="mt-0.5 truncate font-mono text-[10.5px] text-white/40">{meta}</p>
        {r.status === "in-progress" && (
          <span aria-hidden className="mt-2 block h-1 overflow-hidden rounded-full bg-white/[0.06]">
            <span className="cfq-bar block h-full w-2/5 rounded-full bg-amber-300/80" />
          </span>
        )}
      </div>

      {r.status === "done" && (
        <Link
          href={`/search?q=${encodeURIComponent(name)}`}
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-white/[0.05] px-2.5 text-[12px] text-white/80 ring-1 ring-white/[0.08] hover:bg-accent-400 hover:text-on-accent"
        >
          Get it <ArrowUpRight className="size-3.5" />
        </Link>
      )}
    </div>
  );
}
