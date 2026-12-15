"use client";

import { RotateCcw, TriangleAlert } from "lucide-react";

/** Admin page toot jaaye (jaise database ne jawab nahi diya): sidebar chalta rahe, yahan retry */
export default function AdminError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <div role="alert" className="grid min-h-[60svh] place-items-center text-center">
      <div className="max-w-sm">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-amber-300/10 text-amber-200">
          <TriangleAlert className="size-5" />
        </span>
        <h1 className="mt-5 font-display text-[1.4rem] font-bold tracking-[-0.02em]">This page didn&apos;t load</h1>
        <p className="mt-2 text-[13.5px] leading-relaxed text-white/55">
          Try again. If it keeps happening, send the developer the code below.
        </p>
        {error.digest && <p className="mt-3 font-mono text-[11.5px] text-white/50">Code {error.digest}</p>}
        <button
          type="button"
          onClick={retry}
          className="mt-6 inline-flex h-10 items-center gap-2 rounded-xl bg-accent-400 px-4 text-[13.5px] font-semibold text-on-accent"
        >
          <RotateCcw className="size-4" /> Try again
        </button>
      </div>
    </div>
  );
}
