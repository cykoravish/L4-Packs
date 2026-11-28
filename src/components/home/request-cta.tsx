"use client";

import { useState } from "react";
import { ArrowRight, Check, MessageSquarePlus } from "lucide-react";
import { cn } from "@/lib/utils";

/** Slim request strip: one line of copy + an inline form. The full request board lives on /requests later. */
export function RequestCta() {
  const [value, setValue] = useState("");
  const [sent, setSent] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!value.trim()) return;
    setSent(value.trim());
    setValue("");
  };

  return (
    <section id="request" className="shell scroll-mt-24">
      <div className="relative flex flex-col gap-4 overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between lg:gap-10 lg:px-6">
        <div className="pointer-events-none absolute -top-24 -left-16 size-64 rounded-full bg-accent-600/10 blur-[90px]" />

        <div className="relative flex items-center gap-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-500/15 text-accent-300 ring-1 ring-accent-400/25">
            <MessageSquarePlus className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-[17px] leading-tight font-bold tracking-[-0.01em] text-white sm:text-[19px]">
              Can&apos;t find your character?
            </h2>
            <p className="mt-1 text-[13.5px] text-(--subtle)">
              Request it — the most-asked packs get cut and uploaded first.
            </p>
          </div>
        </div>

        <div className="relative w-full lg:max-w-md">
          <form onSubmit={submit} className="flex gap-1.5 rounded-full bg-ink-950/60 p-1 ring-1 ring-white/10 focus-within:ring-accent-400/50">
            <label htmlFor="request-input" className="sr-only">
              What should we upload?
            </label>
            <input
              id="request-input"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="e.g. Toji Fushiguro, Patrick Bateman…"
              className="h-9 min-w-0 flex-1 bg-transparent pl-3.5 text-[13.5px] text-white outline-none placeholder:text-white/30"
            />
            <button
              type="submit"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-accent-gradient px-4 text-[13px] font-semibold text-on-accent transition-transform active:scale-[0.97]"
            >
              Request <ArrowRight className="size-3.5" />
            </button>
          </form>
          <p
            aria-live="polite"
            className={cn(
              "flex items-center gap-1.5 pl-3.5 text-[12.5px] text-emerald-300 transition-all duration-300",
              sent ? "mt-2 h-5 opacity-100" : "h-0 opacity-0",
            )}
          >
            <Check className="size-3.5" /> Got it — “{sent}” is in the queue.
          </p>
        </div>
      </div>
    </section>
  );
}
