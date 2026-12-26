"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ComponentProps } from "react";

/**
 * Poori site ka `Link` (har file `IntentLink as Link` import karti hai): page screen pe dikhte hi prefetch
 * NAHI hota. Pehle homepage khulte hi ~38 pages prefetch hote the (cards, chhupa hua mega menu, footer) —
 * images se bandwidth chheente the aur har visitor Workers free plan ki 100k requests/day mein se ~40 kha jaata tha.
 *
 * Kab prefetch hota hai (hamesha POORA page, `prefetch={true}`; sirf loading.tsx skeleton nahi):
 * - hover / touch / focus pe — har link
 * - `prefetchOnView` (cards): card ~1 s tak screen pe ruka rahe, aur page load ho chuka ho. Sirf hover
 *   kaafi nahi tha: Marseille route pe ek request ~0.7 s leti hai, hover → click ~250 ms (live, 4 Dec:
 *   click ~2–2.5 s). Jo cards bas scroll mein guzar jaate hain, unka prefetch nahi hota.
 *   Ek page pe zyada se zyada DWELL_MAX: 12-15 pages ek saath maangna Workers Free ki CPU had todta tha (1102, 26 Dec).
 */
export function IntentLink({
  prefetchOnView = false,
  onPointerEnter,
  onTouchStart,
  onFocus,
  ...rest
}: ComponentProps<typeof Link> & { prefetchOnView?: boolean }) {
  const [intent, setIntent] = useState(false);
  const ref = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!prefetchOnView || intent || !el) return;
    return watchDwell(el, () => setIntent(true));
  }, [prefetchOnView, intent]);

  return (
    <Link
      ref={ref}
      prefetch={intent}
      onPointerEnter={(e) => {
        setIntent(true);
        onPointerEnter?.(e);
      }}
      onTouchStart={(e) => {
        setIntent(true);
        onTouchStart?.(e);
      }}
      onFocus={(e) => {
        setIntent(true);
        onFocus?.(e);
      }}
      {...rest}
    />
  );
}

// --- Dwell: saare cards ke liye ek hi IntersectionObserver ---
const DWELL_MS = 1000;
const DWELL_MAX = 6;
let dwellPage = "";
let dwellCount = 0;
/** Naye page pe ginti phir se 0 */
function dwellAllowed() {
  if (dwellPage !== window.location.pathname) {
    dwellPage = window.location.pathname;
    dwellCount = 0;
  }
  return dwellCount++ < DWELL_MAX;
}
const watchers = new Map<Element, { fire: () => void; timer?: number }>();
let observer: IntersectionObserver | null = null;
let loaded = false;

function onIntersect(entries: IntersectionObserverEntry[]) {
  for (const entry of entries) {
    const w = watchers.get(entry.target);
    if (!w) continue;
    window.clearTimeout(w.timer);
    w.timer = undefined;
    if (entry.isIntersecting && loaded) {
      w.timer = window.setTimeout(() => {
        if (dwellAllowed()) w.fire();
        unwatch(entry.target);
      }, DWELL_MS);
    }
  }
}

function getObserver() {
  if (observer) return observer;
  observer = new IntersectionObserver(onIntersect, { threshold: 0.6 });
  // Page (aur uski images) load hone tak koi prefetch nahi; load ke baad dikhne wale cards dobara check
  const start = () => {
    loaded = true;
    for (const el of watchers.keys()) {
      observer!.unobserve(el);
      observer!.observe(el); // observe dobara karne se current state ka entry turant aata hai
    }
  };
  if (document.readyState === "complete") loaded = true;
  else window.addEventListener("load", start, { once: true });
  return observer;
}

function unwatch(el: Element) {
  const w = watchers.get(el);
  if (w) window.clearTimeout(w.timer);
  watchers.delete(el);
  observer?.unobserve(el);
}

function watchDwell(el: Element, fire: () => void) {
  watchers.set(el, { fire });
  getObserver().observe(el);
  return () => unwatch(el);
}
