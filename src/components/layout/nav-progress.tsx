"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Upar patli lime progress bar: internal link pe click hote hi chalti hai aur naya page aate hi
 * poori bhar ke gayab. Isse click ke turant baad feedback milta hai (pehle page "atka" sa lagta tha).
 * 120 ms se pehle page aa jaaye (prefetched) toh bar dikhti hi nahi. State seedha DOM pe (data-state),
 * React re-render nahi hota. CSS: globals.css `.nav-progress`.
 */
export function NavProgress() {
  const pathname = usePathname();
  const bar = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);

  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href]");
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      // bahar ka link, ya sirf #hash / ?query badla (same page) — bar nahi
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      clear();
      timers.current.push(
        window.setTimeout(() => bar.current?.setAttribute("data-state", "loading"), 120),
        // kuch gadbad hui (network fail) toh 10 s baad bar khud hat jaye
        window.setTimeout(() => bar.current?.removeAttribute("data-state"), 10000),
      );
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  // naya page aa gaya: bar poori bharo, phir hata do
  useEffect(() => {
    clear();
    const el = bar.current;
    if (el?.getAttribute("data-state") !== "loading") {
      el?.removeAttribute("data-state");
      return;
    }
    el.setAttribute("data-state", "done");
    timers.current.push(window.setTimeout(() => el.removeAttribute("data-state"), 500));
  }, [pathname]);

  return <div ref={bar} aria-hidden className="nav-progress" />;
}
