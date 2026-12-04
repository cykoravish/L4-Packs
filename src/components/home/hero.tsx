"use client";

import Image from "next/image";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Download, Layers, Play } from "lucide-react";
import { getCategory, type FeaturedSlide } from "@/lib/mock-data";
import { cn, formatCount, openSearch } from "@/lib/utils";

const SLIDE_MS = 7000;

/** Featured carousel. Homepage passes the curated set, category pages pass their top titles. */
export function Hero({ slides: featured }: { slides: FeaturedSlide[] }) {
  const slides = featured.map((s) => ({ ...s, sourceSlug: s.source.slug, category: getCategory(s.source.category) }));
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const go = useCallback((i: number) => setIndex((i + slides.length) % slides.length), [slides.length]);

  useEffect(() => {
    if (paused) return;
    const t = window.setTimeout(() => go(index + 1), SLIDE_MS);
    return () => window.clearTimeout(t);
  }, [index, paused, go]);

  const active = slides[index];
  const stack = [1, 2].map((o) => slides[(index + o) % slides.length]);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured titles"
      className="grain relative isolate flex min-h-[600px] flex-col overflow-hidden sm:min-h-[640px] lg:h-[min(88svh,760px)]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Backdrops + atmosphere. Neeche mask se transparent fade: solid ink-950 pe khatam hota toh
          site background (halka hara) ke saath ek seedhi line dikhti thi. */}
      <div className="absolute inset-0 -z-10 [mask-image:linear-gradient(to_bottom,black_72%,transparent)]">
        {slides.map((s, i) => (
          <div
            key={s.sourceSlug}
            aria-hidden={i !== index}
            className={cn(
              "absolute inset-0 transition-opacity duration-[1400ms] ease-out",
              i === index ? "opacity-100" : "opacity-0",
            )}
          >
            {s.category.ambient ? (
              // People aur manga ke paas wide artwork nahi: blurred poster se rang aata hai, aur right
              // side mein bada portrait fade hota hai (desktop pe halka, taaki poster stack upar dikhe)
              <>
                <Image
                  src={s.source.poster}
                  alt=""
                  fill
                  sizes="40vw"
                  quality={60}
                  preload={i === 0}
                  className="scale-125 object-cover opacity-50 blur-3xl saturate-150"
                />
                <div className="absolute inset-y-0 right-0 w-[80%] [mask-image:linear-gradient(to_left,black_35%,transparent),linear-gradient(to_top,transparent,black_35%)] [mask-composite:intersect] sm:w-[62%] lg:w-[58%]">
                  <Image
                    // people: TMDB ki original (badi) photo, taaki itne bade box mein blurry na ho
                    src={s.category.people ? s.source.backdrop.replace("/w780/", "/original/") : s.source.poster}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 58vw, 100vw"
                    quality={75}
                    className={cn("object-cover object-top opacity-60 lg:opacity-35", i === index && "animate-kenburns")}
                  />
                </div>
              </>
            ) : (
              <Image
                src={s.backdrop}
                alt=""
                fill
                sizes="100vw"
                quality={75}
                preload={i === 0}
                className={cn("object-cover object-[70%_30%]", i === index && "animate-kenburns")}
              />
            )}
          </div>
        ))}

        {/* Atmosphere — darker overlays keep text readable over any backdrop */}
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/70 to-ink-950/40 lg:bg-gradient-to-r lg:from-ink-950 lg:via-ink-950/80 lg:to-ink-950/20" />
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-ink-950 via-ink-950/80 to-transparent" />
        <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-ink-950/80 to-transparent" />
      </div>

      {/* kept in the top half: if the glow reaches the bottom it gets clipped into a visible edge */}
      <div className="pointer-events-none absolute -top-[10%] -left-48 -z-10 size-[520px] animate-aurora rounded-full bg-accent-600/15 blur-[130px]" />

      {/* Content */}
      <div className="shell grid flex-1 items-center gap-10 pt-28 pb-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:pt-24">
        <div key={index} className="max-w-xl">
          <p className="eyebrow flex animate-fade-up items-center gap-3 text-[10.5px]">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/[0.06] px-2.5 py-1 ring-1 ring-white/10">
              <span className="size-1.5 rounded-full bg-accent-300" />
              Featured · {active.category.label}
            </span>
            <span className="text-white/35">
              {String(index + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}
            </span>
          </p>

          <h1 className="mt-5 animate-fade-up font-display text-[clamp(2.25rem,5vw,4rem)] leading-[0.95] font-extrabold tracking-[-0.035em] text-balance text-white [animation-delay:80ms]">
            {active.source.title}
          </h1>

          <div className="mt-4 flex animate-fade-up flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[11.5px] text-white/60 [animation-delay:140ms]">
            {!active.category.people && <span>{active.source.year}</span>}
            <span className="inline-flex items-center gap-1.5">
              <Layers className="size-3.5 text-accent-300" />
              {active.source.packs} packs
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Download className="size-3.5 text-accent-300" />
              {formatCount(active.source.downloads)} downloads
            </span>
            <span>4K · 1080p</span>
          </div>

          <p className="mt-4 max-w-md animate-fade-up text-[15px] leading-relaxed text-white/65 [animation-delay:200ms]">
            {active.tagline}
          </p>

          <div className="mt-5 flex animate-fade-up flex-wrap gap-1.5 [animation-delay:260ms]">
            {active.source.characters.slice(0, 4).map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => openSearch(name)}
                className="rounded-full bg-white/[0.05] px-3 py-1 text-[12px] text-white/70 ring-1 ring-white/10 transition-colors duration-300 hover:bg-white/10 hover:text-white"
              >
                {name}
              </button>
            ))}
          </div>

          <div className="mt-7 flex animate-fade-up flex-wrap items-center gap-2.5 [animation-delay:320ms]">
            <Link
              href={`/source/${active.source.slug}`}
              className="group inline-flex h-11 items-center gap-2 rounded-full bg-accent-gradient px-5 text-[14px] font-semibold text-on-accent transition-transform active:scale-[0.97]"
            >
              Get the packs
              <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" />
            </Link>
            <Link
              href={`/source/${active.source.slug}#packs`}
              className="group inline-flex h-11 items-center gap-2 rounded-full bg-white/[0.06] pr-5 pl-1.5 text-[14px] font-medium text-white ring-1 ring-white/12 transition-colors hover:bg-white/10"
            >
              <span className="grid size-8 place-items-center rounded-full bg-white text-ink-950">
                <Play className="ml-0.5 size-3.5 fill-current" />
              </span>
              Preview clips
            </Link>
          </div>
        </div>

        {/* Poster stack */}
        <div className="relative hidden h-[380px] w-[300px] lg:block" aria-hidden>
          {stack
            .slice()
            .reverse()
            .map((s, i) => (
              <div
                key={s.sourceSlug}
                className={cn(
                  "absolute top-1/2 left-1/2 aspect-[2/3] w-[180px] overflow-hidden rounded-2xl ring-1 ring-white/10 transition-all duration-700 ease-(--ease-out-expo)",
                  i === 0
                    ? "translate-x-[2%] -translate-y-[52%] rotate-[10deg] opacity-25"
                    : "-translate-x-[22%] -translate-y-[51%] rotate-[5deg] opacity-45",
                )}
              >
                <Image src={s.source.poster} alt="" fill sizes="180px" quality={60} className="object-cover" />
              </div>
            ))}
          <div className="absolute top-1/2 left-1/2 w-[220px] -translate-x-[62%] -translate-y-1/2 -rotate-[3deg]">
            <div
              key={active.sourceSlug}
              className="relative aspect-[2/3] animate-fade-up overflow-hidden rounded-[20px] shadow-[0_30px_60px_-20px_rgb(0_0_0/0.9)] ring-1 ring-white/15"
            >
              <Image
                src={active.source.poster}
                alt=""
                fill
                sizes="220px"
                quality={85}
                preload={index === 0}
                className="object-cover"
              />
              <div className="absolute inset-0 bg-[linear-gradient(115deg,rgb(255_255_255/0.14)_0%,transparent_30%)]" />
            </div>
          </div>
        </div>
      </div>

      {/* Slide indicators */}
      <div className={cn("shell pb-8 sm:pb-10", paused && "progress-paused")}>
        <div className="grid grid-cols-5 gap-2 sm:gap-4">
          {slides.map((s, i) => (
            <button
              key={s.sourceSlug}
              type="button"
              onClick={() => go(i)}
              aria-label={`Show ${s.source.title}`}
              aria-current={i === index}
              className="group py-2 text-left"
            >
              <span className="relative block h-[2px] overflow-hidden rounded-full bg-white/12">
                {i === index && (
                  <span
                    key={`p-${index}`}
                    className="progress-run absolute inset-0 rounded-full bg-accent-300"
                    style={{ "--slide-duration": `${SLIDE_MS}ms` } as React.CSSProperties}
                  />
                )}
              </span>
              <span
                className={cn(
                  "mt-2.5 hidden items-baseline gap-2 transition-colors sm:flex",
                  i === index ? "text-white/90" : "text-white/35 group-hover:text-white/65",
                )}
              >
                <span className="font-mono text-[10px]">{String(i + 1).padStart(2, "0")}</span>
                <span className="truncate text-[12px]">{s.source.title}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
