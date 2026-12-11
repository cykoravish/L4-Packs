import Image from "next/image";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { Download } from "lucide-react";
import { getSource, type Pack } from "@/lib/mock-data";
import { cn } from "@/lib/utils";
import { QualityChip, TypeBadge } from "./badges";
import { POSTER_SIZES, posterFrameClass } from "./poster-card";

/** 2:3 character pack card — same size and hover motion as PosterCard so every row lines up. */
export function PackCard({ pack, className, fluid = false }: { pack: Pack; className?: string; fluid?: boolean }) {
  const source = getSource(pack.sourceSlug);
  const details = [pack.season, pack.audio?.toUpperCase(), pack.duration].filter(Boolean).join(" · ");

  return (
    <Link
      href={`/pack/${pack.id}`}
      prefetchOnView
      data-tilt
      data-morph={`pack-${pack.id}`}
      className={cn(
        "group/pack block shrink-0 snap-start outline-none",
        fluid ? "w-full" : "w-(--poster-w)",
        className,
      )}
    >
      <div className={posterFrameClass("pack")} suppressHydrationWarning>
        <Image
          src={pack.image}
          alt={`${pack.character} — ${source.title}`}
          fill
          sizes={POSTER_SIZES}
          quality={75}
          className="poster-img object-cover object-top"
        />
        {/* rest pe halka shade (badges padhne layak), hover pe poora info panel */}
        <div className="poster-shade poster-shade-rest" />
        <TypeBadge type={pack.type} className="poster-badge absolute top-2 left-2" />
        {/* phones: the card is too narrow for both chips, so quality waits for the pack page */}
        <QualityChip className="poster-badge absolute top-2 right-2 max-sm:hidden">{pack.quality}</QualityChip>

        <div className="poster-info pr-12">
          <p className="poster-info-row line-clamp-2 font-display text-[15px] leading-[1.1] font-bold tracking-[-0.01em] text-white">
            {pack.character}
          </p>
          <p className="poster-info-row mt-1 truncate text-[11px] text-white/60">{source.title}</p>
          <p className="poster-info-row mt-2 truncate font-mono text-[10.5px] text-white/80">
            {details} · {pack.sizeGb} GB
          </p>
        </div>
        <span className="absolute right-2 bottom-2 grid size-8 place-items-center rounded-full bg-ink-950/70 text-white ring-1 ring-white/15 backdrop-blur-sm transition-[background-color,color,scale,box-shadow] duration-300 group-hover/pack:scale-110 group-hover/pack:bg-accent-400 group-hover/pack:text-on-accent group-hover/pack:shadow-[0_6px_18px_-4px_rgb(195_239_46/0.6)] group-hover/pack:ring-transparent">
          <Download className="size-3.5 transition-transform duration-500 ease-(--ease-spring) group-hover/pack:translate-y-px" />
        </span>

        <div className="poster-glare" />
        <div className="poster-edge" />
      </div>

      <div className="mt-2.5">
        <h3 className="truncate text-[13.5px] font-medium text-white/90 transition-colors duration-300 group-hover/pack:text-accent-200">
          {pack.character}
        </h3>
        <p className="mt-1 flex items-center gap-2.5 font-mono text-[10.5px] text-white/40">
          <span className="truncate">{source.title}</span>
          <span className="shrink-0">{pack.clips ? `${pack.clips} clips` : `${pack.fps} fps`}</span>
        </p>
      </div>
    </Link>
  );
}
