"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Download, Layers, Link2, X } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { typeLabel } from "@/lib/catalog";
import { cn, formatCount, formatGb } from "@/lib/utils";
import { clipNoun, hasClipLibrary, packSpecs, processingLabel } from "@/lib/pack-meta";
import { Portrait, rowTitle, type ListPack } from "./pack-bits";
import { PreviewFrame, PreviewNote } from "./preview-frame";
import { PlatformBadge } from "@/components/ui/badges";
import { CreditLink } from "./creator-bits";
import { OriginCredit } from "./origin-credit";
import { YoutubeCredit } from "./youtube-credit";

/**
 * Source page ka preview popup (client, 8 Dec: "more polished, consistent with the site").
 * Native <dialog> (Esc, focus trap free mein), khulna / band hona CSS transition se (@starting-style).
 * Left: badi tasveer (preview video ho toh player). Right: specs + Download.
 * ← / → se list ke agle / pichle pack pe; content halka sa slide hota hai.
 */
export function PreviewDialog({
  open,
  onClose,
  pack,
  image,
  sourceTitle,
  index,
  total,
  onStep,
}: {
  open: boolean;
  onClose: () => void;
  pack: ListPack | null;
  image: string | null;
  sourceTitle: string;
  index: number;
  total: number;
  onStep: (delta: -1 | 1) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // "copied" kis pack ke liye hai: agle pack pe apne aap reset (effect ki zaroorat nahi)
  const [copiedFor, setCopiedFor] = useState<string | null>(null);
  const copied = !!pack && copiedFor === pack.id;

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      // Dialog khud focus le (pehle button pe ring na aaye); Tab se phir buttons pe
      d.focus();
    }
    if (!open && d.open) d.close();
  }, [open]);

  const copy = async () => {
    if (!pack) return;
    const url = `${location.origin}${location.pathname}#p-${pack.id}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedFor(pack.id);
      window.setTimeout(() => setCopiedFor(null), 1800);
    } catch {
      /* clipboard band ho toh kuch nahi */
    }
  };

  const hasPrev = index > 0;
  const hasNext = index >= 0 && index < total - 1;
  // Scenepack: Type + Downloads, koi clip count nahi. Clip pack: Clips + Processing (client spec §1, §7)
  const specs = pack ? packSpecs(pack, { downloads: formatCount(pack.downloads) }) : [];
  const library = !!pack && hasClipLibrary(pack);

  return (
    <dialog
      ref={ref}
      aria-label={pack ? `${pack.character} ${rowTitle(pack)} preview` : "Preview"}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft" && hasPrev) onStep(-1);
        if (e.key === "ArrowRight" && hasNext) onStep(1);
      }}
      tabIndex={-1}
      className="cfs-modal cfs-dialog m-auto outline-none max-h-[calc(100dvh-24px)] w-[min(1080px,calc(100vw-24px))] overflow-x-hidden overflow-y-auto rounded-3xl border border-white/10 bg-[#0c0d0e] p-0 text-white shadow-[0_50px_140px_-30px_rgb(0_0_0/0.95)] max-sm:mb-0 max-sm:w-full max-sm:rounded-b-none"
    >
      {pack && (
        <div className="relative isolate">
          {/* Peeche us pack ki dhundhli roshni + upar lime hairline */}
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-72 overflow-hidden">
            <Image key={pack.id} src={pack.thumb} alt="" fill sizes="320px" className="cfs-ambient scale-125 object-cover opacity-30 blur-3xl saturate-150" />
            <div className="absolute inset-0 bg-gradient-to-b from-transparent to-[#0c0d0e]" />
          </div>
          <span aria-hidden className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-accent-400/60 to-transparent" />

          {/* -------- Header -------- */}
          <div className="flex items-center gap-3 px-4 pt-4 sm:px-5">
            <Portrait name={pack.character} image={image} className="size-12 text-[17px]" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] leading-tight font-semibold">{pack.character}</p>
              <p className="truncate text-[12px] text-white/45">{sourceTitle}</p>
            </div>
            {total > 1 && index >= 0 && (
              <div className="flex items-center gap-1">
                <span className="mr-1.5 hidden font-mono text-[11px] text-white/40 sm:inline">
                  {index + 1} / {total}
                </span>
                <IconButton label="Previous pack" disabled={!hasPrev} onClick={() => onStep(-1)}>
                  <ChevronLeft className="size-4" />
                </IconButton>
                <IconButton label="Next pack" disabled={!hasNext} onClick={() => onStep(1)}>
                  <ChevronRight className="size-4" />
                </IconButton>
              </div>
            )}
            <IconButton label="Close preview" onClick={() => ref.current?.close()}>
              <X className="size-4" />
            </IconButton>
          </div>

          {/* -------- Body -------- */}
          <div key={pack.id} className="cfs-swap grid grid-cols-1 gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_300px]">
            <div className="min-w-0 self-start">
              <PreviewFrame image={pack.thumb} video={pack.preview} label={rowTitle(pack)} duration={pack.duration} quality={pack.quality} sizes="(min-width: 1024px) 720px, 100vw" />
              <PreviewNote video={pack.preview} quality={pack.quality} />
            </div>

            {/* Info */}
            <div className="flex min-w-0 flex-col">
              <div className="flex flex-wrap items-center gap-1.5">
                <PlatformBadge pack={pack} />
                <Chip lime>{typeLabel[pack.type]}</Chip>
                {/* Scenepack hamesha raw footage; clip pack apni processing batata hai */}
                <Chip>{pack.type === "scenepack" ? "Raw footage" : processingLabel(pack)}</Chip>
                {library && <Chip>Separate {clipNoun(pack)}s</Chip>}
                {pack.audio && <Chip>{pack.audio}</Chip>}
                {pack.host !== "r2" && <Chip>{pack.host === "mega" ? "MEGA link" : "Drive link"}</Chip>}
              </div>
              <h3 className="mt-3 font-display text-[1.5rem] leading-[1.05] font-bold tracking-[-0.025em] text-balance">{rowTitle(pack)}</h3>
              <p className="mt-2 line-clamp-4 text-[13px] leading-relaxed text-white/60">{pack.description}</p>

              <dl className="mt-4 grid grid-cols-3 gap-px overflow-hidden rounded-xl bg-white/[0.07] ring-1 ring-white/[0.07]">
                {specs.map(([l, v]) => (
                  <div key={l} className="bg-[#0f1011] px-3 py-2.5">
                    <dt className="font-mono text-[9px] tracking-[0.14em] text-white/40 uppercase">{l}</dt>
                    <dd className={cn("mt-1 text-[14px] font-semibold", l === "Quality" ? "text-accent-300" : "text-white")}>{v}</dd>
                  </div>
                ))}
              </dl>

              {pack.youtube && <YoutubeCredit video={pack.youtube} className="mt-3 text-[11.5px]" />}
              {pack.origin && <OriginCredit origin={pack.origin} className="mt-3 text-[11.5px]" />}
              <p className={cn("text-[11.5px] text-white/45", pack.youtube || pack.origin ? "mt-1" : "mt-3")}>
                Cut by <CreditLink name={pack.credit} slug={pack.creatorSlug} className="text-white/75" />
                {/* Clip pack ki tiles mein Downloads nahi hai, isliye yahan */}
                {pack.format && <> · ↓ {formatCount(pack.downloads)}</>} · {pack.ago}
                {" · "}
                <Link href={`/pack/${pack.id}`} className="text-white/70 underline-offset-2 hover:text-accent-300 hover:underline">
                  Full details
                </Link>
              </p>

              {/* Alag clips wala pack: poora ZIP yahan, pasand ke clips clip library mein */}
              {library && (
                <Link
                  href={`/pack/${pack.id}#clips`}
                  className="mt-3 flex items-center gap-2.5 rounded-xl bg-accent-400/[0.07] px-3 py-2.5 text-[12px] leading-snug text-white/70 ring-1 ring-accent-400/15 transition-colors hover:bg-accent-400/[0.12]"
                >
                  <Layers className="size-3.5 shrink-0 text-accent-300" />
                  <span className="flex-1">
                    Need only a few? <span className="text-white">Open the {clipNoun(pack)} library</span> and pick the {clipNoun(pack)}s you want.
                  </span>
                  <ChevronRight className="size-3.5 shrink-0 text-accent-300" />
                </Link>
              )}

              <div className="mt-5 flex gap-2 lg:mt-auto lg:pt-5">
                {/* Download = sponsor gateway page (client spec §6) */}
                <Link
                  href={`/download/${pack.id}`}
                  prefetch={false}
                  className="shine inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-accent-400 text-[13.5px] font-semibold text-on-accent transition-colors hover:bg-accent-300"
                >
                  <Download className="size-4" />
                  {`${library ? "Full ZIP" : "Download"} · ${formatGb(pack.sizeGb)}`}
                </Link>
                <button
                  type="button"
                  onClick={copy}
                  aria-label="Copy link to this pack"
                  title="Copy link"
                  className={cn(
                    "grid size-11 shrink-0 place-items-center rounded-xl ring-1 transition-colors",
                    copied ? "text-accent-300 ring-accent-400/50" : "text-white/75 ring-white/12 hover:text-white hover:ring-white/30",
                  )}
                >
                  {copied ? <Check className="size-4" /> : <Link2 className="size-4" />}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}

function IconButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="grid size-10 place-items-center rounded-full bg-white/[0.05] text-white/75 ring-1 ring-white/[0.08] transition-colors hover:bg-white/[0.1] hover:text-white disabled:opacity-30 disabled:hover:bg-white/[0.05]"
    >
      {children}
    </button>
  );
}

function Chip({ lime, children }: { lime?: boolean; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "rounded-md px-2 py-0.5 font-mono text-[10px] font-medium tracking-wide uppercase",
        lime ? "bg-accent-400/12 text-accent-300" : "text-white/60 ring-1 ring-white/10",
      )}
    >
      {children}
    </span>
  );
}
