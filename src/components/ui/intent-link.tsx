"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * Poori site ka `Link` (har file `IntentLink as Link` import karti hai): page tab prefetch hota hai
 * jab user us pe hover / touch / focus kare, screen pe dikhte hi nahi. Pehle homepage khulte hi ~38 pages
 * prefetch hote the (cards, chhupa hua mega menu, footer) — images se bandwidth chheente the aur har
 * visitor Workers free plan ki 100k requests/day mein se ~40 kha jaata tha.
 *
 * Hover pe `prefetch={true}` = POORA page (sirf loading.tsx skeleton tak nahi; `router.prefetch()` default
 * mein bas skeleton laata tha, toh click ke baad bhi content ka wait hota tha). Hover se click tak
 * ~150–300 ms milte hain, toh zyadatar page click ke waqt tak aa chuka hota hai.
 */
export function IntentLink({ onPointerEnter, onTouchStart, onFocus, ...rest }: ComponentProps<typeof Link>) {
  const [intent, setIntent] = useState(false);

  return (
    <Link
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
