"use client";

import { useEffect } from "react";
import { useMotion } from "@/components/site/perf-mode";

/**
 * Page ke saare `[data-tilt]` cards ke liye ek hi pointer listener (har card pe alag hook nahi).
 * Hovered card pe --rx / --ry (tilt) aur --mx / --my (glare ki jagah) likhta hai; baaki kaam
 * globals.css (.poster-frame, .poster-glare) karta hai. Touch, Performance Mode aur reduced motion pe band rehta hai.
 */
export function TiltLayer() {
  const motion = useMotion();
  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    if (!motion || !fine.matches) return;

    let current: HTMLElement | null = null;
    let frame = 0;
    let last: PointerEvent | null = null;

    const reset = (el: HTMLElement) => {
      for (const p of ["--rx", "--ry", "--mx", "--my"]) el.style.removeProperty(p);
    };

    const update = () => {
      frame = 0;
      if (!last) return;
      const target = (last.target as Element | null)?.closest?.<HTMLElement>("[data-tilt]") ?? null;
      if (current && current !== target) reset(current);
      current = target;
      if (!current) return;

      const box = (current.querySelector(".poster-frame, .soft-frame") ?? current).getBoundingClientRect();
      const x = Math.min(1, Math.max(0, (last.clientX - box.left) / box.width));
      const y = Math.min(1, Math.max(0, (last.clientY - box.top) / box.height));
      current.style.setProperty("--rx", `${((0.5 - y) * 7).toFixed(2)}deg`);
      current.style.setProperty("--ry", `${((x - 0.5) * 9).toFixed(2)}deg`);
      current.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
      current.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
    };

    const onMove = (e: PointerEvent) => {
      last = e;
      if (!frame) frame = requestAnimationFrame(update);
    };
    const onLeave = () => {
      if (current) reset(current);
      current = null;
    };

    document.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      if (current) reset(current);
    };
  }, [motion]);

  return null;
}
