"use client";

import Image from "next/image";
import { Check, Download, LoaderCircle, Pause, Play } from "lucide-react";
import { play, seek, useAudio, useProgress, type Track } from "@/components/audio/audio-store";
import { IntentLink as Link } from "@/components/ui/intent-link";
import type { KitAudio } from "@/lib/kit-pages";
import { cn, countOf, dots } from "@/lib/utils";
import { Equalizer, formatSeconds, toTrack, waveBars } from "./audio-bits";
import { CreditLink } from "./creator-bits";
import { useKitDownload } from "./downloads-client";
import { FolderArt } from "./kit-art";
import { Row } from "./row";

export type AudioPick = { item: KitAudio; kit: Track["kit"] };

/**
 * Music, SFX aur voice lines ke cards, har jagah yahi: Creator Kit, search, creator profile. Saare dikhte cards ek
 * queue hain (neeche ke player ka agla / pichhla).
 * `onArtist`: artist ke naam pe tap = usi ke gaane.
 */
export function AudioCards({ picks, className = "sm:grid-cols-2 xl:grid-cols-4", onArtist, noTag }: { picks: AudioPick[]; className?: string; onArtist?: (name: string) => void; /** SFX folder ke andar har card pe folder ka naam nahi */ noTag?: boolean }) {
  const queue = picks.map((p) => toTrack(p.item, p.kit)).filter((t): t is Track => t !== null);
  return (
    <ul className={cn("grid grid-cols-1 gap-3", className)}>
      {picks.map((p) => (
        <li key={p.item.id} className="@container min-w-0">
          <AudioCard {...p} queue={queue} onArtist={onArtist} noTag={noTag} />
        </li>
      ))}
    </ul>
  );
}

const chip = "shrink-0 rounded-md px-1.5 py-0.5 text-[11px] leading-[1.4]";

/** Cover (tap = play), naam, artist / character, waveform (tap = wahan se), length + size, Download. Chaude card mein zyada info */
function AudioCard({ item, kit, queue, onArtist, noTag }: AudioPick & { queue: Track[]; onArtist?: (name: string) => void; noTag?: boolean }) {
  const current = useAudio((s) => s.track?.id === item.id);
  const playing = useAudio((s) => s.track?.id === item.id && !s.paused);
  const duration = useAudio((s) => (s.track?.id === item.id ? s.duration : 0));
  const progress = useProgress(item.id);
  const dl = useKitDownload(item.id);
  const track = toTrack(item, kit);
  const toggle = () => track && play(track, queue, kit === "music");
  const bars = waveBars(item, 48);
  const source = kit === "voice-line" ? item.source : undefined;

  return (
    <article data-tilt className="group h-full">
      <div
      className={cn(
        "soft-frame relative flex h-full gap-3.5 rounded-2xl border p-2.5 @lg:gap-4 @lg:p-3",
        current ? "border-accent-400/40 bg-[#12150b]" : "border-white/[0.08] bg-[#0e0f10] group-hover:bg-[#121314]",
      )}
    >
      <span aria-hidden className="poster-edge" />
      <button
        type="button"
        onClick={toggle}
        disabled={!track}
        aria-label={`${playing ? "Pause" : "Play"} ${item.title}`}
        title={track ? undefined : "No preview for this one, download it to listen"}
        className="relative size-24 shrink-0 overflow-hidden rounded-xl bg-ink-800 @lg:size-[116px]"
      >
        {item.image ? (
          <Image src={item.image} alt="" fill sizes="160px" className="poster-img object-cover object-top" />
        ) : (
          <FolderArt name={item.title} index={item.tone} className="poster-img" />
        )}
        <span className="absolute inset-0 bg-black/20" />
        {track && (
          <span className={cn("absolute right-1.5 bottom-1.5 grid size-9 place-items-center rounded-full transition-transform group-hover:scale-105", current ? "bg-accent-400 text-on-accent" : "bg-black/75 text-white")}>
            {playing ? <Equalizer /> : current ? <Pause className="size-4 fill-current" /> : <Play className="ml-0.5 size-4 fill-current" />}
          </span>
        )}
      </button>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start gap-2">
          <h3 className={cn("min-w-0 flex-1 truncate text-[14px] leading-tight font-semibold @lg:text-[15px]", current ? "text-accent-200" : "text-white")} title={item.title}>
            {item.title}
          </h3>
          {/* Music ka version; genre / folder chaude card mein hi */}
          {item.version && <span className={cn(chip, "bg-accent-400/14 text-accent-300")}>{item.version}</span>}
          {kit !== "voice-line" && !noTag && item.tags[0] && <span className={cn(chip, "bg-white/[0.06] text-white/65 @max-[26rem]:hidden")}>{item.tags[0]}</span>}
        </div>
        <p className="mt-1 truncate text-[12.5px] text-white/60">
          {onArtist && item.subtitle ? (
            <button type="button" onClick={() => onArtist(item.subtitle)} className="tap underline-offset-2 hover:text-accent-200 hover:underline">
              {item.subtitle}
            </button>
          ) : (
            kit !== "sfx" && item.subtitle
          )}
          {source && item.character && (
            <>
              {" · "}
              {source.listed ? (
                <Link href={`/source/${source.slug}`} prefetch={false} className="tap underline-offset-2 hover:text-accent-200 hover:underline">
                  {source.title}
                </Link>
              ) : (
                source.title
              )}
            </>
          )}
          <span className={cn("text-white/45", kit !== "sfx" && "@max-[26rem]:hidden")}>
            {kit !== "sfx" && " · "}by <CreditLink name={item.credit} slug={item.creatorSlug} badge={false} />
          </span>
        </p>
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          disabled={!track}
          onClick={(e) => {
            if (!current || !duration) return toggle();
            const r = e.currentTarget.getBoundingClientRect();
            seek(((e.clientX - r.left) / r.width) * duration);
          }}
          className="mt-1.5 flex h-7 w-full items-center gap-[2px] @lg:mt-2 @lg:h-9"
        >
          {bars.map((h, i) => (
            <span
              key={i}
              className={cn("min-w-0 flex-1 rounded-full transition-colors", current && i / bars.length < progress ? "bg-accent-400" : "bg-white/20")}
              style={{ height: `${Math.round(h * 100)}%` }}
            />
          ))}
        </button>
        <div className="mt-auto flex items-center justify-between gap-2 text-[12px] text-white/55">
          <span className="truncate tabular-nums">
            {dots(item.seconds > 0 && formatSeconds(item.seconds), item.size)}
            {item.downloads > 0 && <span className="@max-[26rem]:hidden"> · {countOf(item.downloads, "download")}</span>}
          </span>
          <button
            type="button"
            onClick={dl.run}
            disabled={dl.busy}
            title={dl.error ?? "Download"}
            aria-label={`Download ${item.title}`}
            className={cn(
              "-mr-1 -mb-1 flex h-9 min-w-9 shrink-0 items-center justify-center gap-1.5 rounded-full transition-colors hover:bg-accent-400 hover:text-on-accent @lg:mr-0 @lg:mb-0 @lg:bg-white/[0.08] @lg:px-3.5 @lg:text-[12.5px] @lg:font-medium pointer-coarse:h-11 pointer-coarse:min-w-11",
              dl.error ? "text-rose-300" : "text-white/85",
            )}
          >
            {dl.busy ? <LoaderCircle className="size-4 animate-spin" /> : dl.done ? <Check className="size-4" /> : <Download className="size-4" />}
            <span className="hidden @lg:inline">{dl.error ? "Try again" : dl.done ? "Started" : "Download"}</span>
          </button>
        </div>
      </div>
      </div>
    </article>
  );
}

/** Homepage ki music row (client, 29 Dec): chaukor cover, side mein chalne wali line, phone pe swipe */
export function MusicRow({ tracks }: { tracks: KitAudio[] }) {
  const queue = tracks.map((t) => toTrack(t, "music")).filter((t): t is Track => t !== null);
  return (
    <Row id="music" title="Music" text="Press play here, it keeps playing while you browse." href="/music" linkLabel="All music">
      {tracks.map((t, i) => (
        <li key={t.id} className="w-[clamp(156px,14.5vw,224px)] shrink-0 snap-start">
          <MusicTile item={t} queue={queue} tone={i} />
        </li>
      ))}
    </Row>
  );
}

function MusicTile({ item, queue, tone }: { item: KitAudio; queue: Track[]; /** Bina cover: har card ka rang alag */ tone: number }) {
  const current = useAudio((s) => s.track?.id === item.id);
  const playing = useAudio((s) => s.track?.id === item.id && !s.paused);
  const progress = useProgress(item.id);
  const dl = useKitDownload(item.id);
  const track = toTrack(item, "music");
  return (
    <article data-tilt className="group">
      <button
        type="button"
        onClick={() => track && play(track, queue, true)}
        disabled={!track}
        aria-label={`${playing ? "Pause" : "Play"} ${item.title}`}
        title={track ? undefined : "No preview for this one, download it to listen"}
        className="block w-full rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
      >
        <span className={cn("poster-frame relative block aspect-square overflow-hidden rounded-2xl bg-ink-800 ring-1", current ? "ring-accent-400/60" : "ring-white/[0.08]")}>
          {item.image ? (
            <Image src={item.image} alt="" fill sizes="(min-width: 1024px) 230px, 170px" className="poster-img object-cover" />
          ) : (
            <FolderArt name={item.title} index={tone} className="poster-img" />
          )}
          <span className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent to-50%" />
          {item.version && <span className="absolute top-2 left-2 rounded-md bg-black/70 px-1.5 py-0.5 text-[11px] text-accent-300">{item.version}</span>}
          {track && (
            <span className={cn("absolute right-2.5 bottom-2.5 grid size-11 place-items-center rounded-full transition-colors", current ? "bg-accent-400 text-on-accent" : "bg-black/75 text-white group-hover:bg-accent-400 group-hover:text-on-accent")}>
              {playing ? <Equalizer /> : current ? <Pause className="size-4.5 fill-current" /> : <Play className="ml-0.5 size-4.5 fill-current" />}
            </span>
          )}
          <span aria-hidden className="poster-glare" />
          <span aria-hidden className="poster-edge" />
          {current && <span aria-hidden className="absolute inset-x-0 bottom-0 h-1 origin-left bg-accent-400" style={{ transform: `scaleX(${progress})` }} />}
        </span>
      </button>
      <div className="mt-2.5 flex items-start gap-1">
        <div className="min-w-0 flex-1">
          <h3 className={cn("truncate text-[14px] font-semibold", current ? "text-accent-200" : "text-white/90")} title={item.title}>
            {item.title}
          </h3>
          <p className="mt-0.5 truncate text-[12px] text-white/55">{dots(item.subtitle, item.seconds > 0 && formatSeconds(item.seconds))}</p>
        </div>
        <button
          type="button"
          onClick={dl.run}
          disabled={dl.busy}
          title={dl.error ?? "Download"}
          aria-label={`Download ${item.title}`}
          className={cn("-mt-1 -mr-1.5 grid size-10 shrink-0 place-items-center rounded-full transition-colors hover:bg-accent-400 hover:text-on-accent pointer-coarse:size-11", dl.error ? "text-rose-300" : "text-white/75")}
        >
          {dl.busy ? <LoaderCircle className="size-4 animate-spin" /> : dl.done ? <Check className="size-4" /> : <Download className="size-4" />}
        </button>
      </div>
    </article>
  );
}
