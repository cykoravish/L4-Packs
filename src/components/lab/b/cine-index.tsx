"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { cn } from "@/lib/utils";

export type IndexEntry = { id: string; label: string; href: string; count: string; poster: string; note: string };

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * "The Index": categories ek badi typographic list mein. Row pe hover karo toh us category ka
 * top poster cursor ke saath tairta hai (fixed element, transform sirf CSS variables se, re-render nahi).
 */
export function CineIndex({ entries }: { entries: IndexEntry[] }) {
  const floatRef = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);

  const move = (e: React.PointerEvent) => {
    const el = floatRef.current;
    if (!el) return;
    el.style.setProperty("--fx", `${e.clientX + 24}px`);
    el.style.setProperty("--fy", `${e.clientY - 120}px`);
    el.style.setProperty("--fr", `${((e.clientX / window.innerWidth) - 0.5) * 8}deg`);
  };

  return (
    <div onPointerMove={move} onPointerLeave={() => setHover(null)}>
      <ul className="border-t border-white/10">
        {entries.map((e, i) => (
          <li key={e.id}>
            <Link
              href={e.href}
              onPointerEnter={() => setHover(i)}
              className="cine-index-row group grid grid-cols-[2.5rem_1fr_auto] items-center gap-4 border-b border-white/10 py-4 sm:grid-cols-[3.5rem_1fr_1fr_auto] sm:py-5"
            >
              <span className="font-mono text-[11px] text-white/35">{pad(i + 1)}</span>
              <span className="cine-index-label font-display text-[1.7rem] leading-none font-extrabold tracking-[-0.03em] text-white sm:text-[2.4rem]">
                {e.label}
              </span>
              <span className="hidden text-[13px] text-white/45 sm:block">{e.note}</span>
              <span className="flex items-center gap-3 font-mono text-[11.5px] text-white/50">
                {e.count}
                <ArrowUpRight className="size-4 text-white/30 transition-[color,rotate] duration-500 group-hover:rotate-45 group-hover:text-accent-300" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div ref={floatRef} aria-hidden className="cine-float hidden md:block" data-on={hover !== null ? "" : undefined}>
        {entries.map((e, i) => (
          <div
            key={e.id}
            className={cn(
              "absolute inset-0 overflow-hidden rounded-md shadow-[0_30px_60px_-20px_rgb(0_0_0/0.9)] ring-1 ring-white/15 transition-opacity duration-300",
              hover === i ? "opacity-100" : "opacity-0",
            )}
          >
            <Image src={e.poster} alt="" fill sizes="168px" className="object-cover" />
          </div>
        ))}
      </div>
    </div>
  );
}
