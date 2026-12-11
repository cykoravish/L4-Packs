import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

// Toolbars ke chhote shared controls (source page ke packs, category page ki title library).

/** Native select, toolbar wale look mein (h-9, rounded-xl, lime focus ring) */
export function ToolbarSelect({
  label,
  value,
  onChange,
  options,
  className,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
  className?: string;
}) {
  return (
    <label
      className={cn(
        "relative h-9 shrink-0 items-center rounded-xl bg-white/[0.04] ring-1 ring-white/[0.06] transition-shadow focus-within:ring-accent-400/50",
        className,
      )}
    >
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="h-full cursor-pointer appearance-none bg-transparent pr-8 pl-3 text-[12.5px] text-white/80 outline-none">
        {options.map(([v, l]) => (
          <option key={v} value={v} className="bg-[#111213]">
            {l}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 size-3.5 text-white/45" />
    </label>
  );
}
