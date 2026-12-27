"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, CheckSquare, ChevronLeft, ChevronRight, Download, FileArchive, Play, Square, X } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import type { Clip } from "@/lib/clips";
import { formatMb } from "@/lib/clips";
import { cn } from "@/lib/utils";

const CLIP_PAGE = 24;

/**
 * Alag-alag files wale clip pack ki library (client spec §2–3, docs/pack-system-spec.md):
 * har clip ka number, preview, checkbox aur apna download; Select all / Deselect all;
 * selected clips ka ZIP ya poora ZIP. Selection hote hi neeche bar: kitne clips + kul size.
 * Ek request = ek download (chahe 1 clip ho ya 50), isliye bar pe "Counts as 1 download".
 * Har download button download page kholta hai: /download/<id> (poora ZIP) ya ?clips=3,7,8 (chune hue / ek clip).
 */

export function ClipLibrary({
  packId,
  clips,
  thumb,
  packSizeGb,
  label,
  aside,
}: {
  packId: string;
  clips: Clip[];
  thumb: string;
  packSizeGb: number;
  /** "Denji · S1 · Clip pack" (popup / aria labels) */
  label: string;
  /**
   * Pack page ka info panel (client, 12 Dec: separate clip packs pe bada preview nahi). Diya ho toh
   * layout split: library left, yeh panel + selection card right (lg pe sticky). Phone pe panel upar.
   */
  aside?: React.ReactNode;
}) {
  const [selected, setSelected] = useState<Set<number>>(() => new Set());
  const [previewN, setPreviewN] = useState<number | null>(null);
  // Pehle 24 clips, phir "Show more" (QA, 13 Dec): 81 clips ek saath phone pe ~10k px lamba page bana dete the
  // aur source / versions bahut neeche chale jaate. Select all aur Full ZIP phir bhi saare clips lete hain.
  const [shown, setShown] = useState(CLIP_PAGE);
  const lastToggled = useRef<number | null>(null);

  const selectedMb = useMemo(() => clips.reduce((s, c) => (selected.has(c.n) ? s + c.sizeMb : s), 0), [clips, selected]);
  const allSelected = selected.size === clips.length;

  // Shift + click: pichle clip se is clip tak sab ek saath (bade packs mein jaldi chunne ke liye)
  const toggle = (n: number, range = false) => {
    // Pichla clip abhi padh lo: setSelected ka updater baad mein chalta hai, tab tak ref badal chuka hota
    const from = range ? lastToggled.current : null;
    setSelected((prev) => {
      const next = new Set(prev);
      const on = !prev.has(n);
      if (from !== null) {
        const [a, b] = [from, n].sort((x, y) => x - y);
        for (let i = a; i <= b; i++) {
          if (on) next.add(i);
          else next.delete(i);
        }
      } else if (on) next.add(n);
      else next.delete(n);
      return next;
    });
    lastToggled.current = n;
  };

  // Download page ke links: ek request = ek download
  const fullHref = `/download/${packId}`;
  const clipsHref = (ns: number[]) => `/download/${packId}?clips=${ns.join(",")}`;
  const selectedHref = clipsHref([...selected].sort((a, b) => a - b));

  const preview = previewN ? clips[previewN - 1] : null;

  // Library ka header + clips grid (dono layouts mein same)
  const library = (
    <>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="clips-title" className="font-display text-[1.6rem] leading-none font-bold tracking-[-0.025em]">
              Clip library
            </h2>
            <p className="mt-2 text-[13.5px] text-white/50">
              {clips.length} clips, each its own file. Preview any clip, then grab just the ones you need.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelected(allSelected ? new Set() : new Set(clips.map((c) => c.n)))}
              className="inline-flex h-9 items-center gap-2 rounded-xl px-3 text-[12.5px] text-white/75 ring-1 ring-white/12 transition-colors hover:text-white hover:ring-white/30"
            >
              {allSelected ? <Square className="size-3.5" /> : <CheckSquare className="size-3.5" />}
              {allSelected ? "Deselect all" : "Select all"}
            </button>
            {!aside && (
              <Link href={fullHref} prefetch={false} className={cn(primary, "h-9 px-3.5 text-[12.5px]")}>
                <FileArchive className="size-3.5" /> Full ZIP · {packSizeGb} GB
              </Link>
            )}
          </div>
        </div>

        <p className="mt-3 font-mono text-[11px] text-white/35 max-lg:hidden">Tip: shift + click to select a range.</p>

        <ul className={cn("mt-4 grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3", aside ? "xl:grid-cols-4" : "lg:grid-cols-4 2xl:grid-cols-5")}>
          {clips.slice(0, shown).map((c) => {
            const on = selected.has(c.n);
            return (
              <li key={c.n} className="cfc-clip group/clip" data-on={on ? "" : undefined} style={{ ["--i" as string]: Math.min(c.n - 1, 24) }}>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setPreviewN(c.n)}
                    aria-label={`Preview clip ${pad(c.n)}`}
                    suppressHydrationWarning
                    className={cn(
                      "img-skeleton relative block aspect-video w-full overflow-hidden rounded-xl bg-ink-800 ring-1 transition-[box-shadow] duration-300",
                      on ? "ring-2 ring-accent-400" : "ring-white/[0.08] group-hover/clip:ring-white/25",
                    )}
                  >
                    <Image
                      src={c.thumb ?? thumb}
                      alt=""
                      fill
                      sizes="(min-width: 1536px) 18vw, (min-width: 1024px) 22vw, (min-width: 640px) 30vw, 46vw"
                      className={cn("cfc-clip-img object-cover", !c.thumb && "scale-[1.6]")}
                      style={c.thumb ? undefined : { objectPosition: c.crop }}
                    />
                    <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/30" />
                    <span className="absolute top-2 left-2 rounded-md bg-black/60 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-white backdrop-blur-sm">
                      {pad(c.n)}
                    </span>
                    <span className="absolute right-2 bottom-2 rounded bg-black/65 px-1 font-mono text-[10px] text-white/90">{c.duration}</span>
                    <span className="absolute inset-0 grid place-items-center opacity-0 transition-opacity duration-300 group-hover/clip:opacity-100">
                      <span className="grid size-10 place-items-center rounded-full bg-accent-400 text-on-accent">
                        <Play className="ml-0.5 size-4 fill-current" />
                      </span>
                    </span>
                  </button>
                  {/* Checkbox: thumbnail ke upar, apna alag button (preview na khule) */}
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    aria-label={`Select clip ${pad(c.n)}`}
                    onClick={(e) => toggle(c.n, e.shiftKey)}
                    className={cn(
                      "absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-lg transition-[background-color,color,box-shadow]",
                      on ? "bg-accent-400 text-on-accent" : "bg-black/55 text-transparent ring-1 ring-white/40 backdrop-blur-sm hover:ring-white/80",
                    )}
                  >
                    <Check className="size-4" strokeWidth={3} />
                  </button>
                </div>
                <div className="mt-2 flex items-center gap-2 px-0.5">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-medium text-white">Clip {pad(c.n)}</span>
                    <span className="block font-mono text-[10.5px] text-white/45">{formatMb(c.sizeMb)}</span>
                  </span>
                  <Link
                    href={clipsHref([c.n])}
                    prefetch={false}
                    aria-label={`Download clip ${pad(c.n)}`}
                    title="Download this clip"
                    className="grid size-8 shrink-0 place-items-center rounded-lg text-white/70 ring-1 ring-white/12 transition-colors hover:bg-accent-400 hover:text-on-accent hover:ring-accent-400"
                  >
                    <Download className="size-3.5" />
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
        {shown < clips.length && (
          <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setShown((n) => n + CLIP_PAGE)}
              className="inline-flex h-10 items-center gap-2.5 rounded-xl border border-white/12 px-5 text-[13px] font-medium text-white/85 transition-colors hover:border-accent-400/50 hover:text-white"
            >
              Show more <span className="font-mono text-[11px] text-white/40">{clips.length - shown} left</span>
            </button>
            <button type="button" onClick={() => setShown(clips.length)} className="h-10 rounded-xl px-4 text-[13px] text-white/55 transition-colors hover:text-white">
              Show all {clips.length}
            </button>
          </div>
        )}
    </>
  );

  return (
    <section id="clips" aria-labelledby="clips-title" className="scroll-mt-20">
      {aside ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8 xl:grid-cols-[minmax(0,1fr)_380px]">
          {/* Right panel (phone pe upar): pack info + Full ZIP, neeche chune hue clips ka card */}
          <aside className="cfh-in min-w-0 space-y-3 self-start [animation-delay:120ms] no-scrollbar lg:sticky lg:top-[72px] lg:order-2 lg:max-h-[calc(100svh-88px)] lg:overflow-y-auto">
            {aside}
            <SelectionCard
              count={selected.size}
              sizeMb={selectedMb}
              numbers={[...selected].sort((a, b) => a - b)}
              href={selectedHref}
              onClear={() => setSelected(new Set())}
            />
          </aside>
          <div className="cfh-in min-w-0 [animation-delay:60ms] lg:order-1">{library}</div>
        </div>
      ) : (
        library
      )}

      {/* Selection bar: kuch bhi chuna ho toh neeche tairta hai */}
      <div className={cn("cfc-bar fixed inset-x-0 bottom-0 z-40 px-3 pb-3 sm:px-6 sm:pb-5", !!aside && "lg:hidden")} data-on={selected.size ? "" : undefined} aria-hidden={!selected.size}>
        <div className="mx-auto flex max-w-[760px] items-center gap-3 rounded-2xl border border-white/10 bg-[#111213]/95 p-2 pl-4 shadow-[0_30px_60px_-20px_rgb(0_0_0/0.95)] backdrop-blur-xl">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14px] font-semibold text-white" aria-live="polite">
              {selected.size} {selected.size === 1 ? "clip" : "clips"} selected
              <span className="font-normal text-white/50"> · {formatMb(selectedMb)}</span>
            </span>
            <span className="block truncate font-mono text-[10.5px] text-white/40">
              {selected.size === 1 ? "Original file" : "One ZIP, original quality"}. Counts as 1 download.
            </span>
          </span>
          <button
            type="button"
            tabIndex={selected.size ? undefined : -1}
            onClick={() => setSelected(new Set())}
            className="hidden h-10 items-center rounded-xl px-3 text-[13px] text-white/65 transition-colors hover:text-white sm:inline-flex"
          >
            Clear
          </button>
          <Link href={selectedHref} prefetch={false} tabIndex={selected.size ? undefined : -1} className={cn(primary, "h-10 px-4 text-[13.5px]")}>
            <Download className="size-4" /> <span className="max-sm:hidden">Download</span> {selected.size === 1 ? "clip" : "ZIP"}
          </Link>
        </div>
      </div>

      <ClipDialog
        clip={preview}
        total={clips.length}
        thumb={thumb}
        label={label}
        selected={preview ? selected.has(preview.n) : false}
        onToggle={() => preview && toggle(preview.n)}
        onStep={(d) => setPreviewN((n) => (n ? Math.min(clips.length, Math.max(1, n + d)) : n))}
        onClose={() => setPreviewN(null)}
        downloadHref={preview ? clipsHref([preview.n]) : fullHref}
      />
    </section>
  );
}

const pad = (n: number) => String(n).padStart(2, "0");
const primary = "inline-flex items-center justify-center gap-2 rounded-xl bg-accent-400 font-semibold whitespace-nowrap text-on-accent transition-colors hover:bg-accent-300";

/* ---------------- Ek clip ka preview (native <dialog>, source page ke popup jaisa) ---------------- */

function ClipDialog({
  clip,
  total,
  thumb,
  label,
  selected,
  onToggle,
  onStep,
  onClose,
  downloadHref,
}: {
  clip: Clip | null;
  total: number;
  thumb: string;
  label: string;
  selected: boolean;
  onToggle: () => void;
  onStep: (d: -1 | 1) => void;
  onClose: () => void;
  downloadHref: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const open = !!clip;

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      d.focus();
    }
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={clip ? `${label}, clip ${pad(clip.n)}` : "Clip preview"}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") onStep(-1);
        if (e.key === "ArrowRight") onStep(1);
      }}
      tabIndex={-1}
      className="cfs-modal m-auto max-h-[calc(100dvh-24px)] w-[min(860px,calc(100vw-24px))] overflow-x-hidden overflow-y-auto rounded-3xl border border-white/10 bg-[#0c0d0e] p-0 text-white shadow-[0_50px_140px_-30px_rgb(0_0_0/0.95)] outline-none max-sm:mb-0 max-sm:w-full max-sm:rounded-b-none"
    >
      {clip && (
        <div className="relative">
          <span aria-hidden className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-accent-400/60 to-transparent" />
          <div className="flex items-center gap-3 px-4 pt-4 sm:px-5">
            <div className="min-w-0 flex-1">
              <p className="text-[15px] leading-tight font-semibold">Clip {pad(clip.n)}</p>
              <p className="truncate text-[12px] text-white/45">{label}</p>
            </div>
            <span className="mr-1 font-mono text-[11px] text-white/40">
              {clip.n} / {total}
            </span>
            <RoundButton label="Previous clip" disabled={clip.n <= 1} onClick={() => onStep(-1)}>
              <ChevronLeft className="size-4" />
            </RoundButton>
            <RoundButton label="Next clip" disabled={clip.n >= total} onClick={() => onStep(1)}>
              <ChevronRight className="size-4" />
            </RoundButton>
            <RoundButton label="Close preview" onClick={() => ref.current?.close()}>
              <X className="size-4" />
            </RoundButton>
          </div>

          <div key={clip.n} className="cfs-swap p-4 sm:p-5">
            <div className="relative aspect-video overflow-hidden rounded-2xl bg-black ring-1 ring-white/10">
              <Image src={clip.thumb ?? thumb} alt="" fill sizes="(min-width: 900px) 820px, 100vw" className={cn("cfs-player-img object-cover", !clip.thumb && "scale-[1.6]")} style={clip.thumb ? undefined : { objectPosition: clip.crop }} />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30" />
              <span className="absolute top-3 left-3 rounded-md bg-black/60 px-2 py-1 font-mono text-[11px] font-semibold backdrop-blur-sm">{pad(clip.n)}</span>
              <div className="absolute inset-0 grid place-items-center">
                <span className="cfs-play grid size-14 place-items-center rounded-full bg-accent-400 text-on-accent">
                  <Play className="ml-1 size-5 fill-current" />
                </span>
              </div>
              <div className="absolute inset-x-0 bottom-0 flex items-center gap-3 px-3.5 pb-3 text-white/85">
                <span className="font-mono text-[10.5px] text-white/70">00:00 / {clip.duration}</span>
                <span className="relative h-1 flex-1 overflow-hidden rounded-full bg-white/15">
                  <span className="cfs-scrub absolute inset-y-0 left-0 w-0 rounded-full bg-accent-400" />
                </span>
              </div>
            </div>
            <p className="mt-3 text-center text-[12px] text-white/40">The clip plays here once uploads go live.</p>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="mr-auto font-mono text-[12px] text-white/55">
                {clip.duration} · {formatMb(clip.sizeMb)} · original file
              </span>
              <button
                type="button"
                aria-pressed={selected}
                onClick={onToggle}
                className={cn(
                  "inline-flex h-10 items-center gap-2 rounded-xl px-3.5 text-[13px] ring-1 transition-colors",
                  selected ? "text-accent-300 ring-accent-400/50" : "text-white/80 ring-white/12 hover:ring-white/30",
                )}
              >
                {selected ? <CheckSquare className="size-4" /> : <Square className="size-4" />}
                {selected ? "Selected" : "Select"}
              </button>
              <Link href={downloadHref} prefetch={false} className={cn(primary, "h-10 px-4 text-[13px]")}>
                <Download className="size-4" /> Download clip
              </Link>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}

function RoundButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="grid size-9 place-items-center rounded-full bg-white/5 text-white/75 ring-1 ring-white/8 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-30"
    >
      {children}
    </button>
  );
}

/**
 * Split layout ka right card (lg+; phone pe neeche wala floating bar hi hai): kuch na chuna ho toh
 * hint, chune ho toh numbers + kul size + "Download selected ZIP". Ek request = ek download.
 */
function SelectionCard({ count, sizeMb, numbers, href, onClear }: { count: number; sizeMb: number; numbers: number[]; href: string; onClear: () => void }) {
  if (!count) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-dashed border-white/12 p-4 text-[12.5px] leading-relaxed text-white/50 max-lg:hidden">
        <CheckSquare className="mt-0.5 size-4 shrink-0 text-accent-300" />
        <p>
          <span className="text-white/80">Need only a few?</span> Tick clips on the left (shift + click for a range) and get them as one ZIP.
        </p>
      </div>
    );
  }
  const shown = numbers.slice(0, 14);
  return (
    <div className="cfs-swap rounded-2xl border border-accent-400/25 bg-accent-400/[0.05] p-4 max-lg:hidden">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[14px] font-semibold text-white" aria-live="polite">
          {count} {count === 1 ? "clip" : "clips"} selected
        </p>
        <span className="font-mono text-[11px] text-white/55">{formatMb(sizeMb)}</span>
      </div>
      <p className="mt-2 flex flex-wrap gap-1">
        {shown.map((n) => (
          <span key={n} className="rounded-md bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10.5px] text-white/75">
            {pad(n)}
          </span>
        ))}
        {numbers.length > shown.length && <span className="px-1 font-mono text-[10.5px] text-white/45">+{numbers.length - shown.length}</span>}
      </p>
      <div className="mt-3.5 flex items-center gap-2">
        <Link href={href} prefetch={false} className={cn(primary, "h-10 flex-1 px-4 text-[13.5px]")}>
          <Download className="size-4" /> {count === 1 ? "Download clip" : "Download selected ZIP"}
        </Link>
        <button type="button" onClick={onClear} className="h-10 rounded-xl px-3 text-[12.5px] text-white/60 ring-1 ring-white/12 transition-colors hover:text-white hover:ring-white/30">
          Clear
        </button>
      </div>
      <p className="mt-2 font-mono text-[10.5px] text-white/40">{count === 1 ? "Original file" : "One ZIP, original quality"} · counts as 1 download</p>
    </div>
  );
}
