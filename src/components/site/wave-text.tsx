"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { useMotion } from "./perf-mode";

/**
 * Bada text jo cursor pe react karta hai: paas ke letters uthte aur lime hote hain, phir smooth wapas (homepage ka
 * heading, footer ka L4PACKS.COM). Screen se bahar ho toh kuch nahi chalta. `reach` px mein.
 */
export function WaveText({ text, reach = 170, className }: { text: string; reach?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const motion = useMotion();

  useEffect(() => {
    const root = ref.current;
    if (!root || !motion || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const letters = Array.from(root.querySelectorAll<HTMLElement>(".wl"));
    const now = letters.map(() => 0);
    let spots: { x: number; y: number }[] = [];
    let x = -9999;
    let y = -9999;
    let raf = 0;
    let seen = false;

    const measure = () => {
      spots = letters.map((l) => ({ x: l.offsetLeft + l.offsetWidth / 2, y: l.offsetTop + l.offsetHeight / 2 }));
    };
    const step = () => {
      const r = root.getBoundingClientRect();
      let busy = false;
      letters.forEach((l, i) => {
        const d = Math.hypot(r.left + spots[i].x - x, r.top + spots[i].y - y);
        const to = d < reach ? (1 - d / reach) ** 1.5 : 0;
        const next = now[i] + (to - now[i]) * 0.14;
        if (Math.abs(next - now[i]) < 0.002 && next < 0.01) {
          if (now[i] !== 0) l.style.removeProperty("--f");
          now[i] = 0;
          return;
        }
        now[i] = next;
        l.style.setProperty("--f", next.toFixed(3));
        if (Math.abs(to - next) > 0.004) busy = true;
      });
      raf = busy ? requestAnimationFrame(step) : 0;
    };
    const wake = () => {
      if (seen && !raf) raf = requestAnimationFrame(step);
    };
    const onMove = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      wake();
    };
    const onLeave = () => {
      x = y = -9999;
      wake();
    };
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      if (seen) measure();
    });
    // Font aane / screen badalne pe letters ki jagah badalti hai
    const ro = new ResizeObserver(measure);
    io.observe(root);
    ro.observe(root);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      letters.forEach((l) => l.style.removeProperty("--f"));
    };
  }, [motion, reach]);

  let n = 0;
  return (
    <>
      <span className="sr-only">{text}</span>
      <span ref={ref} aria-hidden className={cn("relative inline-block", className)}>
        {text.split(" ").map((word, i) => (
          <span key={i}>
            {i > 0 && " "}
            {/* Shabd beech se na tute */}
            <span className="inline-block whitespace-nowrap">
              {[...word].map((ch, j) => (
                <span key={j} className="wl" style={{ ["--n" as string]: n++ }}>
                  {ch}
                </span>
              ))}
            </span>
          </span>
        ))}
      </span>
    </>
  );
}
