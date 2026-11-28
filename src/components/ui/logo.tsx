import Link from "next/link";
import { cn } from "@/lib/utils";

/** Temporary wordmark until the client sends a real logo. */
export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <Link href="/" aria-label="L4PACKS home" className={cn("group inline-flex items-center gap-2.5", className)}>
      <span className="relative grid size-8 place-items-center overflow-hidden rounded-[10px] bg-accent-gradient transition-transform duration-500 ease-(--ease-spring) group-hover:rotate-[-6deg]">
        <span className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgb(255_255_255/0.4),transparent_55%)]" />
        <span className="relative font-display text-[13px] font-extrabold tracking-tight text-on-accent">L4</span>
      </span>
      {!compact && (
        <span className="font-display text-[17px] font-extrabold tracking-[-0.02em] text-white">
          L4<span className="text-accent-300">PACKS</span>
        </span>
      )}
    </Link>
  );
}
