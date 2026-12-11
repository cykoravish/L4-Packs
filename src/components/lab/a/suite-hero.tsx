"use client";

import Image from "next/image";
import { useState } from "react";
import { ArrowRight, Eye, Lock, Search, Volume2 } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { getCategory, type FeaturedSlide, type Pack } from "@/lib/mock-data";
import { cn, formatCount } from "@/lib/utils";
import { Timecode } from "./timecode";

const SLIDE_MS = 7000;
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Concept A ka hero: editing app ki tarah teen panel.
 * - Program monitor: featured title ka backdrop, safe-area guides, chalta timecode.
 * - Featured bin: 4 featured titles ki list, active wale pe progress line (7 s, hover pe ruk jaati hai).
 * - Timeline: naye packs clips ki tarah ek track pe; playhead active title ke clip pe khiskta hai.
 */
export function SuiteHero({ slides, clips, wave }: { slides: FeaturedSlide[]; clips: Pack[]; wave: number[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const active = slides[index];
  const category = getCategory(active.source.category);

  // Timeline layout: har clip ki width uske clips count se (kam se kam 96px)
  const laid: { pack: Pack; left: number; width: number }[] = [];
  for (const p of clips) {
    const prev = laid.at(-1);
    laid.push({ pack: p, left: prev ? prev.left + prev.width + 3 : 0, width: Math.max(96, Math.round((p.clips ?? 40) * 2.1)) });
  }
  const last = laid.at(-1);
  const total = last ? last.left + last.width + 3 : 0;
  const target = laid.find((c) => c.pack.sourceSlug === active.source.slug);
  const playhead = target ? target.left + target.width / 2 : 0;

  return (
    <section
      className={cn("shell pt-5", paused && "suite-paused")}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
    >
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* Program monitor */}
        <div className="suite-panel overflow-hidden">
          <div className="suite-panel-head">
            <span className="text-accent-300">Program</span>
            <span className="truncate text-white/60 normal-case tracking-normal">{active.source.title}</span>
            <span className="ml-auto hidden sm:inline">4K · 23.976 fps</span>
          </div>
          <div className="relative aspect-[16/9] overflow-hidden bg-black sm:aspect-[2.1/1]">
            {slides.map((s, i) => (
              <Image
                key={s.source.slug}
                src={s.backdrop}
                alt=""
                fill
                priority={i === 0}
                sizes="(min-width: 1024px) 70vw, 100vw"
                className="suite-frame object-cover"
                data-active={i === index ? "" : undefined}
              />
            ))}
            <div className="absolute inset-0 bg-[linear-gradient(90deg,rgb(0_0_0/0.85)_0%,rgb(0_0_0/0.35)_55%,transparent_80%)]" />
            <div className="absolute inset-0 bg-[linear-gradient(0deg,rgb(0_0_0/0.7),transparent_45%)]" />
            {/* Safe-area guide (editors ko pehchaan mein aata hai) */}
            <div className="pointer-events-none absolute inset-[6%] border border-dashed border-white/[0.12]" />
            <div className="pointer-events-none absolute top-1/2 left-1/2 size-5 -translate-1/2">
              <span className="absolute top-1/2 left-0 h-px w-full bg-white/25" />
              <span className="absolute top-0 left-1/2 h-full w-px bg-white/25" />
            </div>

            <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8 lg:p-10">
              <p key={`e-${index}`} className="animate-fade-up font-mono text-[10.5px] tracking-[0.2em] text-accent-300 uppercase">
                {category.label} · {active.source.packs} packs
              </p>
              <h1
                key={`t-${index}`}
                className="mt-2 max-w-[14ch] animate-fade-up font-display text-[2rem] leading-[0.95] font-extrabold tracking-[-0.03em] text-white sm:text-5xl lg:text-[3.6rem]"
              >
                {active.source.title}
              </h1>
              <p key={`d-${index}`} className="mt-3 hidden max-w-md animate-fade-up text-sm text-white/70 sm:block">
                {active.tagline}
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link
                  href={`/source/${active.source.slug}`}
                  className="inline-flex h-10 items-center gap-2 rounded-md bg-accent-400 px-4 text-[13px] font-semibold text-on-accent transition-colors hover:bg-accent-300"
                >
                  Open the pack bin <ArrowRight className="size-4" />
                </Link>
                <Link
                  href="/search"
                  className="inline-flex h-10 items-center gap-2 rounded-md border border-white/15 bg-black/30 px-4 text-[13px] text-white/85 backdrop-blur-sm transition-colors hover:border-white/30"
                >
                  <Search className="size-4" /> Find a character
                </Link>
              </div>
            </div>
            <div className="absolute top-3 right-3 flex items-center gap-2 rounded bg-black/55 px-2 py-1 font-mono text-[11px] text-white/85 sm:top-[calc(6%+8px)] sm:right-[calc(6%+8px)]">
              <span className="suite-dot size-1.5 rounded-full bg-red-500" />
              <Timecode from="zero" />
            </div>
          </div>
        </div>

        {/* Featured bin */}
        <div className="suite-panel flex flex-col overflow-hidden">
          <div className="suite-panel-head">
            <span className="text-accent-300">Bin</span>
            <span>Featured</span>
            <span className="ml-auto">{slides.length} items</span>
          </div>
          <ul className="no-scrollbar flex gap-1 overflow-x-auto p-1.5 lg:flex-1 lg:flex-col lg:overflow-visible">
            {slides.map((s, i) => {
              const on = i === index;
              return (
                <li key={s.source.slug} className="shrink-0 lg:shrink">
                  <button
                    type="button"
                    onClick={() => setIndex(i)}
                    className={cn(
                      "relative flex w-56 items-center gap-3 overflow-hidden rounded-md p-2 text-left transition-colors lg:w-full",
                      on ? "bg-white/[0.06]" : "hover:bg-white/[0.03]",
                    )}
                  >
                    <span className="img-skeleton relative h-[60px] w-10 shrink-0 overflow-hidden rounded-sm bg-ink-800">
                      <Image src={s.source.poster} alt="" fill sizes="96px" className="object-cover" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-mono text-[10px] text-white/35">A{pad(i + 1)} · {getCategory(s.source.category).label}</span>
                      <span className={cn("block truncate text-[13.5px] font-medium", on ? "text-white" : "text-white/70")}>
                        {s.source.title}
                      </span>
                      <span className="block font-mono text-[10.5px] text-white/40">
                        {s.source.packs} packs · {formatCount(s.source.downloads)} dl
                      </span>
                    </span>
                    {on && <span className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-accent-400" />}
                    {on && (
                      <span key={index} className="absolute inset-x-2 bottom-0 h-px overflow-hidden bg-white/10">
                        <span
                          className="suite-progress block h-full bg-accent-400"
                          style={{ ["--slide-ms" as string]: `${SLIDE_MS}ms` }}
                          onAnimationEnd={() => setIndex((index + 1) % slides.length)}
                        />
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="hidden border-t border-white/[0.06] p-3 lg:block">
            <p className="font-mono text-[10px] tracking-[0.14em] text-white/35 uppercase">Tip</p>
            <p className="mt-1 text-[12.5px] leading-snug text-white/55">
              Press <kbd className="rounded border border-white/15 px-1 font-mono text-[10.5px]">/</kbd> anywhere to search a character.
            </p>
          </div>
        </div>
      </div>

      {/* Timeline: naye packs */}
      <div className="suite-panel mt-3 overflow-hidden">
        <div className="suite-panel-head">
          <span className="text-accent-300">Timeline</span>
          <span>New packs</span>
          <span className="ml-auto hidden sm:inline">Click a clip to open it</span>
        </div>
        <div className="flex">
          {/* Track headers */}
          <div className="w-14 shrink-0 border-r border-white/[0.06] font-mono text-[10px] text-white/45 sm:w-24">
            <div className="h-6 border-b border-white/[0.06]" />
            <div className="flex h-[58px] items-center gap-1.5 border-b border-white/[0.06] px-2">
              <span className="text-accent-300">V1</span>
              <Eye className="hidden size-3 sm:block" />
              <Lock className="hidden size-3 sm:block" />
            </div>
            <div className="flex h-9 items-center gap-1.5 px-2">
              <span className="text-teal-300">A1</span>
              <Volume2 className="hidden size-3 sm:block" />
            </div>
          </div>

          <div className="no-scrollbar relative flex-1 overflow-x-auto">
            <div className="relative" style={{ width: total }}>
              {/* Ruler */}
              <div className="suite-ruler relative h-6 border-b border-white/[0.06]">
                {Array.from({ length: Math.ceil(total / 160) }, (_, i) => (
                  <span key={i} className="absolute top-0.5 font-mono text-[9px] text-white/35" style={{ left: i * 160 + 4 }}>
                    00:{pad(Math.floor((i * 20) / 60))}:{pad((i * 20) % 60)}:00
                  </span>
                ))}
              </div>
              {/* V1: clips */}
              <div className="relative h-[58px] border-b border-white/[0.06]">
                {laid.map(({ pack, left, width }) => {
                  const on = pack.sourceSlug === active.source.slug;
                  return (
                    <Link
                      key={pack.id}
                      href={`/pack/${pack.id}`}
                      title={`${pack.character} — ${pack.sizeGb} GB`}
                      className={cn(
                        "group absolute top-1.5 bottom-1.5 overflow-hidden rounded-[4px] ring-1 transition-[box-shadow,opacity]",
                        on ? "opacity-100 ring-accent-400" : "opacity-60 ring-white/10 hover:opacity-100",
                      )}
                      style={{ left, width }}
                    >
                      <Image src={pack.thumb} alt="" fill sizes="160px" className="object-cover" />
                      <span className="absolute inset-0 bg-gradient-to-r from-black/75 to-black/10" />
                      <span className="absolute top-1 left-1.5 right-1 truncate text-[10.5px] font-medium text-white">{pack.character}</span>
                      <span className="absolute bottom-1 left-1.5 font-mono text-[9px] text-white/60">
                        {pack.quality} · {pack.duration}
                      </span>
                    </Link>
                  );
                })}
              </div>
              {/* A1: waveform */}
              <div className="flex h-9 items-center gap-[2px] px-0.5">
                {Array.from({ length: Math.floor(total / 5) }, (_, i) => (
                  <span
                    key={i}
                    className="w-[3px] shrink-0 rounded-full bg-teal-300/35"
                    style={{ height: `${wave[i % wave.length] * 26}px` }}
                  />
                ))}
              </div>
              {/* Playhead */}
              <div className="suite-playhead pointer-events-none absolute top-0 bottom-0 z-10 w-px bg-accent-400" style={{ left: playhead }}>
                <span className="absolute -top-px left-1/2 h-2.5 w-3 -translate-x-1/2 rounded-b-sm bg-accent-400" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
