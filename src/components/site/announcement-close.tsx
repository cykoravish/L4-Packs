"use client";

import { X } from "lucide-react";

/** Patti band: is browser mein yaad (localStorage), CSS turant chhupa deta hai (site.css `.cf-announce`) */
export function AnnounceClose({ k }: { k: string }) {
  return (
    <button
      type="button"
      aria-label="Hide this announcement"
      onClick={() => {
        try {
          localStorage.setItem("l4-announce", k);
        } catch {}
        document.documentElement.dataset.announceOff = "1";
      }}
      className="-mr-1.5 grid size-7 shrink-0 place-items-center rounded-md opacity-70 transition-opacity hover:opacity-100"
    >
      <X className="size-3.5" />
    </button>
  );
}
