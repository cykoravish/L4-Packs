"use client";

import Image from "next/image";
import { useEffect } from "react";
import { AudioWaveform, Mic, Music, Pause, Play, SkipBack, SkipForward, Volume1, Volume2, VolumeX, X } from "lucide-react";
import { close, next, prev, seek, setVolume, toggle, useAudio, type Track } from "./audio-store";
import { mediaSrc } from "@/lib/media";
import { cn } from "@/lib/utils";

const kitLabel: Record<Track["kit"], string> = { music: "Music", sfx: "SFX", "voice-line": "Voice line" };
const kitIcon: Record<Track["kit"], React.ReactNode> = {
  music: <Music className="size-4" />,
  sfx: <AudioWaveform className="size-4" />,
  "voice-line": <Mic className="size-4" />,
};
const clock = (s: number) => (Number.isFinite(s) && s > 0 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "0:00");

const iconBtn =
  "grid size-9 shrink-0 place-items-center rounded-full text-white/70 transition-colors hover:bg-white/[0.07] hover:text-white disabled:pointer-events-none disabled:opacity-30";

/**
 * Neeche ka audio player (client, 18 Dec): music / SFX / voice line chalu karte hi aata hai aur site pe kahin bhi
 * jao, bajta rehta hai (SiteShell mein hai). Play / pause, pichhla / agla (usi list mein), seek, volume (sm+), band.
 * Phone ke lock screen / headphone buttons bhi (Media Session).
 */
export function AudioDock() {
  const track = useAudio((s) => s.track);
  const paused = useAudio((s) => s.paused);
  const time = useAudio((s) => s.time);
  const duration = useAudio((s) => s.duration);
  const volume = useAudio((s) => s.volume);
  const hasPrev = useAudio((s) => s.queue.length > 1 || s.time > 3);
  const hasNext = useAudio((s) => s.queue.findIndex((t) => t.id === s.track?.id) < s.queue.length - 1);
  const position = useAudio((s) => {
    const i = s.queue.findIndex((t) => t.id === s.track?.id);
    return s.queue.length > 1 && i >= 0 ? `${i + 1} / ${s.queue.length}` : null;
  });

  useMediaSession(track);

  const pct = duration ? Math.min(100, (time / duration) * 100) : 0;
  const VolumeIcon = volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

  return (
    <div className="cfa-dock fixed inset-x-0 bottom-0 z-40 px-3 pb-3 sm:px-6 sm:pb-5" data-on={track ? "" : undefined} aria-hidden={!track}>
      {track && (
        <section
          aria-label="Audio player"
          className="glass-strong relative mx-auto max-w-[980px] overflow-hidden rounded-2xl shadow-[0_18px_50px_-12px_rgba(0,0,0,0.75)] ring-1 ring-white/[0.09]"
        >
          {/* Phone: upar patli progress line (seek bar sm+ pe beech mein) */}
          <div aria-hidden className="absolute inset-x-0 top-0 h-[2px] bg-white/[0.06] sm:hidden">
            <div className="h-full bg-accent-400 transition-[width] duration-300 ease-linear" style={{ width: `${pct}%` }} />
          </div>

          <div className="flex items-center gap-2 px-2.5 py-2 sm:gap-4 sm:px-3.5 sm:py-2.5">
            <span className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-accent-400/10 text-accent-300 ring-1 ring-white/[0.08] sm:size-11">
              {track.image ? <Image src={track.image} alt="" fill sizes="48px" className="object-cover object-top" /> : kitIcon[track.kit]}
            </span>

            <div className="min-w-0 flex-1 sm:w-[clamp(9rem,20vw,15rem)] sm:flex-none">
              <p className="truncate text-[13.5px] leading-tight font-semibold text-white" title={track.title}>
                {track.title}
              </p>
              <p className="mt-1 truncate font-mono text-[10.5px] text-white/50">
                <span className="text-accent-300/90">{kitLabel[track.kit]}</span> · {track.subtitle}
                {position && <span className="max-sm:hidden"> · {position}</span>}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
              <button type="button" onClick={prev} disabled={!hasPrev} aria-label="Previous" className={cn(iconBtn, "max-[380px]:hidden")}>
                <SkipBack className="size-4 fill-current" />
              </button>
              <button
                type="button"
                onClick={toggle}
                aria-label={paused ? "Play" : "Pause"}
                className="grid size-10 place-items-center rounded-full bg-accent-400 text-on-accent transition-transform hover:scale-105 active:scale-95"
              >
                {paused ? <Play className="ml-0.5 size-4 fill-current" /> : <Pause className="size-4 fill-current" />}
              </button>
              <button type="button" onClick={next} disabled={!hasNext} aria-label="Next" className={iconBtn}>
                <SkipForward className="size-4 fill-current" />
              </button>
            </div>

            <div className="hidden min-w-0 flex-1 items-center gap-2.5 sm:flex">
              <span className="w-9 shrink-0 text-right font-mono text-[11px] text-white/55 tabular-nums">{clock(time)}</span>
              <input
                type="range"
                min={0}
                max={duration || 1}
                step={0.1}
                value={Math.min(time, duration || 1)}
                onChange={(e) => seek(Number(e.target.value))}
                disabled={!duration}
                aria-label="Seek"
                aria-valuetext={`${clock(time)} of ${clock(duration)}`}
                className="cfa-range min-w-0 flex-1"
                style={{ ["--p" as string]: `${pct}%` }}
              />
              <span className="w-9 shrink-0 font-mono text-[11px] text-white/55 tabular-nums">{clock(duration)}</span>
            </div>

            <div className="hidden shrink-0 items-center gap-1.5 lg:flex">
              <button type="button" onClick={() => setVolume(volume === 0 ? 1 : 0)} aria-label={volume === 0 ? "Unmute" : "Mute"} className={iconBtn}>
                <VolumeIcon className="size-4" />
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                aria-label="Volume"
                className="cfa-range w-20"
                style={{ ["--p" as string]: `${volume * 100}%` }}
              />
            </div>

            <button type="button" onClick={close} aria-label="Close player" className={iconBtn}>
              <X className="size-4" />
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

/** Lock screen / headphone ke buttons aur notification mein title */
function useMediaSession(track: Track | null) {
  useEffect(() => {
    const ms = typeof navigator !== "undefined" ? navigator.mediaSession : undefined;
    if (!ms) return;
    if (!track) {
      ms.metadata = null;
      return;
    }
    // Seedha `track.image` 404 deta hai (R2 pe sirf 320 / 640 / 1280 size hain)
    const cover = track.image && (mediaSrc(track.image, 640) ?? track.image);
    ms.metadata = new MediaMetadata({ title: track.title, artist: track.subtitle, album: "L4Packs", artwork: cover ? [{ src: cover }] : [] });
    const actions: [MediaSessionAction, () => void][] = [
      ["play", toggle],
      ["pause", toggle],
      ["previoustrack", prev],
      ["nexttrack", next],
    ];
    for (const [a, fn] of actions) {
      try {
        ms.setActionHandler(a, fn);
      } catch {}
    }
    return () => {
      for (const [a] of actions) {
        try {
          ms.setActionHandler(a, null);
        } catch {}
      }
    };
  }, [track]);
}
