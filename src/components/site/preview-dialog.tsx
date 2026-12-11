"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Download, Layers, Link2, LoaderCircle, Maximize, Play, Volume2, X } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { cn, formatCount } from "@/lib/utils";
import { hasClipLibrary, packSpecs, processingLabel } from "@/lib/pack-meta";
import { Avatar, cropFor, rowTitle, type DownloadState, type ListPack } from "./pack-bits";

/**
 * Source page ka preview popup (client, 8 Dec: "more polished, consistent with the site").
 * Native <dialog> (Esc, focus trap free mein), khulna / band hona CSS transition se (@starting-style).
 * Left: player jaisa frame (asli preview clip uploads ke baad yahin chalegi). Right: specs + Download.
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
  dl,
  onDownload,
}: {
  open: boolean;
  onClose: () => void;
  pack: ListPack | null;
  image: string | null;
  sourceTitle: string;
  index: number;
  total: number;
  onStep: (delta: -1 | 1) => void;
  dl: DownloadState;
  onDownload: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // Note / "copied" kis pack ke liye hai: agle pack pe apne aap reset (effect ki zaroorat nahi)
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [copiedFor, setCopiedFor] = useState<string | null>(null);
  const note = !!pack && noteFor === pack.id;
  const copied = !!pack && copiedFor === pack.id;
  const setNote = () => setNoteFor(pack?.id ?? null);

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
            <Avatar name={pack.character} image={image} className="size-9 text-[14px]" />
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
          <div key={pack.id} className="cfs-swap grid gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_300px]">
            {/* Player */}
            <div className="cfs-player group/player relative aspect-video overflow-hidden rounded-2xl bg-black ring-1 ring-white/10">
              <Image
                src={pack.thumb}
                alt=""
                fill
                sizes="(min-width: 1024px) 720px, 100vw"
                className="cfs-player-img scale-110 object-cover"
                style={{ objectPosition: cropFor(pack.id) }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/5 to-black/40" />

              <span className="absolute top-3 left-3 flex items-center gap-1.5 rounded-md bg-black/55 px-2 py-1 font-mono text-[10px] tracking-[0.12em] text-white/80 uppercase backdrop-blur-sm">
                <span className="size-1.5 rounded-full bg-accent-400" /> Preview
              </span>

              {/* Beech ka play (clip abhi nahi hai: tap pe saaf batata hai) */}
              <div className="absolute inset-0 grid place-items-center">
                {note ? (
                  <p className="cfs-swap mx-6 max-w-xs rounded-2xl bg-black/70 px-4 py-3 text-center text-[13px] leading-snug text-white/85 ring-1 ring-white/10 backdrop-blur-md">
                    The preview clip plays here once the first uploads go live.
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={setNote}
                    aria-label="Play preview"
                    className="cfs-play grid size-16 place-items-center rounded-full bg-accent-400 text-on-accent transition-transform duration-300 hover:scale-105 active:scale-95"
                  >
                    <Play className="ml-1 size-6 fill-current" />
                  </button>
                )}
              </div>

              {/* Player controls (look; asli video ke saath kaam karenge) */}
              <div className="absolute inset-x-0 bottom-0 flex items-center gap-3 px-3.5 pt-6 pb-3 text-white/85">
                <Play className="size-3.5 fill-current" />
                <span className="font-mono text-[10.5px] whitespace-nowrap text-white/70">00:00 / {pack.duration}</span>
                <span className="relative h-1 flex-1 overflow-hidden rounded-full bg-white/15">
                  <span className="absolute inset-y-0 left-0 w-1/4 rounded-full bg-white/20" />
                  <span className="cfs-scrub absolute inset-y-0 left-0 w-0 rounded-full bg-accent-400" />
                </span>
                <span className="rounded bg-white/10 px-1.5 py-px font-mono text-[9.5px] font-semibold">{pack.quality}</span>
                <Volume2 className="size-3.5 max-sm:hidden" />
                <Maximize className="size-3.5 max-sm:hidden" />
              </div>
            </div>

            {/* Info */}
            <div className="flex min-w-0 flex-col">
              <div className="flex flex-wrap items-center gap-1.5">
                <Chip lime>{pack.type === "scenepack" ? "Scenepack" : "Clip pack"}</Chip>
                {/* Scenepack hamesha raw footage; clip pack apni processing batata hai */}
                <Chip>{pack.type === "scenepack" ? "Raw footage" : processingLabel(pack)}</Chip>
                {library && <Chip>Separate clips</Chip>}
                {pack.audio && <Chip>{pack.audio}</Chip>}
                {pack.host !== "r2" && <Chip>{pack.host === "mega" ? "MEGA link" : "Drive link"}</Chip>}
              </div>
              <h3 className="mt-3 font-display text-[1.5rem] leading-[1.05] font-bold tracking-[-0.025em] text-balance">{rowTitle(pack)}</h3>
              <p className="mt-2 line-clamp-3 text-[12.5px] leading-relaxed text-white/55">{pack.description}</p>

              <dl className="mt-4 grid grid-cols-3 gap-px overflow-hidden rounded-xl bg-white/[0.07] ring-1 ring-white/[0.07]">
                {specs.map(([l, v]) => (
                  <div key={l} className="bg-[#0f1011] px-3 py-2.5">
                    <dt className="font-mono text-[9px] tracking-[0.14em] text-white/40 uppercase">{l}</dt>
                    <dd className={cn("mt-1 text-[14px] font-semibold", l === "Quality" ? "text-accent-300" : "text-white")}>{v}</dd>
                  </div>
                ))}
              </dl>

              <p className="mt-3 text-[11.5px] text-white/45">
                Cut by <span className="text-white/75">{pack.credit}</span>
                {/* Clip pack ki tiles mein Downloads nahi hai, isliye yahan */}
                {pack.type === "clippack" && <> · ↓ {formatCount(pack.downloads)}</>} · {pack.ago}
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
                    Need only a few? <span className="text-white">Open the clip library</span> and pick the clips you want.
                  </span>
                  <ChevronRight className="size-3.5 shrink-0 text-accent-300" />
                </Link>
              )}

              <div className="mt-5 flex gap-2 lg:mt-auto lg:pt-5">
                <button
                  type="button"
                  onClick={onDownload}
                  className={cn(
                    "shine inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl text-[13.5px] font-semibold transition-colors",
                    dl?.done ? "bg-white/[0.08] text-white" : "bg-accent-400 text-on-accent hover:bg-accent-300",
                  )}
                >
                  {dl ? dl.done ? <Check className="size-4" /> : <LoaderCircle className="size-4 animate-spin" /> : <Download className="size-4" />}
                  {dl ? (dl.done ? "Opens at launch" : "Preparing…") : `${library ? "Full ZIP" : "Download"} · ${pack.sizeGb} GB`}
                </button>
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
      className="grid size-9 place-items-center rounded-full bg-white/[0.05] text-white/75 ring-1 ring-white/[0.08] transition-colors hover:bg-white/[0.1] hover:text-white disabled:opacity-30 disabled:hover:bg-white/[0.05]"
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
