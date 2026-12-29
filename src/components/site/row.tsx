"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { CfHeading } from "./cf";

/**
 * Side mein chalne wali row: phone pe swipe, mouse pe teer. Browser ka apna scroll hai, isliye bina JS bhi chalti hai.
 * Teer tabhi dikhte hain jab us taraf kuch bacha ho.
 */
export function Row({
  id,
  title,
  text,
  href,
  linkLabel,
  className,
  children,
}: {
  id?: string;
  title: string;
  text?: string;
  href?: string;
  linkLabel?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const track = useRef<HTMLUListElement>(null);
  const [more, setMore] = useState({ left: false, right: false });

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const check = () => {
      const left = el.scrollLeft > 8;
      const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 8;
      setMore((m) => (m.left === left && m.right === right ? m : { left, right }));
    };
    const ro = new ResizeObserver(check);
    ro.observe(el);
    el.addEventListener("scroll", check, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener("scroll", check);
    };
  }, []);

  const go = (dir: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const calm = document.documentElement.dataset.perf || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: calm ? "auto" : "smooth" });
  };

  return (
    <section>
      <div className="shell">
        <CfHeading
          id={id}
          title={title}
          text={text}
          href={href}
          linkLabel={linkLabel}
          actions={
            (more.left || more.right) && (
              <span className="hidden gap-1.5 [@media(hover:hover)]:flex">
                <Arrow label="Scroll left" off={!more.left} onClick={() => go(-1)}>
                  <ArrowLeft className="size-4" />
                </Arrow>
                <Arrow label="Scroll right" off={!more.right} onClick={() => go(1)}>
                  <ArrowRight className="size-4" />
                </Arrow>
              </span>
            )
          }
        />
      </div>
      {/* py: hover pe card upar uthta hai, overflow use kaat na de */}
      <ul ref={track} className={cn("rail-pad no-scrollbar mt-3 flex snap-x gap-3 overflow-x-auto py-3 sm:gap-4", className)}>
        {children}
      </ul>
    </section>
  );
}

function Arrow({ label, off, onClick, children }: { label: string; off: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={off}
      onClick={onClick}
      className="grid size-9 place-items-center rounded-full border border-white/12 text-white/80 transition-colors hover:border-accent-400 hover:bg-accent-400 hover:text-on-accent disabled:pointer-events-none disabled:opacity-30"
    >
      {children}
    </button>
  );
}
