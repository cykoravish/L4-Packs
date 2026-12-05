import Image from "next/image";

export type AsideRow = { label: string; value: React.ReactNode; wide?: boolean };

/**
 * Left column of the source and pack pages (editpacks-style): the 2:3 poster and a details table.
 * Sticky on desktop; on phones the poster sits beside the first few rows.
 */
export function TitleAside({
  poster,
  alt,
  rows,
  morph,
}: {
  poster: string;
  alt: string;
  rows: AsideRow[];
  /** Card wala naam ("poster-<slug>" / "pack-<id>"): card se yahan tak poster morph hota hai (MorphLayer dekho) */
  morph?: string;
}) {
  return (
    <aside className="lg:sticky lg:top-24 lg:self-start">
      <div className="flex gap-4 lg:block">
        <div
          suppressHydrationWarning
          style={morph ? ({ viewTransitionName: morph, viewTransitionClass: "morph" } as React.CSSProperties) : undefined}
          className="img-skeleton relative aspect-[2/3] w-28 shrink-0 overflow-hidden rounded-2xl bg-ink-800 shadow-[0_30px_60px_-24px_rgb(0_0_0/0.9)] ring-1 ring-white/10 sm:w-36 lg:w-full">
          <Image src={poster} alt={alt} fill sizes="(min-width: 1024px) 280px, 144px" quality={85} preload className="object-cover object-top" />
        </div>

        <dl className="min-w-0 flex-1 divide-y divide-white/[0.06] text-[13px] lg:mt-5">
          {rows.map((r) => (
            <div key={r.label} className={`flex items-baseline justify-between gap-4 py-2 ${r.wide ? "max-lg:hidden" : ""}`}>
              <dt className="shrink-0 text-white/45">{r.label}</dt>
              <dd className="min-w-0 text-right text-white/85">{r.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </aside>
  );
}
