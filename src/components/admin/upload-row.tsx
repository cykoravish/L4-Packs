"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Film, Pause, Play } from "lucide-react";
import type { PackStatus } from "@/lib/pack-rules";
import { statusName, uploadTypes, type UploadRow } from "@/lib/review-rules";
import { cn } from "@/lib/utils";

// Approval queue aur My uploads ki rows ke shared hisse

// Poore page pe ek hi awaaz: doosri chalao toh pehli ruk jaaye
let current: { el: HTMLAudioElement; stop: () => void } | null = null;

export function AudioButton({ src, name }: { src: string; name: string }) {
  const [state, setState] = useState<"idle" | "on" | "failed">("idle");
  const [el, setEl] = useState<HTMLAudioElement | null>(null);
  // Page chhoda: awaaz band
  useEffect(() => () => el?.pause(), [el]);

  const toggle = () => {
    if (state === "on") return current?.stop();
    current?.stop();
    const audio = new Audio(src);
    const stop = () => {
      audio.pause();
      if (current?.el === audio) current = null;
      setState((s) => (s === "on" ? "idle" : s));
    };
    current = { el: audio, stop };
    audio.onended = stop;
    setEl(audio);
    setState("on");
    audio.play().catch((e: Error) => {
      if (e.name === "AbortError") return; // turant rok diya
      stop();
      setState("failed");
    });
  };
  const on = state === "on";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`${on ? "Stop" : "Play"} ${name}`}
      title={state === "failed" ? "Your browser can't play this file" : undefined}
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-full transition-colors",
        on ? "bg-accent-400 text-on-accent" : state === "failed" ? "bg-rose-400/15 text-rose-200" : "bg-white/[0.07] text-white/80 hover:bg-white/[0.14]",
      )}
    >
      {on ? <Pause className="size-4 fill-current" /> : <Play className="ml-0.5 size-4 fill-current" />}
    </button>
  );
}

/** Baayin taraf: audio ka play button, warna chhoti image */
export function UploadLead({ row }: { row: UploadRow }) {
  if (row.audio)
    return (
      <span className="grid w-14 shrink-0 place-items-center sm:w-24">
        <AudioButton src={row.audio} name={row.title} />
      </span>
    );
  return (
    <span className="relative grid aspect-square w-14 shrink-0 place-items-center overflow-hidden rounded-lg bg-white/[0.06] text-white/25 sm:aspect-video sm:w-24">
      {row.image ? <Image src={row.image} alt="" fill sizes="96px" className="object-cover" /> : <Film className="size-5" />}
    </span>
  );
}

const tone: Record<PackStatus, string> = {
  published: "bg-accent-400/12 text-accent-300",
  pending: "bg-amber-300/12 text-amber-200",
  rejected: "bg-rose-400/12 text-rose-200",
  hidden: "bg-white/[0.08] text-white/70",
  draft: "bg-white/[0.08] text-white/70",
};
export function StatusTag({ status }: { status: PackStatus }) {
  return <span className={cn("inline-block shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-medium", tone[status])}>{statusName[status]}</span>;
}

/** "Jujutsu Kaisen, Normal scenepack, 4K…" */
export const rowFacts = (r: UploadRow) => [r.type === "pack" ? null : uploadTypes[r.type], r.place, r.facts].filter(Boolean).join(", ");
