import Image from "next/image";
import Link from "next/link";
import { Download, Layers } from "lucide-react";
import { getCategory, type Source } from "@/lib/mock-data";
import { cn, formatCount } from "@/lib/utils";
import { StatusBadge } from "./badges";

/** `sizes` for every 2:3 card — matches --poster-w in globals.css */
export const POSTER_SIZES = "(min-width: 1920px) 252px, (min-width: 1280px) 220px, (min-width: 768px) 180px, 140px";

type PosterCardProps = {
  source: Source;
  className?: string;
  showCategory?: boolean;
  /** Fill the grid cell instead of the fixed --poster-w (grids size their columns from --poster-w) */
  fluid?: boolean;
};

/** 2:3 poster card used in every source row and grid. Width comes from --poster-w so everything matches. */
export function PosterCard({ source, className, showCategory = true, fluid = false }: PosterCardProps) {
  const category = getCategory(source.category);

  return (
    <Link
      href={`/source/${source.slug}`}
      className={cn(
        "group/card block shrink-0 snap-start outline-none",
        fluid ? "w-full" : "w-(--poster-w)",
        className,
      )}
    >
      <div
        className={cn(
          "relative aspect-[2/3] overflow-hidden rounded-xl bg-ink-800 ring-1 ring-white/[0.08]",
          "transition-[box-shadow] duration-300",
          "group-hover/card:ring-white/25 group-focus-visible/card:ring-2 group-focus-visible/card:ring-accent-400",
        )}
      >
        <Image
          src={source.poster}
          alt={`${source.title} poster`}
          fill
          sizes={POSTER_SIZES}
          quality={75}
          className="object-cover transition-transform duration-500 ease-out group-hover/card:scale-[1.03]"
        />
        {source.status && <StatusBadge status={source.status} className="absolute top-2 left-2" />}
      </div>

      <div className="mt-2.5">
        <h3 className="truncate text-[13.5px] font-medium text-white/90 transition-colors group-hover/card:text-white">
          {source.title}
        </h3>
        <div className="mt-1 flex items-center gap-2.5 font-mono text-[10.5px] text-white/40">
          {showCategory ? <span>{category.label}</span> : <span>{source.year}</span>}
          <span className="inline-flex items-center gap-1">
            <Layers className="size-3" />
            {source.packs}
          </span>
          <span className="inline-flex items-center gap-1">
            <Download className="size-3" />
            {formatCount(source.downloads)}
          </span>
        </div>
      </div>
    </Link>
  );
}
