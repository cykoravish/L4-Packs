import { Check, RefreshCw, Scissors, Sparkles, type LucideIcon } from "lucide-react";
import { typeLabel, type PackType, type SourceStatus } from "@/lib/catalog";
import { cn } from "@/lib/utils";

/** Har status ka apna bhara hua rang + nishaan: door se pehchaan mein aaye (client, 29 Dec) */
const statusStyles: Record<SourceStatus, { label: string; icon: LucideIcon; className: string }> = {
  new: { label: "New", icon: Sparkles, className: "bg-accent-400 text-on-accent" },
  working: { label: "Working on it", icon: Scissors, className: "bg-amber-300 text-amber-950" },
  remaking: { label: "Remaking", icon: RefreshCw, className: "bg-sky-300 text-sky-950" },
  completed: { label: "Completed", icon: Check, className: "bg-emerald-400 text-emerald-950" },
};

export function StatusBadge({ status, className }: { status: SourceStatus; className?: string }) {
  const s = statusStyles[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] leading-none font-bold whitespace-nowrap shadow-[0_4px_14px_-2px_rgb(0_0_0/0.75)]",
        s.className,
        className,
      )}
    >
      <s.icon aria-hidden className="size-3" strokeWidth={2.6} />
      {s.label}
    </span>
  );
}

/** Pack kisi YouTube video se bana (client, 29 Dec): laal badge. Channel ka credit: site/youtube-credit.tsx */
export function YoutubeBadge({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-md bg-[#e60023] px-1.5 py-1 text-[10px] leading-none font-bold tracking-[0.04em] whitespace-nowrap text-white", className)}>
      <svg viewBox="0 0 10 10" aria-hidden className="size-2 fill-current">
        <path d="M2 .8v8.4L9.2 5z" />
      </svg>
      YOUTUBE
    </span>
  );
}

export function TypeBadge({ type, className }: { type: PackType; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-ink-950/75 px-2 py-0.5 font-mono text-[9.5px] font-medium tracking-[0.1em] text-white/85 uppercase backdrop-blur-sm",
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", type === "scenepack" ? "bg-accent-400" : type === "intro" ? "bg-sky-300" : "bg-white/80")} />
      {typeLabel[type]}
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
