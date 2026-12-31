"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, LoaderCircle } from "lucide-react";
import { listHref } from "./list-controls";

type Select = { name: string; label: string; value: string; options: [string, string][] };

/** Chips se zyada options ho (10 categories, sort): native select, badalte hi URL badalta hai. `keep` = baaki filters */
export function FilterSelects({ path, keep, selects }: { path: string; keep: Record<string, string | null>; selects: Select[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const current = Object.fromEntries(selects.map((s) => [s.name, s.value]));
  return selects.map((s) => (
    <label key={s.name} className="relative flex h-11 min-w-0 flex-1 items-center rounded-xl border border-white/10 bg-[#0f1011] transition-colors focus-within:border-accent-400/60 sm:flex-none lg:h-9">
      <span className="sr-only">{s.label}</span>
      <select
        value={s.value}
        onChange={(e) => start(() => router.replace(listHref(path, { ...keep, ...current, [s.name]: e.target.value }), { scroll: false }))}
        className="h-full w-full min-w-0 cursor-pointer appearance-none truncate bg-transparent pr-9 pl-3.5 text-[16px] text-white/85 outline-none sm:text-[13.5px]"
      >
        {s.options.map(([v, label]) => (
          <option key={v} value={v} className="bg-[#111213]">
            {label}
          </option>
        ))}
      </select>
      <span className="pointer-events-none absolute right-3 text-white/45">{pending ? <LoaderCircle className="size-4 animate-spin" /> : <ChevronDown className="size-4" />}</span>
    </label>
  ));
}
