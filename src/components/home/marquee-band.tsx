import { Fragment } from "react";

const words = ["Scenepacks", "Clip packs", "4K REMUX", "Anime", "Movies", "TV Series", "Games", "1080p"];

function Row() {
  const items = [...words, ...words];
  return (
    <div className="flex overflow-hidden mask-fade-x">
      <div
        className="flex shrink-0 animate-marquee items-center gap-8 pr-8"
        style={{ "--marquee-duration": "60s" } as React.CSSProperties}
      >
        {[0, 1].map((dup) => (
          <Fragment key={dup}>
            {items.map((w, i) => (
              <Fragment key={`${dup}-${i}`}>
                <span aria-hidden={dup === 1 || i >= words.length} className="whitespace-nowrap">
                  {w}
                </span>
                <span aria-hidden className="size-1 shrink-0 rounded-full bg-accent-400/60" />
              </Fragment>
            ))}
          </Fragment>
        ))}
      </div>
    </div>
  );
}

/** Slow, quiet type band between sections. */
export function MarqueeBand() {
  return (
    <section
      aria-label="What you'll find on L4PACKS"
      className="border-y border-white/[0.06] py-5 font-display text-[clamp(1.25rem,2.4vw,1.75rem)] font-bold tracking-[-0.02em] text-white/25 uppercase select-none"
    >
      <Row />
    </section>
  );
}
