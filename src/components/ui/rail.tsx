"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { SectionHeading } from "./section-heading";
import { cn } from "@/lib/utils";

type RailProps = {
  eyebrow?: string;
  title: React.ReactNode;
  description?: string;
  href?: string;
  children: React.ReactNode;
  /** Extra classes for the scrolling track (gap etc.) */
  trackClassName?: string;
};

/**
 * Horizontal, scroll-snapping row with arrow controls and a progress bar.
 * Native scrolling (touch + trackpad friendly); arrows just scroll by ~one viewport.
 */
export function Rail({ eyebrow, title, description, href, children, trackClassName }: RailProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [visibleRatio, setVisibleRatio] = useState(1);
  const [edges, setEdges] = useState({ start: true, end: false });

  const measure = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setVisibleRatio(el.scrollWidth ? el.clientWidth / el.scrollWidth : 1);
    setProgress(max > 0 ? el.scrollLeft / max : 0);
    setEdges({ start: el.scrollLeft <= 4, end: el.scrollLeft >= max - 4 });
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", measure);
      ro.disconnect();
    };
  }, [measure]);

  const scrollBy = (dir: 1 | -1) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" });
  };

  const thumbWidth = Math.max(visibleRatio * 100, 12);

  return (
    <div>
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <SectionHeading
          eyebrow={eyebrow}
          title={title}
          description={description}
          href={href}
          actions={
            <div className="hidden items-center gap-1.5 sm:flex">
              <ArrowButton label="Scroll left" disabled={edges.start} onClick={() => scrollBy(-1)}>
                <ChevronLeft className="size-3.5" />
              </ArrowButton>
              <ArrowButton label="Scroll right" disabled={edges.end} onClick={() => scrollBy(1)}>
                <ChevronRight className="size-3.5" />
              </ArrowButton>
            </div>
          }
        />
      </div>

      <div
        ref={trackRef}
        className={cn(
          "no-scrollbar mt-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto overscroll-x-contain px-5 pt-1 pb-5 sm:scroll-px-8 sm:gap-4 sm:px-8",
          "xl:scroll-px-[max(2rem,calc((100vw-72rem)/2+2rem))] xl:px-[max(2rem,calc((100vw-72rem)/2+2rem))]",
          trackClassName,
        )}
      >
        {children}
      </div>

      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="relative h-px overflow-hidden rounded-full bg-white/[0.06]">
          <div
            className="absolute inset-y-0 rounded-full bg-white/35 transition-[left] duration-150 ease-out"
            style={{ width: `${thumbWidth}%`, left: `${progress * (100 - thumbWidth)}%` }}
          />
        </div>
      </div>
    </div>
  );
}

function ArrowButton({
  children,
  label,
  disabled,
  onClick,
}: {
  children: React.ReactNode;
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-8 place-items-center rounded-full border border-white/10 text-white/80 transition-colors duration-300 hover:border-white/25 hover:bg-white/[0.06] hover:text-white disabled:pointer-events-none disabled:opacity-30"
    >
      {children}
    </button>
  );
}
