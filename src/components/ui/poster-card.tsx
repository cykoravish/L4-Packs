import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Download, Layers } from "lucide-react";
import { getCategory, type Source } from "@/lib/mock-data";
import { cn, formatCount } from "@/lib/utils";
import { StatusBadge } from "./badges";

/** `sizes` for every 2:3 card — matches --poster-w in globals.css */
export const POSTER_SIZES = "(min-width: 1920px) 252px, (min-width: 1280px) 220px, (min-width: 768px) 180px, 140px";

/**
 * 2:3 cards (PosterCard + PackCard) ka common hover motion: frame upar uthta hai, pointer ki taraf
 * tilt hota hai (TiltLayer + .poster-frame), shadow gehri aur ring bright hoti hai; press pe thoda chhota.
 */
export const posterFrameClass = (group: "card" | "pack") =>
  cn(
    "poster-frame relative aspect-[2/3] overflow-hidden rounded-xl bg-ink-800 ring-1 ring-white/[0.08]",
    "transition-[transform,translate,scale,box-shadow] duration-500 ease-(--ease-out-expo)",
    group === "card"
      ? "group-hover/card:-translate-y-1.5 group-hover/card:shadow-[0_26px_44px_-22px_rgb(0_0_0/0.95)] group-hover/card:ring-white/25 group-active/card:scale-[0.98] group-focus-visible/card:ring-2 group-focus-visible/card:ring-accent-400"
      : "group-hover/pack:-translate-y-1.5 group-hover/pack:shadow-[0_26px_44px_-22px_rgb(0_0_0/0.95)] group-hover/pack:ring-white/25 group-active/pack:scale-[0.98] group-focus-visible/pack:ring-2 group-focus-visible/pack:ring-accent-400",
  );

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
      data-tilt
      className={cn(
        "group/card block shrink-0 snap-start outline-none",
        fluid ? "w-full" : "w-(--poster-w)",
        className,
      )}
    >
      <div className={posterFrameClass("card")}>
        <Image
          src={source.poster}
          alt={`${source.title} poster`}
          fill
          sizes={POSTER_SIZES}
          quality={75}
          className={cn(
            "object-cover transition-transform duration-700 ease-(--ease-out-expo) group-hover/card:scale-[1.06]",
            category.people && "object-top",
          )}
        />

        {/* Hover: neeche se shade upar aata hai, pack count aur arrow ke saath */}
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/85 via-black/35 to-transparent opacity-0 transition-opacity duration-500 group-hover/card:opacity-100" />
        <div className="absolute inset-x-2.5 bottom-2.5 flex translate-y-2 items-center justify-between opacity-0 transition-[opacity,translate] duration-500 ease-(--ease-out-expo) group-hover/card:translate-y-0 group-hover/card:opacity-100">
          <span className="font-mono text-[10.5px] text-white/85">{source.packs} packs</span>
          <span className="grid size-7 place-items-center rounded-full bg-accent-400 text-on-accent">
            <ArrowUpRight className="size-3.5 transition-transform duration-500 ease-(--ease-spring) group-hover/card:rotate-45" />
          </span>
        </div>

        <div className="poster-glare" />
        {source.status && <StatusBadge status={source.status} className="absolute top-2 left-2" />}
      </div>

      <div className="mt-2.5">
        <h3 className="truncate text-[13.5px] font-medium text-white/90 transition-colors duration-300 group-hover/card:text-accent-200">
          {source.title}
        </h3>
        <div className="mt-1 flex items-center gap-2.5 font-mono text-[10.5px] text-white/40">
          {showCategory || category.people ? <span>{category.label}</span> : <span>{source.year}</span>}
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
