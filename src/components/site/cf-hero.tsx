"use client";

import Image from "next/image";
import { useState } from "react";
import { ArrowUpRight, Download, Layers } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { posterFrameClass } from "@/components/ui/poster-frame";
import { cn, formatCount } from "@/lib/utils";
import { CharacterSearch } from "./character-search";
import type { CharacterEntry } from "./cf";

const SLIDE_MS = 6000;

type Stat = { value: string; label: string };

/**
 * Concept C ka hero (v2, client ne 7 Dec ko "aur polished / premium" bola):
 * left mein headline + search + stats, right mein "Spotlight" — top characters ka card stack jo
 * har 6 s pe aage badhta hai. Peeche active character ki dhundhli roshni, toh poora hero uske rang mein.
 * Aage wala card wahi purana poster-card motion use karta hai (tilt, glare, lime edge).
 */
export function CfHero({ spotlight, chips, stats }: { spotlight: CharacterEntry[]; chips: string[]; stats: Stat[] }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = spotlight.length;
  const current = spotlight[active];
  const next = () => setActive((a) => (a + 1) % n);

  return (
    // z-20 + sirf x pe clip: search ki suggestions list hero ke neeche nikal ke poster wall ke
    // upar dikhti hai (client, 12 Dec: list wall ke peeche chhup rahi thi). Background khud clip hota hai.
    <section className="cfh relative isolate z-20 overflow-x-clip">
      {/* Background: active character ki blur roshni (crossfade) + dot grid + neeche fade */}
      <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden">
        {spotlight.map((c, i) => (
          <div key={c.key} className="cfh-ambient absolute inset-0" data-active={i === active ? "" : undefined}>
            <Image src={c.image} alt="" fill sizes="320px" className="object-cover" />
          </div>
        ))}
        <div className="cfh-grid absolute inset-0" />
        <div className="absolute inset-0 bg-[radial-gradient(120%_80%_at_70%_30%,transparent,rgb(8_9_10/0.75)_70%)]" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-[#08090a]" />
      </div>

      <div className="shell grid grid-cols-1 items-center gap-12 pt-14 pb-16 sm:pt-20 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-8 lg:pt-24 lg:pb-20">
        {/* -------- Left: text + search -------- */}
        <div className="text-center lg:text-left">
          <p className="cfh-in inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] py-1 pr-3 pl-1.5 text-[12px] text-white/65 backdrop-blur-md">
            <span className="rounded-full bg-accent-400 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-on-accent">FREE</span>
            Scenepacks &amp; clip packs for editors
          </p>
          <h1 className="cfh-in mt-6 font-display text-[2.6rem] leading-[0.92] font-extrabold tracking-[-0.045em] [animation-delay:80ms] sm:text-[3.8rem] lg:text-[4.4rem]">
            Find the character.
            <br />
            <span className="cfh-shine bg-[linear-gradient(100deg,var(--accent-200),var(--accent-400)_45%,#8fd14f)] bg-clip-text text-transparent">
              Get the pack.
            </span>
          </h1>
          <p className="cfh-in mx-auto mt-5 max-w-[46ch] text-[15.5px] leading-relaxed text-white/60 [animation-delay:160ms] lg:mx-0">
            Type any name and get every scenepack and clip pack for them. Anime, movies, series, games and more, in up to 4K.
          </p>
          <div className="cfh-in relative z-20 mt-8 [animation-delay:240ms]">
            <CharacterSearch chips={chips} align="left" />
          </div>

          {/* Stats: bade number, mono label */}
          <dl className="cfh-in mt-10 inline-grid grid-cols-3 divide-x divide-white/10 rounded-2xl border border-white/[0.07] bg-white/[0.025] py-3 backdrop-blur-md [animation-delay:320ms]">
            {stats.map((s) => (
              <div key={s.label} className="px-5 sm:px-7">
                <dt className="font-mono text-[10px] tracking-[0.14em] text-white/40 uppercase">{s.label}</dt>
                <dd className="mt-1 font-display text-[1.5rem] leading-none font-bold tracking-[-0.03em] text-white sm:text-[1.75rem]">{s.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        {/* -------- Right: spotlight stack (site pe abhi koi character na ho toh nahi) -------- */}
        {current && (
        <div
          className="cfh-in relative mx-auto w-full max-w-[460px] [animation-delay:200ms]"
          onPointerEnter={() => setPaused(true)}
          onPointerLeave={() => setPaused(false)}
        >
          <div aria-hidden className="cfh-halo pointer-events-none absolute top-[-10%] left-1/2 aspect-square w-[130%] -translate-x-1/2" />
          <div aria-hidden className="cfh-ring pointer-events-none absolute top-[2%] left-1/2 aspect-square w-[105%] -ml-[52.5%]" />
          <div className="relative mx-auto aspect-[2/3] w-[62%] max-w-[290px] sm:w-[58%]">
            {spotlight.map((c, i) => {
              // pos 0 = aage, 1–2 = peeche dahini taraf, n-1 = abhi gaya hua (baayein fade)
              const pos = (i - active + n) % n;
              const front = pos === 0;
              return (
                <div
                  key={c.key}
                  className="cfh-card absolute inset-0"
                  data-pos={pos === n - 1 ? "out" : Math.min(pos, 3)}
                  aria-hidden={!front}
                >
                  {front ? (
                    <Link href={c.href} data-tilt className="group/pack block h-full outline-none">
                      <div suppressHydrationWarning className={cn(posterFrameClass("pack"), "h-full rounded-2xl shadow-[0_40px_80px_-30px_rgb(0_0_0/0.95)]")}>
                        <Image src={c.image} alt={c.name} fill priority={i === 0} sizes="(min-width: 1024px) 290px, 60vw" className="poster-img object-cover object-top" />
                        <div className="poster-shade poster-shade-rest" />
                        <div className="poster-info">
                          <p className="poster-info-row font-mono text-[10.5px] text-white/80">{c.packs} packs · {formatCount(c.downloads)} downloads</p>
                        </div>
                        <div className="poster-glare" />
                        <div className="poster-edge" />
                      </div>
                    </Link>
                  ) : (
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => setActive(i)}
                      className="relative block h-full w-full overflow-hidden rounded-2xl bg-ink-800 ring-1 ring-white/10"
                    >
                      <Image src={c.image} alt="" fill sizes="(min-width: 1024px) 290px, 60vw" className="object-cover object-top" />
                      <span className="absolute inset-0 bg-[#08090a]/45" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Spotlight info */}
          <div className="relative mt-8 flex items-end justify-between gap-4 text-left">
            <div key={current.key} className="cfh-swap min-w-0">
              <p className="font-mono text-[10.5px] tracking-[0.16em] text-accent-300 uppercase">
                Spotlight · {String(active + 1).padStart(2, "0")}/{String(n).padStart(2, "0")}
              </p>
              <p className="mt-2 truncate font-display text-[1.9rem] leading-none font-bold tracking-[-0.03em] text-white">{current.name}</p>
              <p className="mt-1.5 flex items-center gap-3 text-[13px] text-white/55">
                <span className="truncate">{current.sourceTitle}</span>
                <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] text-white/40"><Layers className="size-3" />{current.packs}</span>
                <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] text-white/40"><Download className="size-3" />{formatCount(current.downloads)}</span>
              </p>
            </div>
            <Link
              href={current.href}
              aria-label={`Open ${current.name} packs`}
              className="group grid size-12 shrink-0 place-items-center rounded-full bg-accent-400 text-on-accent shadow-[0_10px_30px_-8px_rgb(195_239_46/0.6)] transition-transform hover:scale-105"
            >
              <ArrowUpRight className="size-5 transition-transform duration-500 ease-(--ease-spring) group-hover:rotate-45" />
            </Link>
          </div>

          {/* Progress: har character ka ek segment, active wala bharta hai */}
          <div className="mt-5 flex gap-1.5">
            {spotlight.map((c, i) => (
              <button
                key={c.key}
                type="button"
                aria-label={`Show ${c.name}`}
                onClick={() => setActive(i)}
                className="relative h-1 flex-1 overflow-hidden rounded-full bg-white/10"
              >
                {i < active && <span className="absolute inset-0 bg-white/40" />}
                {i === active && (
                  <span
                    key={active}
                    className={cn("cfh-progress absolute inset-0 origin-left bg-accent-400", paused && "cfh-paused")}
                    style={{ ["--slide-ms" as string]: `${SLIDE_MS}ms` }}
                    onAnimationEnd={next}
                  />
                )}
              </button>
            ))}
          </div>
        </div>
        )}
      </div>
    </section>
  );
}
