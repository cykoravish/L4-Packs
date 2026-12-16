"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

// Approval queue aur All content: rows chunna + neeche ki bar

export function useSelection<T extends { ref: string }>(rows: T[]) {
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  // Jo row list se chali gayi woh chunaav se bhi gayi
  const picked = rows.filter((r) => chosen.has(r.ref));
  const all = rows.length > 0 && picked.length === rows.length;
  return {
    picked,
    all,
    has: (ref: string) => chosen.has(ref),
    clear: () => setChosen(new Set()),
    toggleAll: () => setChosen(all ? new Set() : new Set(rows.map((r) => r.ref))),
    toggle: (ref: string) =>
      setChosen((c) => {
        const next = new Set(c);
        if (!next.delete(ref)) next.add(ref);
        return next;
      }),
  };
}

export function SelectAll({ all, onToggle }: { all: boolean; onToggle: () => void }) {
  return (
    <label className="flex h-10 cursor-pointer items-center gap-3 pl-4 text-[13px] text-white/65">
      <input type="checkbox" checked={all} onChange={onToggle} className="size-4.5 accent-accent-400" />
      {all ? "Clear" : "Select all on this page"}
    </label>
  );
}

export function SelectRow({ title, checked, onToggle }: { title: string; checked: boolean; onToggle: () => void }) {
  return (
    <label className="-my-3 -ml-4 grid shrink-0 cursor-pointer place-items-center self-stretch pl-4">
      <input type="checkbox" aria-label={`Select ${title}`} checked={checked} onChange={onToggle} className="size-4.5 accent-accent-400" />
    </label>
  );
}

export type BarAction = { label: string; tone: "quiet" | "line" | "main" | "danger"; onClick: () => void };
const tones: Record<BarAction["tone"], string> = {
  quiet: "text-white/70 hover:text-white",
  line: "border border-white/12 text-white/85 hover:border-white/30",
  main: "bg-accent-400 font-semibold text-on-accent hover:bg-accent-300",
  danger: "text-rose-200 hover:bg-rose-400/10",
};

export function SelectionBar({ count, actions, busy = false }: { count: number; actions: BarAction[]; busy?: boolean }) {
  if (!count) return null;
  return (
    <div role="region" aria-label="Selected uploads" className="glass-strong sticky bottom-3 z-30 mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl border border-white/12 px-4 py-3 shadow-2xl shadow-black/60">
      <p className="text-[13.5px] font-medium tabular-nums">{count} selected</p>
      <div className="flex gap-2">
        {actions.map((a) => (
          <button key={a.label} type="button" disabled={busy} onClick={a.onClick} className={cn("h-10 rounded-xl px-3.5 text-[13.5px] transition-colors disabled:opacity-50", tones[a.tone])}>
            {a.label}
          </button>
        ))}
      </div>
    </div>
  );
}
