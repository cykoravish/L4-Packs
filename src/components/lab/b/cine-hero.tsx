"use client";

import Image from "next/image";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { getCategory, type FeaturedSlide } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

const SLIDE_MS = 8000;
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Concept B ka hero: magazine cover. Poori chaudai ka backdrop, neeche-baayein bada title,
 * daayein "In this issue" ki numbered list (click pe slide badalti hai, 8 s pe khud aage).
 */
export function CineHero({ slides, issue }: { slides: FeaturedSlide[]; issue: string }) {
  const [index, setIndex] = useState(0);
  const active = slides[index];
  const category = getCategory(active.source.category);

  return (
    <section className="relative isolate">
      <div className="cine-hero-mask absolute inset-0 -z-10 overflow-hidden">
        {slides.map((s, i) => (
          <Image
            key={s.source.slug}
            src={s.backdrop}
            alt=""
            fill
            priority={i === 0}
            sizes="100vw"
            className="cine-slide object-cover"
            data-active={i === index ? "" : undefined}
          />
        ))}
        {/* Image ko film jaisa dim: baayein title ke liye, daayein "In this issue" ke liye, upar header ke liye */}
        <div className="absolute inset-0 bg-[rgb(8_9_10/0.35)]" />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgb(8_9_10/0.92)_0%,rgb(8_9_10/0.5)_45%,rgb(8_9_10/0.15)_62%,rgb(8_9_10/0.75)_100%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(0deg,rgb(8_9_10/0.95),transparent_55%)]" />
        <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/60 to-transparent" />
      </div>

      <div className="shell flex min-h-[640px] flex-col justify-end pt-28 pb-14 sm:min-h-[min(88vh,820px)] sm:pb-20">
        <div className="grid items-end gap-10 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div>
            <p className="font-mono text-[11px] tracking-[0.22em] text-white/60 uppercase">
              <span className="text-accent-300">The Weekly Cut</span> · {issue}
            </p>
            <p key={`c-${index}`} className="mt-6 animate-fade-up text-[13px] text-white/60">
              Cover story · {category.label}
              {!category.people && ` · ${active.source.year}`}
            </p>
            <h1
              key={`t-${index}`}
              className="mt-2 max-w-[12ch] animate-fade-up font-display text-[2.6rem] leading-[0.92] font-extrabold tracking-[-0.035em] text-white sm:text-6xl lg:text-[4rem]"
            >
              {active.source.title}
            </h1>
            <p key={`d-${index}`} className="mt-5 max-w-lg animate-fade-up text-[15px] leading-relaxed text-white/75">
              {active.tagline}
            </p>
            <div key={`a-${index}`} className="mt-7 flex animate-fade-up flex-wrap items-center gap-x-6 gap-y-4">
              <Link
                href={`/source/${active.source.slug}`}
                className="group inline-flex h-11 items-center gap-2.5 rounded-full bg-accent-400 pr-2 pl-5 text-[13.5px] font-semibold text-on-accent transition-colors hover:bg-accent-300"
              >
                Read the full pack list
                <span className="grid size-7 place-items-center rounded-full bg-on-accent text-accent-300 transition-transform group-hover:translate-x-0.5">
                  <ArrowRight className="size-3.5" />
                </span>
              </Link>
              <p className="text-[13px] text-white/55">
                Featuring{" "}
                {active.source.characters.slice(0, 3).map((c, i) => (
                  <span key={c}>
                    {i > 0 && ", "}
                    <span className="text-white/85">{c}</span>
                  </span>
                ))}
              </p>
            </div>
          </div>

          {/* In this issue */}
          <div className="border-t border-white/15 pt-4">
            <p className="font-mono text-[10.5px] tracking-[0.2em] text-white/45 uppercase">In this issue</p>
            <ol className="mt-3">
              {slides.map((s, i) => {
                const on = i === index;
                return (
                  <li key={s.source.slug}>
                    <button
                      type="button"
                      onClick={() => setIndex(i)}
                      className="group relative flex w-full items-baseline gap-4 border-b border-white/[0.08] py-3 text-left"
                    >
                      <span className={cn("font-mono text-[11px]", on ? "text-accent-300" : "text-white/35")}>{pad(i + 1)}</span>
                      <span
                        className={cn(
                          "flex-1 truncate font-display text-[17px] font-bold tracking-[-0.01em] transition-colors",
                          on ? "text-white" : "text-white/45 group-hover:text-white/80",
                        )}
                      >
                        {s.source.title}
                      </span>
                      <span className="font-mono text-[10.5px] text-white/35">{s.source.packs} packs</span>
                      {on && (
                        <span key={index} className="absolute inset-x-0 -bottom-px h-px">
                          <span
                            className="cine-progress block h-full bg-accent-400"
                            style={{ ["--slide-ms" as string]: `${SLIDE_MS}ms` }}
                            onAnimationEnd={() => setIndex((index + 1) % slides.length)}
                          />
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
