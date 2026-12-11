"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Check, Download, Music, Pause, Play } from "lucide-react";
import { formatSeconds, waveform, type AudioItem } from "@/lib/mock-resources";
import { cn, formatCount } from "@/lib/utils";
import { setPlaying, usePlaying } from "./audio-store";

/** Chhota mono tag (genre, mood …) */
function PackTag({ children, accent }: { children: React.ReactNode; accent?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-1.5 py-px font-mono text-[10px] font-medium tracking-wider uppercase",
        accent ? "border-accent-400/35 text-accent-200" : "border-white/10 bg-white/[0.03] text-white/65",
      )}
    >
      {children}
    </span>
  );
}

type AudioRowProps = {
  item: AudioItem;
  /** Item ki image na ho toh yeh icon dikhta hai */
  icon?: React.ReactNode;
  /** Homepage teasers ke liye chhoti row */
  compact?: boolean;
};

/**
 * List mein ek audio file (music, SFX, voice lines): thumbnail, title, tags aur stats, "play" pe
 * bharne wala waveform, aur Play / Download. Demo: abhi asli audio nahi hai, toh Play sirf clip ki
 * length tak waveform chalata hai aur Download bas confirm karta hai.
 */
export function AudioRow({ item, icon, compact = false }: AudioRowProps) {
  const playingId = usePlaying();
  const isPlaying = playingId === item.id;
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!saved) return;
    const t = window.setTimeout(() => setSaved(false), 1800);
    return () => window.clearTimeout(t);
  }, [saved]);

  return (
    <article
      className={cn(
        "group/audio relative flex items-center gap-3 rounded-2xl border bg-white/[0.02] transition-[border-color,background-color] duration-300 sm:gap-4",
        compact ? "p-2" : "p-2.5 sm:p-3",
        isPlaying ? "border-accent-400/30 bg-accent-400/[0.04]" : "border-white/[0.07] hover:border-white/15 hover:bg-white/[0.035]",
      )}
    >
      {/* Thumbnail hi play button bhi hai */}
      <button
        type="button"
        onClick={() => setPlaying(isPlaying ? null : item.id)}
        aria-label={`${isPlaying ? "Stop" : "Play"} ${item.title}`}
        className={cn(
          "relative grid shrink-0 place-items-center overflow-hidden rounded-xl bg-white/[0.05] text-white/60 ring-1 ring-white/[0.08]",
          compact ? "size-11" : "size-12 sm:size-14",
        )}
      >
        {item.image ? (
          <Image src={item.image} alt="" fill sizes="56px" quality={60} className="object-cover object-top" />
        ) : (
          (icon ?? <Music className="size-5" />)
        )}
        <span
          className={cn(
            "absolute inset-0 grid place-items-center bg-black/55 text-white transition-opacity duration-300",
            // phone pe Play button chhupa hai, isliye wahan thumbnail pe play icon hamesha dikhe
            isPlaying ? "opacity-100" : "opacity-0 group-hover/audio:opacity-100 max-md:bg-black/35 max-md:opacity-100",
          )}
        >
          {isPlaying ? <Equalizer /> : <Play className="ml-0.5 size-4 fill-current" />}
        </span>
      </button>

      <div className="min-w-0 flex-1">
        <h3 className={cn("truncate font-semibold text-white", compact ? "text-[13.5px]" : "text-[14px] sm:text-[14.5px]")}>
          {item.title}
        </h3>
        <div className="mt-1 flex min-w-0 items-center gap-1.5 overflow-hidden whitespace-nowrap">
          {item.tags.map((t) => (
            <PackTag key={t}>{t}</PackTag>
          ))}
          <span className="truncate font-mono text-[10.5px] text-white/45">
            {item.subtitle}
            <span className="max-sm:hidden">
              {" "}
              · by {item.credit} · {item.size} · {item.ago} · ↓ {formatCount(item.downloads)}
            </span>
          </span>
        </div>
      </div>

      {!compact && <Waveform item={item} playing={isPlaying} onDone={() => setPlaying(null)} />}

      <span className="hidden shrink-0 rounded-md border border-white/10 px-1.5 py-0.5 font-mono text-[10.5px] text-white/60 sm:inline">
        {formatSeconds(item.seconds)}
      </span>

      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={() => setPlaying(isPlaying ? null : item.id)}
          className={cn(
            "hidden h-9 items-center gap-1.5 rounded-full border px-3.5 text-[12.5px] font-medium transition-colors md:inline-flex",
            isPlaying
              ? "border-accent-400/40 text-accent-200"
              : "border-white/10 text-white/80 hover:border-white/25 hover:text-white",
          )}
        >
          {isPlaying ? <Pause className="size-3.5 fill-current" /> : <Play className="size-3.5" />}
          {isPlaying ? "Stop" : "Play"}
        </button>
        <button
          type="button"
          onClick={() => setSaved(true)}
          aria-label={`Download ${item.title}`}
          title={saved ? "Demo: downloads go live once files are uploaded" : undefined}
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-3 text-[12.5px] font-semibold text-ink-950 transition-[background-color,scale] duration-300 hover:bg-accent-300 active:scale-95 sm:px-4"
        >
          {saved ? <Check className="size-3.5" /> : <Download className="size-3.5" />}
          <span className="max-sm:hidden">{saved ? "Saved" : "Download"}</span>
        </button>
      </div>
    </article>
  );
}

/** Play ke time clip ki length tak bars accent rang se bharti hain */
function Waveform({ item, playing, onDone }: { item: AudioItem; playing: boolean; onDone: () => void }) {
  const bars = waveform(item.id, 44);
  const shape = (
    <span className="flex h-full items-center gap-[2px]">
      {bars.map((h, i) => (
        <span key={i} className="w-[3px] shrink-0 rounded-full bg-current" style={{ height: `${Math.round(h * 100)}%` }} />
      ))}
    </span>
  );

  return (
    <div aria-hidden className="relative hidden h-8 w-[220px] shrink-0 text-white/15 lg:block xl:w-[260px]">
      {shape}
      <div
        key={playing ? "on" : "off"}
        onAnimationEnd={onDone}
        className={cn("absolute inset-y-0 left-0 overflow-hidden text-accent-300", playing ? "wave-progress" : "w-0")}
        style={{ "--wave-duration": `${item.seconds}s` } as React.CSSProperties}
      >
        <span className="block h-full w-[220px] xl:w-[260px]">{shape}</span>
      </div>
    </div>
  );
}

/** Teen uchhalti bars: "now playing" */
function Equalizer() {
  return (
    <span className="flex h-4 items-end gap-[3px]">
      {[0, 1, 2].map((i) => (
        <span key={i} className="eq-bar w-[3px] rounded-full bg-accent-300" style={{ animationDelay: `${i * 0.18}s` }} />
      ))}
    </span>
  );
}
