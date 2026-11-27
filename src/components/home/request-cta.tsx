"use client";

import { useState } from "react";
import { ArrowRight, Check, ChevronUp, Clock, MessageSquarePlus, Sparkles } from "lucide-react";
import { requests } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

const statusUi = {
  open: { label: "Open", className: "bg-white/[0.06] text-white/60 ring-white/10", icon: Clock },
  "in-progress": { label: "In progress", className: "bg-amber-400/12 text-amber-300 ring-amber-300/25", icon: Sparkles },
  done: { label: "Uploaded", className: "bg-emerald-400/12 text-emerald-300 ring-emerald-300/25", icon: Check },
} as const;

export function RequestCta() {
  const [value, setValue] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const [voted, setVoted] = useState<Record<number, boolean>>({});

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!value.trim()) return;
    setSent(value.trim());
    setValue("");
  };

  return (
    <section id="request" className="mx-auto max-w-6xl scroll-mt-24 px-5 sm:px-8">
      <div className="relative overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02] p-6 sm:p-8 lg:p-10">
        {/* aurora */}
        <div className="pointer-events-none absolute -top-40 -left-24 size-[420px] rounded-full bg-accent-600/15 blur-[110px]" />
        <div className="relative grid grid-cols-[minmax(0,1fr)] items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12">
          <div>
            <p className="eyebrow flex items-center gap-2 text-[10px]">
              <MessageSquarePlus className="size-3" /> Pack requests
            </p>
            <h2 className="mt-3 font-display text-[clamp(1.4rem,2.6vw,2rem)] leading-[1.1] font-bold tracking-[-0.025em] text-balance text-white">
              Can&apos;t find your character? Request it.
            </h2>
            <p className="mt-3 max-w-md text-[14px] leading-relaxed text-(--subtle)">
              Tell us the character, movie, anime or game. The most-voted requests get cut, upscaled and uploaded first —
              usually within the week.
            </p>

            <form onSubmit={submit} className="mt-6 flex max-w-md flex-col gap-2 sm:flex-row sm:rounded-full sm:bg-ink-950/50 sm:p-1 sm:ring-1 sm:ring-white/10">
              <label htmlFor="request-input" className="sr-only">
                What should we upload?
              </label>
              <input
                id="request-input"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="e.g. Toji Fushiguro, Patrick Bateman…"
                className="h-11 w-full min-w-0 rounded-full bg-ink-950/50 px-4 text-[14px] text-white ring-1 ring-white/10 outline-none placeholder:text-white/30 focus:ring-accent-400/60 sm:h-10 sm:flex-1 sm:bg-transparent sm:ring-0"
              />
              <button
                type="submit"
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-accent-gradient px-5 text-[13px] font-semibold text-white transition-transform active:scale-[0.97] sm:h-10"
              >
                Send request <ArrowRight className="size-3.5" />
              </button>
            </form>
            <p
              aria-live="polite"
              className={cn(
                "mt-3 flex items-center gap-2 text-[13px] text-emerald-300 transition-opacity duration-300",
                sent ? "opacity-100" : "opacity-0",
              )}
            >
              <Check className="size-4" /> Got it — “{sent}” is in the queue.
            </p>
          </div>

          <div className="rounded-xl border border-white/[0.07] bg-ink-950/60 p-2.5 sm:p-3">
            <div className="flex items-center justify-between px-1.5 pt-1 pb-2.5">
              <p className="text-[14px] font-semibold text-white">Most requested</p>
              <span className="font-mono text-[10.5px] tracking-[0.14em] text-(--subtle) uppercase">This week</span>
            </div>
            <ul className="divide-y divide-white/[0.05]">
              {requests.map((r, i) => {
                const s = statusUi[r.status];
                return (
                  <li
                    key={r.title}
                    className="flex items-center gap-3 px-1.5 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => setVoted((v) => ({ ...v, [i]: !v[i] }))}
                      aria-pressed={!!voted[i]}
                      aria-label={`Upvote ${r.title}`}
                      className={cn(
                        "flex w-10 shrink-0 flex-col items-center rounded-lg py-1 ring-1 transition-colors duration-300",
                        voted[i]
                          ? "bg-accent-500/20 text-accent-100 ring-accent-400/40"
                          : "text-white/55 ring-white/10 hover:text-white",
                      )}
                    >
                      <ChevronUp className="size-3.5" />
                      <span className="font-mono text-[10.5px]">{r.votes + (voted[i] ? 1 : 0)}</span>
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-white/90">{r.title}</p>
                      <p className="truncate text-[11.5px] text-white/40">{r.source}</p>
                    </div>
                    <span
                      className={cn(
                        "hidden shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[9.5px] ring-1 sm:inline-flex",
                        s.className,
                      )}
                    >
                      <s.icon className="size-3" />
                      {s.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
