"use client";

import { usePathname } from "next/navigation";
import { useEffect, ViewTransition } from "react";

/**
 * Har page change pe purana page jaldi fade-out hota hai aur naya halka sa upar khiskte hue aata hai
 * (React <ViewTransition> + browser View Transitions API; CSS globals.css mein `.page-in` / `.page-out`).
 * `key={pathname}` se React purane aur naye page ko exit / enter ka joda maanta hai.
 * Jo browser support nahi karte, wahan navigation normal chalti hai.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <ViewTransition key={pathname} enter="page-in" exit="page-out" default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}

/**
 * Card se detail page tak poster "udta" hai. Card pe `data-morph="poster-<slug>"` hota hai; click hote hi
 * usi card ke `.poster-frame` ko yeh naam milta hai, aur detail page ka poster (TitleAside) wahi naam pehle
 * se rakhta hai, toh browser dono ko jod ke morph kar deta hai.
 * Naam sirf clicked card pe lagta hai, kyunki ek page pe same title kai rows mein ho sakta hai
 * (ek naam do elements pe ho toh poora transition skip ho jaata hai).
 */
export function MorphLayer() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      // nayi tab / window wale clicks pe kuch nahi
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const card = (e.target as Element | null)?.closest?.<HTMLElement>("[data-morph]");
      const frame = card?.querySelector<HTMLElement>(".poster-frame");
      if (!card || !frame) return;
      frame.style.viewTransitionName = card.dataset.morph!;
      frame.style.setProperty("view-transition-class", "morph");
      window.setTimeout(() => {
        frame.style.removeProperty("view-transition-name");
        frame.style.removeProperty("view-transition-class");
      }, 1500);
    };
    // capture: Next ke Link handler (jo navigation shuru karta hai) se pehle naam lag jaye
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return null;
}
