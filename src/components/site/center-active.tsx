"use client";

import { useEffect, useRef } from "react";

/** Side-scroll tabs ke andar rakho: page khulte hi active tab (aria-current) beech mein, phone pe screen ke bahar na rahe */
export function CenterActive() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const nav = ref.current?.closest("nav");
    const tab = nav?.querySelector<HTMLElement>("[aria-current=page]");
    if (!nav || !tab) return;
    const n = nav.getBoundingClientRect();
    const t = tab.getBoundingClientRect();
    nav.scrollLeft += t.left + t.width / 2 - (n.left + n.width / 2);
  }, []);
  return <span ref={ref} hidden />;
}
