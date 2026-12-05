"use client";

import { useEffect } from "react";

/**
 * `.img-skeleton` frames ki shimmer band karta hai jab andar ki image load ho jaaye.
 * Ek hi document-level listener (load event bubble nahi karta, isliye capture phase mein).
 * Hydration se pehle hi load ho chuki images ko mount pe ek baar check karta hai.
 * `data-loaded` kabhi-kabhi React ke hydrate karne se pehle lag jaata hai, isliye har `.img-skeleton`
 * element pe `suppressHydrationWarning` hai (warna dev mein "1 Issue" hydration warning aata hai).
 */
export function ImageLoadLayer() {
  useEffect(() => {
    const mark = (img: HTMLImageElement) => img.closest(".img-skeleton")?.setAttribute("data-loaded", "");
    const onLoad = (e: Event) => {
      if (e.target instanceof HTMLImageElement) mark(e.target);
    };
    document.querySelectorAll<HTMLImageElement>(".img-skeleton img").forEach((img) => {
      if (img.complete && img.naturalWidth > 0) mark(img);
    });
    document.addEventListener("load", onLoad, true);
    return () => document.removeEventListener("load", onLoad, true);
  }, []);
  return null;
}
