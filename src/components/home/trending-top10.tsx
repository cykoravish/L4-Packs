import Image from "next/image";
import Link from "next/link";
import { Download } from "lucide-react";
import { getCategory, trending } from "@/lib/mock-data";
import { Rail } from "@/components/ui/rail";
import { formatCount } from "@/lib/utils";

export function TrendingTop10() {
  return (
    <section id="trending" className="scroll-mt-24">
      <Rail eyebrow="This week" title="Top 10 trending" href="/trending" trackClassName="gap-1 sm:gap-2">
        {trending.map((s, i) => (
          <Link
            key={s.slug}
            href={`/source/${s.slug}`}
            className="group/rank relative flex shrink-0 snap-start items-end pl-[42px] outline-none sm:pl-[54px]"
          >
            {/* Rank number */}
            <span
              aria-hidden
              className="text-ghost pointer-events-none absolute bottom-[46px] left-0 font-display text-[104px] leading-[0.75] font-extrabold tracking-[-0.08em] sm:text-[132px]"
            >
              {i + 1}
            </span>

            <div className="relative w-[118px] sm:w-[136px]">
              <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-ink-800 ring-1 ring-white/[0.08] transition-[box-shadow] duration-300 group-hover/rank:ring-white/25 group-focus-visible/rank:ring-2 group-focus-visible/rank:ring-accent-400">
                <Image
                  src={s.poster}
                  alt={`${s.title} poster`}
                  fill
                  sizes="(min-width: 640px) 136px, 118px"
                  quality={75}
                  className="object-cover transition-transform duration-500 ease-out group-hover/rank:scale-[1.03]"
                />
              </div>
              <div className="mt-2.5 h-[34px]">
                <h3 className="truncate text-[13px] font-medium text-white/90 group-hover/rank:text-white">{s.title}</h3>
                <p className="mt-0.5 flex items-center gap-2 font-mono text-[10.5px] text-white/40">
                  <span>{getCategory(s.category).label}</span>
                  <span className="inline-flex items-center gap-1">
                    <Download className="size-3" />
                    {formatCount(s.downloads)}
                  </span>
                </p>
              </div>
            </div>
          </Link>
        ))}
      </Rail>
    </section>
  );
}
