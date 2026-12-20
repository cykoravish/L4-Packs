"use client";

import { useEffect, useRef } from "react";
import type { PromoKind } from "@/lib/promo-rules";

/**
 * Sponsor ke views + clicks (Phase 6). View = card kam se kam aadha dikha (ek page pe ek baar), click = link dabaya
 * (ek tab mein ek sponsor ka ek hi). Events thodi der jama hote hain, phir ek hi request (sendBeacon: page badal jaaye tab bhi pahunchta hai).
 */
type Event = { k: PromoKind; id: number; e: "view" | "click" };
const queue: Event[] = [];
let timer: number | undefined;

function flush() {
  window.clearTimeout(timer);
  timer = undefined;
  if (!queue.length) return;
  const body = JSON.stringify({ events: queue.splice(0, 12) });
  const sent = navigator.sendBeacon?.("/api/promo", new Blob([body], { type: "application/json" }));
  if (!sent) fetch("/api/promo", { method: "POST", body, keepalive: true, headers: { "content-type": "application/json" } }).catch(() => {});
  if (queue.length) timer = window.setTimeout(flush, 1500);
}

export function trackPromo(k: PromoKind, id: number, e: "view" | "click") {
  if (e === "click") {
    // Ek tab mein ek sponsor ka ek click: baar baar dabane se ginti na badhe
    const key = `l4-promo-click:${k}:${id}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {}
  }
  queue.push({ k, id, e });
  if (e === "click") flush();
  else if (timer === undefined) timer = window.setTimeout(flush, 1500);
}

if (typeof window !== "undefined") addEventListener("pagehide", flush);

/** Element aadha dikhte hi ek view (is mount mein ek baar) */
export function usePromoView(k: PromoKind, id: number | null) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || id === null) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          trackPromo(k, id, "view");
          io.disconnect();
        }
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [k, id]);
  return ref;
}

/** Server component ke card ke chaaron taraf: view + click (andar ke kisi bhi link pe) */
export function PromoSlot({ k, id, className, style, children }: { k: PromoKind; id: number; className?: string; style?: React.CSSProperties; children: React.ReactNode }) {
  const ref = usePromoView(k, id);
  return (
    <div ref={ref} className={className} style={style} onClickCapture={(e) => (e.target as HTMLElement).closest("a") && trackPromo(k, id, "click")}>
      {children}
    </div>
  );
}
