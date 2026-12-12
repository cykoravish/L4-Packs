"use client";

import { useState } from "react";
import { Check, Link2, Share2 } from "lucide-react";

const URL = "https://l4packs.com";

/** Support page: site ka link copy / phone ka share sheet */
export function ShareSite() {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(URL);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1600);
          } catch {}
        }}
        className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 text-[12.5px] text-white/80 transition-colors hover:border-white/25 hover:text-white"
      >
        {copied ? <Check className="size-4 text-accent-300" /> : <Link2 className="size-4" />}
        {copied ? "Link copied" : "Copy l4packs.com"}
      </button>
      <button
        type="button"
        onClick={() => navigator.share?.({ title: "L4PACKS", text: "Free scenepacks and clip packs for editors", url: URL }).catch(() => {})}
        className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/10 px-3.5 text-[12.5px] text-white/70 transition-colors hover:border-white/25 hover:text-white"
      >
        <Share2 className="size-4" />
        Share
      </button>
    </div>
  );
}
