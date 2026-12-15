"use client";

import NextLink, { useLinkStatus } from "next/link";
import type { ComponentProps } from "react";

/**
 * Admin ke andar ka Link: koi prefetch nahi. Site wala IntentLink poora page prefetch karke 5 min cache rakhta
 * hai; admin mein isse purana role / status dikh sakta tha. Yahan har click pe taaza data aata hai.
 */
export function AdminLink(props: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={false} {...props} />;
}

/**
 * Link ke andar rakho (link `relative` ho): click ke baad jawab aane tak chalti line. Filter / page badalne pe
 * sirf ?query badalti hai, tab upar wali progress bar nahi chalti.
 */
export function LinkPending() {
  const { pending } = useLinkStatus();
  return pending ? <span aria-hidden className="absolute inset-x-2 bottom-0.5 h-0.5 animate-pulse rounded-full bg-current" /> : null;
}
