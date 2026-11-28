"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Check, Download, Link2, LoaderCircle, Play } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Preview area. Real previews are short R2-hosted clips (Phase D/E); until uploads exist
 * the play button just explains that, so the demo never pretends to stream anything.
 */
export function PreviewPlayer({ poster, label }: { poster: string; label: string }) {
  const [tapped, setTapped] = useState(false);

  return (
    <div id="preview" className="scroll-mt-28">
      <div className="relative aspect-video overflow-hidden rounded-2xl bg-ink-900 ring-1 ring-white/10">
        <Image src={poster} alt={`${label} preview frame`} fill sizes="(min-width: 1024px) 70vw, 100vw" quality={75} className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-black/30" />
        <span className="absolute top-3 left-3 rounded-md border border-accent-400/40 bg-black/50 px-2 py-0.5 font-mono text-[10px] tracking-[0.16em] text-accent-200 uppercase backdrop-blur-sm">
          Preview
        </span>

        <button
          type="button"
          onClick={() => setTapped(true)}
          aria-label={`Play ${label} preview`}
          className="absolute top-1/2 left-1/2 grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-ink-950 shadow-[0_12px_40px_-8px_rgb(0_0_0/0.8)] transition-transform duration-300 hover:scale-105 active:scale-95"
        >
          <Play className="ml-1 size-6 fill-current" />
        </button>

        <p
          aria-live="polite"
          className={cn(
            "absolute inset-x-4 bottom-4 text-center text-[13px] text-white/85 transition-opacity duration-300",
            tapped ? "opacity-100" : "opacity-0",
          )}
        >
          Preview clips play here once uploads go live.
        </p>
      </div>
      <p className="mt-2 font-mono text-[11px] text-white/40 italic">Short preview — the download is the full pack.</p>
    </div>
  );
}

/** Download + copy-link buttons. Download is a demo until the R2 download route exists (Phase E). */
export function PackActions({ sizeGb }: { sizeGb: number }) {
  const [state, setState] = useState<"idle" | "preparing" | "ready">("idle");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (state !== "preparing") return;
    const t = window.setTimeout(() => setState("ready"), 1200);
    return () => window.clearTimeout(t);
  }, [state]);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(t);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href.split("#")[0]);
      setCopied(true);
    } catch {}
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => setState("preparing")}
          disabled={state === "preparing"}
          className="shine inline-flex h-12 items-center gap-2 rounded-full bg-accent-gradient px-6 text-[15px] font-semibold text-on-accent transition-transform active:scale-[0.97] disabled:opacity-80"
        >
          {state === "preparing" ? (
            <LoaderCircle className="size-4.5 animate-spin" />
          ) : state === "ready" ? (
            <Check className="size-4.5" />
          ) : (
            <Download className="size-4.5" />
          )}
          {state === "preparing" ? "Preparing…" : state === "ready" ? "Ready" : "Download"}
          <span className="font-mono text-[11px] font-medium opacity-60">{sizeGb} GB</span>
        </button>
        <button
          type="button"
          onClick={copy}
          className="inline-flex h-12 items-center gap-2 rounded-full border border-white/12 px-5 text-[14px] font-medium text-white/85 transition-colors hover:border-white/25 hover:text-white"
        >
          {copied ? <Check className="size-4 text-accent-300" /> : <Link2 className="size-4" />}
          {copied ? "Link copied" : "Copy link"}
        </button>
      </div>
      <p aria-live="polite" className="mt-3 min-h-5 text-[12.5px] text-white/45">
        {state === "ready"
          ? "Demo build — real files download here once storage is connected."
          : "Free · no sign-up · original quality"}
      </p>
    </div>
  );
}
