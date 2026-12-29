"use client";

import { Suspense, useEffect, useState } from "react";
import { ArrowUpRight, Check, ChevronUp, Scissors, Star } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { Skeleton } from "@/components/ui/skeleton";
import type { RequestListItem } from "@/db/queries/requests";
import { authClient, signInWithDiscord } from "@/lib/auth-client";
import type { RequestStatus } from "@/lib/request-rules";
import { cn, countOf, formatCount } from "@/lib/utils";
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
 * Phase 6: asli. Ek member ek vote (/api/requests, Discord login). Page cached hai, isliye member ke +1 aur nayi
 * request browser yahan khud jodta hai.
 */
export function RequestDesk({ requests: initial }: { requests: RequestListItem[] }) {
  const { data: session } = authClient.useSession();
  const [added, setAdded] = useState<RequestListItem[]>([]);
  const [voted, setVoted] = useState<Set<number>>(new Set());
  // Server ki taaza ginti (vote ke jawab se); baaki cached page wali
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [lane, setLane] = useState<Lane>("open");
  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    fetch("/api/requests", { cache: "no-store" })
      .then((r) => r.json() as Promise<{ voted: number[] }>)
      .then((d) => alive && setVoted(new Set(d.voted)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [userId]);

  const requests = [...added.filter((a) => !initial.some((r) => r.id === a.id)), ...initial];
  const votes = (r: RequestListItem) => counts[r.id] ?? r.votes;

  const vote = async (id: number, on: boolean) => {
    if (!session) return signInWithDiscord();
    setError(null);
    const before = { voted, counts };
    const r = requests.find((x) => x.id === id);
    // Turant dikhao, server mana kare toh wapas
    setVoted((v) => {
      const next = new Set(v);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
    if (r) setCounts((c) => ({ ...c, [id]: Math.max(0, votes(r) + (on ? 1 : -1)) }));
    try {
      const res = await fetch("/api/requests", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "vote", id, on }) });
      const body = (await res.json()) as { ok: boolean; votes?: number; message?: string };
      if (!body.ok) throw new Error(body.message);
      setCounts((c) => ({ ...c, [id]: body.votes ?? 0 }));
    } catch (e) {
      setVoted(before.voted);
      setCounts(before.counts);
      setError((e as Error).message || "Couldn't save your vote. Try again.");
    }
  };
  const toggle = (id: number) => vote(id, !voted.has(id));
  const onAdded = (item: RequestListItem, merged: boolean) => {
    setVoted((v) => new Set(v).add(item.id));
    if (merged) setCounts((c) => ({ ...c, [item.id]: item.votes }));
    else setAdded((a) => [item, ...a]);
  };
  // Priority pehle, phir votes (server bhi yahi order deta hai)
  const byLane = (id: Lane) => requests.filter((r) => r.status === id).sort((a, b) => b.priority - a.priority || votes(b) - votes(a));

  // Is mahine sabse zyada maange gaye (client, 27 Dec). Ek vote = khud maangne wala, isliye kam se kam 2; 3 se kam hon toh hissa nahi
  const wanted = requests.filter((r) => (r.status === "open" || r.status === "in-progress") && r.month >= 2).sort((a, b) => b.month - a.month || votes(b) - votes(a));
  // Poori lines (3 ya 6), akela card nahi
  const top = wanted.slice(0, wanted.length >= 6 ? 6 : 3);

  return (
    <>
      <Suspense fallback={<Skeleton className="mx-auto h-16 max-w-3xl rounded-2xl" />}>
        <RequestComposer requests={requests} onPlusOne={(id) => !voted.has(id) && vote(id, true)} onAdded={onAdded} />
      </Suspense>

      {wanted.length >= 3 && (
        <section className="mt-14">
          <CfHeading title="Most requested this month" text="Ranked by the members who asked for it since the 1st." />
          <ol className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {top.map((r, i) => (
              <li key={r.id}>
                <Card r={r} rank={i + 1} votes={votes(r)} on={voted.has(r.id)} onVote={() => toggle(r.id)} note={`${countOf(r.month, "member")} this month`} />
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="mt-14">
        <CfHeading id="queue" title="The queue" text="Every request, from your idea to a finished pack." />
        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-rose-400/10 px-3.5 py-2.5 text-[13px] text-rose-200">
            {error}
          </p>
        )}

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

        <div className="mt-5 grid grid-cols-1 gap-4 lg:mt-6 lg:grid-cols-3">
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

function Card({ r, rank, votes, on, onVote, note }: { r: RequestListItem; rank: number; votes: number; on: boolean; onVote: () => void; note?: string }) {
  // "Toji Fushiguro — Hidden Inventory arc" → naam "Toji Fushiguro", detail "Hidden Inventory arc"
  const [name, detail] = r.title.split(" — ");
  const meta = [note, r.source_name, r.category_label, !note && r.ago].filter(Boolean).join(" · ");

  return (
    <div
      className={cn(
        "relative flex h-full items-center gap-3 overflow-hidden rounded-xl border border-white/[0.06] bg-[#0e0f10] p-3 transition-colors",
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
        <p className="flex min-w-0 items-center gap-1.5 text-[13.5px] font-semibold text-white">
          {r.status === "open" && <span className="font-mono text-[11px] font-normal text-white/35">#{rank}</span>}
          <span className="truncate">{name}</span>
          {r.priority === 1 && (
            <span title="Priority request (Premium or server booster)" className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-amber-300/12 px-1.5 py-0.5 font-mono text-[9.5px] font-medium tracking-[0.08em] text-amber-200 uppercase">
              <Star className="size-2.5" /> Priority
            </span>
          )}
        </p>
        {detail && <p className="truncate text-[12px] text-white/55">{detail}</p>}
        <p className="mt-0.5 truncate text-[12px] text-white/50">{meta}</p>
        {r.status === "in-progress" && (
          <span aria-hidden className="mt-2 block h-1 overflow-hidden rounded-full bg-white/[0.06]">
            <span className="cfq-bar block h-full w-2/5 rounded-full bg-amber-300/80" />
          </span>
        )}
      </div>

      {r.status === "done" && (
        <Link
          href={r.pack_id ? `/pack/${r.pack_id}` : `/search?q=${encodeURIComponent(name)}`}
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-white/[0.05] px-2.5 text-[12px] text-white/80 ring-1 ring-white/[0.08] hover:bg-accent-400 hover:text-on-accent"
        >
          Get it <ArrowUpRight className="size-3.5" />
        </Link>
      )}
    </div>
  );
}
