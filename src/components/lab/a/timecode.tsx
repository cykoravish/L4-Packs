"use client";

import { useEffect, useRef } from "react";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Chalta hua timecode (HH:MM:SS:FF, 24 fps), jaise editing app mein. React re-render nahi karta:
 * rAF seedha span ka text badalta hai, toh har frame pe sirf ek text node update hota hai.
 * `from="clock"` = abhi ka time, `from="zero"` = mount se ginti.
 */
export function Timecode({ from = "clock", className }: { from?: "clock" | "zero"; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const start = performance.now();
    let raf = 0;
    const tick = () => {
      let h: number, m: number, s: number, f: number;
      if (from === "clock") {
        const d = new Date();
        h = d.getHours();
        m = d.getMinutes();
        s = d.getSeconds();
        f = Math.floor((d.getMilliseconds() / 1000) * 24);
      } else {
        const t = (performance.now() - start) / 1000;
        h = Math.floor(t / 3600);
        m = Math.floor(t / 60) % 60;
        s = Math.floor(t) % 60;
        f = Math.floor((t % 1) * 24);
      }
      if (ref.current) ref.current.textContent = `${pad(h)}:${pad(m)}:${pad(s)}:${pad(f)}`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [from]);

  return (
    <span ref={ref} className={className} suppressHydrationWarning>
      00:00:00:00
    </span>
  );
}
