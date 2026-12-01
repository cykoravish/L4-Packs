import { cn } from "@/lib/utils";

/** Pill used for sort options and pack filters. Active = solid white, like a selected tab. */
export function FilterChip({
  active,
  count,
  onClick,
  children,
}: {
  active: boolean;
  count?: number;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-medium whitespace-nowrap transition-[color,background-color,scale] duration-300 ease-(--ease-spring) active:scale-[0.94]",
        active
          ? "bg-white text-ink-950"
          : "bg-white/[0.04] text-white/65 ring-1 ring-white/10 hover:bg-white/[0.07] hover:text-white",
      )}
    >
      {children}
      {count !== undefined && (
        <span className={cn("font-mono text-[10.5px]", active ? "text-ink-950/55" : "text-white/35")}>{count}</span>
      )}
    </button>
  );
}

/** Small mono label in front of a row of chips ("SORT", "SEASON"…) */
export function FilterLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="w-full shrink-0 font-mono text-[10px] tracking-[0.16em] text-white/35 uppercase sm:w-20">
      {children}
    </span>
  );
}
