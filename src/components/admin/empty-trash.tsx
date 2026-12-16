"use client";

import { useState } from "react";
import { PurgeDialog } from "./content-dialogs";

/** Trash ke upar ki patti: kitni jagah ghiri hai + sab ek saath delete */
export function EmptyTrash({ text }: { text: string }) {
  const [asking, setAsking] = useState(false);
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
      <p className="min-w-0 flex-1 basis-56 text-[13px] leading-relaxed text-white/60">{text}</p>
      <button type="button" onClick={() => setAsking(true)} className="h-10 rounded-xl border border-white/12 px-4 text-[13.5px] text-white/85 transition-colors hover:border-rose-400/40 hover:text-rose-200">
        Empty trash
      </button>
      {asking && <PurgeDialog refs={null} name="" onClose={() => setAsking(false)} onDone={() => {}} />}
    </div>
  );
}
