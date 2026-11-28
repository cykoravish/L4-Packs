import type { PackType, SourceStatus } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

const statusStyles: Record<SourceStatus, { label: string; className: string }> = {
  new: { label: "New", className: "bg-accent-400 text-on-accent" },
  working: { label: "In progress", className: "bg-ink-950/80 text-white/85" },
  remaking: { label: "Remaking", className: "bg-ink-950/80 text-sky-200" },
};

export function StatusBadge({ status, className }: { status: SourceStatus; className?: string }) {
  const s = statusStyles[status];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded px-1.5 py-[2px] font-mono text-[9px] font-medium tracking-[0.1em] uppercase backdrop-blur-sm",
        s.className,
        className,
      )}
    >
      {s.label}
    </span>
  );
}

export function TypeBadge({ type, className }: { type: PackType; className?: string }) {
  const isScene = type === "scenepack";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-ink-950/75 px-2 py-0.5 font-mono text-[9.5px] font-medium tracking-[0.1em] text-white/85 uppercase backdrop-blur-sm",
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", isScene ? "bg-accent-400" : "bg-white/80")} />
      {isScene ? "Scenepack" : "Clip pack"}
    </span>
  );
}

export function QualityChip({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded bg-ink-950/75 px-1.5 py-0.5 font-mono text-[9.5px] font-medium tracking-wider text-white/85 backdrop-blur-sm",
        className,
      )}
    >
      {children}
    </span>
  );
}
