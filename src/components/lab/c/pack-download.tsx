"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  Download,
  Heart,
  Link2,
  LoaderCircle,
  Play,
} from "lucide-react";
import { cn } from "@/lib/utils";

type DockInfo = {
  character: string;
  label: string;
  image: string;
  sizeGb: number;
  quality: string;
  /** Sirf clip packs (scenepack ka clip count nahi dikhta) */
  clips?: number;
  external: string | null;
};

/**
 * Pack page ke actions: hero mein bada Download + Copy link + Save, aur jaise hi woh scroll ho
 * ke upar nikal jaate hain, neeche ek glass "dock" aata hai jisme wahi Download rehta hai.
 * Download abhi demo hai (R2 uploads Phase D/E mein): button sach batata hai ki launch pe chalega.
 */
export function PackDownload({ info }: { info: DockInfo }) {
  const [state, setState] = useState<"idle" | "preparing" | "ready">("idle");
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [dock, setDock] = useState(false);
  // Portal sirf browser mein (pehli IO callback ke baad), server pe document nahi hota
  const [mounted, setMounted] = useState(false);
  const anchor = useRef<HTMLDivElement>(null);

  // Hero ke buttons screen se upar nikal gaye → dock dikhao
  useEffect(() => {
    const el = anchor.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      setMounted(true);
      setDock(!e.isIntersecting && e.boundingClientRect.top < 0);
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const download = () => {
    if (state !== "idle") return;
    setState("preparing");
    window.setTimeout(() => setState("ready"), 1100);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href.split("#")[0]);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  const label =
    state === "preparing"
      ? "Preparing…"
      : state === "ready"
        ? "Opens at launch"
        : info.external
          ? `Open on ${info.external}`
          : "Download";

  const mainButton = (big: boolean) => (
    <button
      type="button"
      onClick={download}
      className={cn(
        "shine group inline-flex items-center justify-center gap-2.5 rounded-xl bg-accent-400 font-semibold text-on-accent shadow-[0_14px_36px_-12px_rgb(195_239_46/0.7)] transition-[background-color,scale] hover:bg-accent-300 active:scale-[0.98]",
        big ? "h-12 px-6 text-[15px]" : "h-10 px-4 text-[13.5px]",
      )}
    >
      {state === "preparing" ? (
        <LoaderCircle className="size-4.5 animate-spin" />
      ) : state === "ready" ? (
        <Check className="size-4.5" />
      ) : (
        <Download className="size-4.5 transition-transform group-hover:translate-y-px" />
      )}
      {label}
      {state === "idle" && (
        <span className="font-mono text-[12px] opacity-60">
          {info.sizeGb} GB
        </span>
      )}
    </button>
  );

  return (
    <>
      <div ref={anchor} className="flex items-center gap-2.5">
        <span className="flex-1 sm:flex-none [&>button]:w-full">
          {mainButton(true)}
        </span>
        <button
          type="button"
          onClick={copy}
          aria-label="Copy link"
          className="inline-flex h-12 shrink-0 items-center gap-2 rounded-xl border border-white/12 bg-white/[0.03] px-4 text-[13.5px] text-white/80 transition-colors hover:border-white/30 hover:text-white"
        >
          {copied ? (
            <Check className="size-4 text-accent-300" />
          ) : (
            <Link2 className="size-4" />
          )}
          <span className="max-sm:hidden">
            {copied ? "Copied" : "Copy link"}
          </span>
        </button>
        <button
          type="button"
          aria-pressed={saved}
          aria-label={saved ? "Remove from favourites" : "Save to favourites"}
          onClick={() => setSaved((v) => !v)}
          className={cn(
            "grid size-12 shrink-0 place-items-center rounded-xl border transition-colors",
            saved
              ? "border-accent-400/50 bg-accent-400/10 text-accent-300"
              : "border-white/12 bg-white/[0.03] text-white/70 hover:border-white/30 hover:text-white",
          )}
        >
          <Heart
            className={cn(
              "size-4.5 transition-transform",
              saved && "scale-110 fill-current",
            )}
          />
        </button>
      </div>
      <p
        aria-live="polite"
        className="mt-3 min-h-[1.25rem] text-[12.5px] text-white/50"
      >
        {state === "ready"
          ? "Downloads switch on when the site launches. This is a design preview."
          : null}
      </p>

      {/* Neeche ka dock: hero ke buttons nikalne ke baad. Portal se body mein, kyunki hero column ka
          transform animation fixed element ko column ke andar hi bandh deta hai */}
      {mounted &&
        createPortal(
          <div
            className="cfp-dock fixed inset-x-0 bottom-0 z-40 px-3 pb-3 sm:px-6 sm:pb-5"
            data-on={dock ? "" : undefined}
            aria-hidden={!dock}
          >
            <div className="mx-auto flex max-w-[880px] items-center gap-3 rounded-2xl border border-white/10 bg-[#111213]/95 p-2 pr-2.5 shadow-[0_30px_60px_-20px_rgb(0_0_0/0.95)] backdrop-blur-xl">
              <span className="relative h-12 w-8 shrink-0 overflow-hidden rounded-md bg-ink-800">
                <Image
                  src={info.image}
                  alt=""
                  fill
                  sizes="96px"
                  className="object-cover object-top"
                />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-semibold text-white">
                  {info.label}
                </span>
                <span className="block truncate font-mono text-[10.5px] text-white/45">
                  {info.quality}
                  {info.clips ? ` · ${info.clips} clips` : ""} · {info.sizeGb} GB
                </span>
              </span>
              <a
                href="#preview"
                tabIndex={dock ? undefined : -1}
                className="hidden h-10 items-center gap-1.5 rounded-xl border border-white/12 px-3.5 text-[13px] text-white/75 transition-colors hover:text-white sm:inline-flex"
              >
                <Play className="size-3.5" /> Preview
              </a>
              {mainButton(false)}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

/** 16:9 preview: poora frame + play. Asli preview clips uploads ke baad; tab tak sach batata hai. */
export function PackPreview({
  image,
  label,
  duration,
}: {
  image: string;
  label: string;
  duration: string;
}) {
  const [tapped, setTapped] = useState(false);
  return (
    <div
      id="preview"
      className="cfp-player group relative aspect-video scroll-mt-24 overflow-hidden rounded-2xl bg-ink-900 ring-1 ring-white/10"
    >
      <Image
        src={image}
        alt={`${label} preview frame`}
        fill
        priority
        sizes="(min-width: 1024px) 55vw, 100vw"
        className="cfp-player-img object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-black/25" />
      <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] text-white/80 uppercase backdrop-blur-sm">
        <span className="size-1.5 rounded-full bg-accent-400" /> Preview
      </span>
      <button
        type="button"
        onClick={() => setTapped(true)}
        aria-label={`Play ${label} preview`}
        className="absolute top-1/2 left-1/2 grid size-[72px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-accent-400 text-on-accent shadow-[0_0_0_10px_rgb(195_239_46/0.15),0_20px_50px_-10px_rgb(0_0_0/0.8)] transition-transform duration-300 hover:scale-105 active:scale-95"
      >
        <Play className="ml-1 size-7 fill-current" />
      </button>
      {/* Neeche ki patti: progress + time */}
      <div className="absolute inset-x-4 bottom-3.5 flex items-center gap-3 font-mono text-[11px] text-white/70">
        <span>0:00</span>
        <span className="relative h-1 flex-1 overflow-hidden rounded-full bg-white/15">
          <span className="absolute inset-y-0 left-0 w-0 rounded-full bg-accent-400 transition-[width] duration-[1.5s] group-hover:w-[18%]" />
        </span>
        <span>0:30</span>
      </div>
      <p
        aria-live="polite"
        className={cn(
          "absolute inset-x-4 top-[64%] text-center text-[13px] text-white/90 transition-opacity",
          tapped ? "opacity-100" : "opacity-0",
        )}
      >
        The preview clip plays here once uploads go live. Full pack: {duration}.
      </p>
    </div>
  );
}
