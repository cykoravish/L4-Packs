"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowUpRight, Download, Film, Play } from "lucide-react";
import type { UploadType } from "@/lib/review-rules";
import { cn, formatSize } from "@/lib/utils";

type Clip = { number: number; name: string; size: number; seconds: number | null; thumb: string | null };
type Props = {
  type: UploadType;
  title: string;
  image: string | null;
  /** Ek file ka signed link */
  file: string | null;
  /** File ka asli extension ("mp4"): overlay picture bhi ho sakta hai aur video bhi */
  format: string;
  clipsUrl: string | null;
  clips: Clip[];
  /** YouTube video id */
  video: string | null;
  /** Mega / Drive */
  link: string | null;
};

const button = "inline-flex h-10 items-center gap-2 rounded-xl border border-white/12 px-3.5 text-[13px] text-white/85 transition-colors hover:border-white/30 hover:text-white";
const frame = "relative aspect-video w-full overflow-hidden rounded-2xl bg-black";

/** Upload ki asli file: approve karne se pehle dekho / suno */
export function UploadMedia({ type, title, image, file, format, clipsUrl, clips, video, link }: Props) {
  const [clip, setClip] = useState<number | null>(null);

  if (video)
    return (
      <div className={frame}>
        <iframe src={`https://www.youtube-nocookie.com/embed/${video}`} title={title} allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" className="absolute inset-0 size-full" />
      </div>
    );

  if (clipsUrl) {
    const open = clips.find((c) => c.number === clip);
    const src = open && `${clipsUrl}&n=${open.number}`;
    return (
      <div>
        {src ? (
          <Video key={src} src={src} poster={open.thumb} title={open.name} autoPlay />
        ) : (
          <div className={frame}>
            {image && <Image src={image} alt="" fill sizes="(min-width: 1280px) 900px, 100vw" className="object-cover opacity-50" />}
            <p className="absolute inset-0 grid place-items-center text-[14px] font-medium">Pick a clip below to play it</p>
          </div>
        )}
        <ul className="mt-3 grid max-h-[420px] grid-cols-[repeat(auto-fill,minmax(112px,1fr))] gap-2 overflow-y-auto overscroll-contain rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3">
          {clips.map((c) => (
            <li key={c.number}>
              <button type="button" aria-pressed={c.number === clip} title={c.name} onClick={() => setClip(c.number)} className={cn("group block w-full rounded-lg text-left outline-offset-2", c.number === clip && "outline-2 outline-accent-400")}>
                <span className="relative grid aspect-video place-items-center overflow-hidden rounded-lg bg-white/[0.06] text-white/25">
                  {c.thumb ? <Image src={c.thumb} alt="" fill sizes="160px" className="object-cover" /> : <Film className="size-4" />}
                  <span className="absolute inset-0 grid place-items-center bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100">
                    <Play className="size-4 fill-current" />
                  </span>
                </span>
                <span className="mt-1 flex justify-between gap-1 px-0.5 text-[11px] text-white/55 tabular-nums">
                  <span className="text-accent-300">{String(c.number).padStart(2, "0")}</span>
                  {c.seconds ? `${c.seconds.toFixed(1)} s` : formatSize(c.size)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (!file)
    return (
      <div>
        <div className={frame}>{image && <Image src={image} alt="" fill sizes="(min-width: 1280px) 900px, 100vw" className="object-cover" />}</div>
        {link && (
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <a href={link} target="_blank" rel="noopener noreferrer" className={button}>
              Open the link <ArrowUpRight className="size-4" />
            </a>
            <p className="min-w-0 flex-1 basis-48 truncate text-[12.5px] text-white/50">{link}</p>
          </div>
        )}
      </div>
    );

  if (type === "picture" || (type === "overlay" && !/^(mp4|mov|webm)$/.test(format)))
    return (
      <div>
        {/* Poori quality wali asli file */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={file} alt={title} className={cn("max-h-[75svh] w-full rounded-2xl object-contain", type === "overlay" ? "checker" : "bg-black")} />
        <a href={`${file}&dl=1`} className={cn(button, "mt-3")}>
          <Download className="size-4" /> Download
        </a>
      </div>
    );

  if (type !== "pack" && type !== "overlay")
    return (
      <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 sm:p-5">
        <audio controls preload="metadata" src={file} aria-label={title} className="w-full" />
        <a href={`${file}&dl=1`} className={cn(button, "mt-4")}>
          <Download className="size-4" /> Download
        </a>
      </div>
    );
  return <Video src={file} poster={image} title={title} />;
}

/** Kuch files (MKV, HEVC) browser nahi chala paata: tab utaar ke dekho */
function Video({ src, poster, title, autoPlay }: { src: string; poster: string | null; title: string; autoPlay?: boolean }) {
  const [failed, setFailed] = useState(false);
  // Chrome AC3 / DTS awaaz (aksar MKV mein) nahi chalata aur chup rehta hai: 2 s chalne ke baad bhi awaaz ka ek byte nahi padha
  const [silent, setSilent] = useState(false);
  return (
    <div>
      <div className={frame}>
        {failed ? (
          <div className="absolute inset-0 grid place-content-center justify-items-center gap-3 p-4 text-center">
            <p className="max-w-xs text-[13.5px] leading-relaxed text-white/75">Your browser can&apos;t play this video. Download it to check.</p>
          </div>
        ) : (
          <video
            controls
            playsInline
            preload="metadata"
            autoPlay={autoPlay}
            src={src}
            aria-label={title}
            onError={() => setFailed(true)}
            onTimeUpdate={({ currentTarget: v }) => {
              const played = v.played.length ? v.played.end(v.played.length - 1) - v.played.start(v.played.length - 1) : 0;
              if (played > 2) setSilent((v as HTMLVideoElement & { webkitAudioDecodedByteCount?: number }).webkitAudioDecodedByteCount === 0);
            }}
            className="absolute inset-0 size-full"
          />
        )}
        {!failed && !autoPlay && <PosterCover poster={poster} />}
      </div>
      {silent && !failed && (
        <p role="status" className="mt-3 text-[13px] leading-relaxed text-white/60">
          No sound in this preview. Browsers can&apos;t play every audio format, which is common with MKV files. Download the file to check its sound.
        </p>
      )}
      <a href={`${src}&dl=1`} className={cn(button, "mt-3")}>
        <Download className="size-4" /> Download
      </a>
    </div>
  );
}

/** Thumbnail alag se dikhta hai (nayi upload ka), video khud apna pehla frame dikhata hai */
function PosterCover({ poster }: { poster: string | null }) {
  if (!poster) return null;
  return (
    <span className="pointer-events-none absolute top-3 right-3 w-28 overflow-hidden rounded-lg border border-white/20 bg-black shadow-lg max-sm:w-20">
      <span className="relative block aspect-video">
        <Image src={poster} alt="Thumbnail" fill sizes="112px" className="object-cover" />
      </span>
      <span className="block py-0.5 text-center text-[10.5px] text-white/75">Thumbnail</span>
    </span>
  );
}
