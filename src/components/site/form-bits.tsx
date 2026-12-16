"use client";

import { cn } from "@/lib/utils";

// Forms ke chhote shared pieces (upload form, creator application): input ka style, label + hint, segmented.

export const input =
  "h-11 w-full rounded-xl border border-white/10 bg-[#0f1011] px-3.5 text-[14px] text-white outline-none transition-colors placeholder:text-white/30 focus:border-accent-400/60 disabled:opacity-40";
export const primaryBtn =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-accent-400 px-4 text-[13.5px] font-semibold text-on-accent transition-colors hover:bg-accent-300 disabled:cursor-not-allowed disabled:bg-white/[0.07] disabled:text-white/35";

export function Field({ label, hint, className, children }: { label: string; hint?: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={cn("block min-w-0", className)}>
      <span className="mb-1.5 block text-[12.5px] font-medium text-white/75">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-[11.5px] leading-snug text-white/40">{hint}</span>}
    </label>
  );
}

export function Segmented({ value, options, onChange }: { value: string; options: [value: string, label: string][]; onChange: (v: string) => void }) {
  return (
    <div role="radiogroup" className="flex h-11 gap-1 rounded-xl border border-white/10 bg-[#0f1011] p-1">
      {options.map(([v, l]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={cn("min-w-0 flex-1 rounded-lg px-2 text-[13px] whitespace-nowrap transition-colors max-[360px]:px-0.5 max-[360px]:text-[12px]", value === v ? "bg-accent-400 font-semibold text-on-accent" : "text-white/60 hover:bg-white/[0.05] hover:text-white")}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
