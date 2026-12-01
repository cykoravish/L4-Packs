"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { SectionHeading } from "./section-heading";
import { cn } from "@/lib/utils";

type RailProps = {
  title: React.ReactNode;
  meta?: string;
  href?: string;
  /** Extra controls shown before the arrows (e.g. tabs) */
  actions?: React.ReactNode;
  children: React.ReactNode;
  /** Extra classes for the scrolling track (gap etc.) */
  trackClassName?: string;
};

/**
 * Full-width horizontal row: heading inside the page gutter, cards run to the screen edge.
 * Native scrolling (touch + trackpad friendly); the arrows scroll by ~one screen.
 */
export function Rail({ title, meta, href, actions, children, trackClassName }: RailProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const measure = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setEdges({ start: el.scrollLeft <= 4, end: el.scrollLeft >= max - 4 });
  }, []);

  // Row pehli baar screen pe aaye toh cards ek-ek karke fade-up hote hain (aur heading ka bar ugta hai).
  // Jo rows load pe hi screen pe hain unko chhod dete hain, taaki dikhti hui cheez flicker na kare.
  useEffect(() => {
    const el = rootRef.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    el.dataset.cards = "pending";
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        el.dataset.cards = "visible";
        io.disconnect();
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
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
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };

  return (
    <div ref={rootRef}>
      <div className="shell">
        <SectionHeading
          title={title}
          meta={meta}
          href={href}
          actions={
            <>
              {actions && <div className="max-sm:mt-3">{actions}</div>}
              <div className="hidden items-center gap-1.5 sm:flex">
                <ArrowButton label="Scroll left" disabled={edges.start} onClick={() => scrollBy(-1)}>
                  <ChevronLeft className="size-4" />
                </ArrowButton>
                <ArrowButton label="Scroll right" disabled={edges.end} onClick={() => scrollBy(1)}>
                  <ChevronRight className="size-4" />
                </ArrowButton>
              </div>
            </>
          }
        />
      </div>

      <div
        ref={trackRef}
        className={cn(
          // pt/pb hover lift + shadow ke liye jagah hai (horizontal scroller upar-neeche bhi clip karta hai)
          "rail-track no-scrollbar rail-pad mt-1.5 flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pt-3.5 pb-3 sm:gap-4",
          trackClassName,
        )}
      >
        {children}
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
