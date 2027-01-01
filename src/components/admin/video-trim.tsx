"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Pause, Play, Plus, X } from "lucide-react";
import { Field, primaryBtn, Segmented } from "@/components/site/form-bits";
import { CutError, cutMp4, openMp4, snapCut, type CutRange, type Mp4 } from "@/lib/mp4-cut";
import { belowMinimum, formatLength, fpsOptions, type PackKind, type Quality } from "@/lib/pack-rules";
import { cn, formatSize } from "@/lib/utils";
import { qualityOf } from "@/lib/video-probe";
import { field } from "./form-steps";

/**
 * YouTube Clipper ka trim (client, 29 Dec): poori video, ya ek / kai hisse ek file mein jode hue. Sab browser mein, upload se pehle:
 * sirf kata hua hissa upload hota hai aur quality wahi rehti hai (lib/mp4-cut.ts).
 */

/** File ki apni baatein, bina chalaye: jo video browser na chala paaye uski length / resolution bhi pata rehti hai */
export type VideoFacts = { file: File; seconds: number; quality: Quality | null; size: string; fps: number | null };
export type TrimState = { trim: boolean; parts: CutRange[] };
export const noTrim: TrimState = { trim: false, parts: [] };
const MAX_PARTS = 20;

/** "1:02.5" */
const clock = (s: number) => {
  const tenths = Math.round(s * 10), whole = Math.floor(tenths / 10);
  return `${whole >= 3600 ? `${Math.floor(whole / 3600)}:${String(Math.floor(whole / 60) % 60).padStart(2, "0")}` : Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}.${tenths % 10}`;
};
/** "62", "1:02.5", "1:02:03" → seconds */
const readClock = (t: string) => (/^\d{1,5}(:[0-5]?\d){0,2}([.,]\d+)?$/.test(t.trim()) ? t.trim().replace(",", ".").split(":").reduce((n, p) => n * 60 + Number(p), 0) : null);

function factsOf(mp4: Mp4, file: File, seconds: number): VideoFacts {
  const rate = (mp4.frames.length - 1) / mp4.seconds;
  const { width, height } = mp4;
  return { file, seconds, quality: qualityOf({ width, height, seconds, frame: null }), size: `${width} × ${height}`, fps: fpsOptions("interpolated").find((f) => Math.abs(f - rate) < 0.6) ?? null };
}

export function VideoTrim({ file, kind, value, onChange, onUse, onRemove }: { file: File; kind: PackKind; value: TrimState; onChange: (v: TrimState) => void; onUse: (file: File, facts: VideoFacts | null) => void; onRemove: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [read, setRead] = useState<{ file: File; mp4: Mp4 | null; error: string | null } | null>(null);
  const [blind, setBlind] = useState(false);
  const [playing, setPlaying] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (video.current) video.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  useEffect(() => {
    let live = true;
    openMp4(file)
      .then((mp4) => ({ file, mp4, error: mp4 ? null : "Only MP4 and MOV files can be trimmed here. This one can be used in full." }))
      .catch((e) => ({ file, mp4: null, error: e instanceof CutError ? e.message : "This file couldn't be read. Choose it again." }))
      .then((r) => live && setRead(r));
    return () => {
      live = false;
    };
  }, [file]);

  const ready = read?.file === file ? read : null;
  const mp4 = ready?.mp4 ?? null;
  const { trim, parts } = value;
  const several = parts.length > 1;
  const real = mp4 && trim ? parts.map((p) => snapCut(mp4, p, several)) : [];
  const seconds = trim ? real.reduce((n, p) => n + p.end - p.start, 0) : (mp4?.seconds ?? null);
  const short = seconds !== null && kind === "scenepack" ? belowMinimum({ type: kind, format: null, seconds, clips: 0, youtube: true }) : null;
  // Ek hissa: cut frame pe exact hota hai, par kuch apps keyframe se dikhate hain
  const clean = mp4 && trim && parts.length === 1 ? snapCut(mp4, parts[0], true).start : 0;
  const extra = real.length === 1 ? real[0].start - clean : 0;

  const seek = (t: number) => {
    setPlaying(null);
    if (!video.current) return;
    video.current.pause();
    video.current.currentTime = t;
  };
  const change = (n: number, next: Partial<CutRange>) => {
    const max = mp4!.seconds;
    const p = { ...parts[n], ...next };
    if (next.start !== undefined) p.start = Math.min(Math.max(0, p.start), p.end - 0.2);
    if (next.end !== undefined) p.end = Math.max(Math.min(max, p.end), p.start + 0.2);
    onChange({ trim, parts: parts.map((x, i) => (i === n ? p : x)) });
    setError(null);
    seek(next.start !== undefined ? p.start : Math.max(p.start, p.end - 0.05));
  };
  const playPart = (n: number) => {
    const v = video.current;
    if (!v) return;
    if (playing === n) return seek(v.currentTime);
    v.currentTime = parts[n].start;
    setPlaying(n);
    v.play().catch(() => setPlaying(null));
  };
  const addPart = () => {
    const from = parts.at(-1)!.end < mp4!.seconds - 1 ? parts.at(-1)!.end : 0;
    onChange({ trim, parts: [...parts, { start: from, end: Math.min(mp4!.seconds, from + 30) }] });
    seek(from);
  };

  const use = () => {
    video.current?.pause();
    try {
      if (!trim) return onUse(file, mp4 && factsOf(mp4, file, mp4.seconds));
      const cut = cutMp4(mp4!, parts);
      onUse(cut, factsOf(mp4!, cut, seconds!));
    } catch (e) {
      setError(e instanceof CutError ? e.message : "The video couldn't be trimmed. Choose the file again, or use the full video.");
    }
  };

  return (
    <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3 sm:p-3.5">
      <div className="flex items-center gap-3">
        <p className="min-w-0 flex-1 truncate text-[13px] text-white/90">
          {file.name}
          <span className="text-white/50">, {formatSize(file.size)}</span>
        </p>
        <button type="button" onClick={onRemove} className="h-9 shrink-0 rounded-lg border border-white/12 px-3 text-[12.5px] text-white/85 transition-colors hover:border-white/30 hover:text-white">
          Change file
        </button>
      </div>

      <video
        ref={video}
        controls
        playsInline
        preload="metadata"
        onError={() => setBlind(true)}
        onLoadedData={() => setBlind(false)}
        onTimeUpdate={(e) => {
          if (playing !== null && e.currentTarget.currentTime >= parts[playing]?.end) seek(parts[playing].end);
        }}
        className={cn("mt-3 aspect-video max-h-[420px] w-full rounded-lg bg-black object-contain", blind && "hidden")}
      />
      {blind && <p className="mt-3 rounded-lg bg-amber-300/[0.07] px-3 py-2.5 text-[12.5px] leading-relaxed text-amber-100/90">Your browser can&apos;t play this video.{mp4 && " You can still use it, or type the times to trim it."}</p>}

      <div className="mt-3 max-w-sm">
        <Segmented
          value={trim ? "trim" : "full"}
          options={[["full", "Full video"], ["trim", "Trim it"]]}
          onChange={(v) => {
            if (v === "trim" && !mp4) return setError(ready?.error ?? null);
            setError(null);
            seek(0);
            onChange({ trim: v === "trim", parts: parts.length || !mp4 ? parts : [{ start: 0, end: mp4.seconds }] });
          }}
        />
      </div>

      {trim && mp4 && (
        <ol className="mt-4 space-y-5">
          {parts.map((p, n) => (
            <li key={n}>
              <div className="flex items-center gap-2">
                <p className="min-w-0 flex-1 text-[13px] text-white/85">
                  {several ? `Part ${n + 1}` : "Your cut"}
                  <span className="text-white/50 tabular-nums">, {formatLength(Math.max(1, real[n].end - real[n].start))} long</span>
                </p>
                {!blind && (
                  <button type="button" onClick={() => playPart(n)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/12 px-3 text-[12.5px] text-white/85 transition-colors hover:border-white/30 hover:text-white">
                    {playing === n ? <Pause className="size-3.5" /> : <Play className="size-3.5" />} {playing === n ? "Stop" : "Play it"}
                  </button>
                )}
                {several && (
                  <button type="button" aria-label={`Remove part ${n + 1}`} onClick={() => onChange({ trim, parts: parts.filter((_, i) => i !== n) })} className="grid size-9 place-items-center rounded-lg text-white/55 transition-colors hover:bg-white/[0.07] hover:text-white">
                    <X className="size-4" />
                  </button>
                )}
              </div>
              <div className="cut-range mt-1.5" style={{ "--from": p.start / mp4.seconds, "--to": p.end / mp4.seconds } as React.CSSProperties}>
                <input type="range" min={0} max={mp4.seconds} step={0.1} value={p.start} onChange={(e) => change(n, { start: Number(e.target.value) })} aria-label={several ? `Start of part ${n + 1}` : "Start"} aria-valuetext={clock(p.start)} style={p.start > mp4.seconds / 2 ? { zIndex: 2 } : undefined} />
                <input type="range" min={0} max={mp4.seconds} step={0.1} value={p.end} onChange={(e) => change(n, { end: Number(e.target.value) })} aria-label={several ? `End of part ${n + 1}` : "End"} aria-valuetext={clock(p.end)} />
              </div>
              <div className="mt-2 grid gap-3 min-[420px]:grid-cols-2">
                <TimeField label="Start" value={p.start} onChange={(start) => change(n, { start })} now={blind ? null : () => video.current?.currentTime ?? 0} />
                <TimeField label="End" value={p.end} onChange={(end) => change(n, { end })} now={blind ? null : () => video.current?.currentTime ?? 0} />
              </div>
              {several && parts[n].start - real[n].start > 0.15 && <p className="mt-2 text-[12px] text-white/50">Starts at {clock(real[n].start)}, the closest clean cut before your mark.</p>}
            </li>
          ))}
        </ol>
      )}
      {trim && mp4 && parts.length < MAX_PARTS && (
        <button type="button" onClick={addPart} className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg border border-dashed border-white/20 px-3.5 text-[13px] text-white/80 transition-colors hover:border-white/40 hover:text-white">
          <Plus className="size-4" /> Add another part
        </button>
      )}
      {several && trim && <p className="mt-2 text-[12px] text-white/50">The parts are joined into one video, in this order.</p>}
      {trim && extra > 0.15 && (
        <p className="mt-3 text-[12.5px] leading-relaxed text-white/60">
          The cut is exact, but some editing apps also show the {extra.toFixed(1)} s before it.{" "}
          <button type="button" onClick={() => change(0, { start: clean })} className="text-white/85 underline underline-offset-2 hover:text-white">
            Start at {clock(clean)} to avoid that
          </button>
        </p>
      )}
      {(short || error) && (
        <p role="alert" className="mt-3 rounded-xl bg-rose-400/10 px-3 py-2.5 text-[12.5px] leading-relaxed text-rose-200">
          {short ?? error}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/[0.06] pt-3.5">
        <button type="button" disabled={!ready || short !== null} onClick={use} className={cn(primaryBtn, "h-11")}>
          {trim ? "Use this cut" : "Use the full video"} <ArrowRight className="size-4" />
        </button>
        <p className="text-[12.5px] text-white/55 tabular-nums">{!ready ? "Reading the video" : seconds !== null && `${formatLength(Math.max(1, seconds))} long, original quality`}</p>
      </div>
    </div>
  );
}

function TimeField({ label, value, now, onChange }: { label: string; value: number; now: (() => number) | null; onChange: (v: number) => void }) {
  // Likhte waqt apna text, chhodte hi asli value
  const [typed, setTyped] = useState<string | null>(null);
  const commit = () => {
    const v = typed === null ? null : readClock(typed);
    setTyped(null);
    if (v !== null) onChange(v);
  };
  return (
    <Field label={label}>
      <span className="flex gap-1.5">
        <input value={typed ?? clock(value)} onChange={(e) => setTyped(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), commit())} className={cn(field, "min-w-0 flex-1 tabular-nums", typed !== null && readClock(typed) === null && "border-rose-400/50")} />
        {now && (
          <button type="button" onClick={() => onChange(now())} className="h-11 shrink-0 rounded-xl border border-white/12 px-3 text-[12.5px] whitespace-nowrap text-white/80 transition-colors hover:border-white/30 hover:text-white">
            Set to now
          </button>
        )}
      </span>
    </Field>
  );
}
