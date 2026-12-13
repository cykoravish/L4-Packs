import Image from "next/image";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { ArrowUpRight, Download, Layers } from "lucide-react";
import { getCategory, type Source } from "@/lib/mock-data";
import { cn, formatCount } from "@/lib/utils";
import { StatusBadge } from "./badges";

/** `sizes` for every 2:3 card — matches --poster-w in globals.css */
export const POSTER_SIZES = "(min-width: 1920px) 252px, (min-width: 1280px) 220px, (min-width: 768px) 180px, 140px";

/**
 * 2:3 cards (PosterCard + PackCard) ka common frame. Hover motion zyadatar globals.css mein hai
 * (`.poster-frame`, `.poster-img`, `.poster-edge`, `.poster-glare`): frame uthta aur pointer ki taraf
 * jhukta hai, image ulti disha mein khiskti hai (depth), aur border pe lime roshni pointer ke saath chalti hai.
 */
export const posterFrameClass = (group: "card" | "pack") =>
  cn(
    "poster-frame img-skeleton relative aspect-[2/3] overflow-hidden rounded-xl bg-ink-800 ring-1 ring-white/[0.08]",
    group === "card"
      ? "group-active/card:scale-[0.98] group-focus-visible/card:ring-2 group-focus-visible/card:ring-accent-400"
      : "group-active/pack:scale-[0.98] group-focus-visible/pack:ring-2 group-focus-visible/pack:ring-accent-400",
  );

type PosterCardProps = {
  source: Source;
  className?: string;
  showCategory?: boolean;
  /** Fill the grid cell instead of the fixed --poster-w (grids size their columns from --poster-w) */
  fluid?: boolean;
  /** Top 10 row: card ke top-left kone pe rank ka notch (status badge tab top-right chala jaata hai) */
  rank?: number;
  /** Default /source/<slug>; zaroorat ho toh koi aur page (jaise kisi pack ka anchor) */
  href?: string;
};

/** 2:3 poster card used in every source row and grid. Width comes from --poster-w so everything matches. */
export function PosterCard({ source, className, showCategory = true, fluid = false, rank, href }: PosterCardProps) {
  const category = getCategory(source.category);

  return (
    <Link
      href={href ?? `/source/${source.slug}`}
      prefetchOnView
      data-tilt
      data-morph={`poster-${source.slug}`}
      className={cn(
        "group/card block shrink-0 snap-start outline-none",
        fluid ? "w-full" : "w-(--poster-w)",
        className,
      )}
    >
      <div className={posterFrameClass("card")} suppressHydrationWarning>
        <Image
          src={source.poster}
          alt={`${source.title} poster`}
          fill
          sizes={POSTER_SIZES}
          quality={75}
          className={cn("poster-img object-cover", category.people && "object-top")}
        />

        {/* Hover: neeche se shade aur info panel (title, saal, characters, category, packs) upar aata hai */}
        <div className="poster-shade" />
        <div className="poster-info">
          <span className="poster-info-row inline-flex w-fit items-center rounded-full bg-white/10 px-2 py-0.5 font-mono text-[9.5px] tracking-[0.12em] text-white/80 uppercase ring-1 ring-white/15 backdrop-blur-sm">
            {category.label}
          </span>
          <p className="poster-info-row mt-2 line-clamp-2 font-display text-[15px] leading-[1.1] font-bold tracking-[-0.01em] text-white">
            {source.title}
            {!category.people && <span className="font-semibold text-white/45"> ({source.year})</span>}
          </p>
          <p className="poster-info-row mt-1.5 line-clamp-2 text-[11px] leading-snug text-white/60">
            {source.characters.join(", ")}
          </p>
          <div className="poster-info-row mt-2.5 flex items-center justify-between">
            <span className="font-mono text-[10.5px] text-white/85">{source.packs} packs</span>
            <span className="grid size-7 place-items-center rounded-full bg-accent-400 text-on-accent shadow-[0_6px_18px_-4px_rgb(195_239_46/0.6)]">
              <ArrowUpRight className="size-3.5 transition-transform duration-500 ease-(--ease-spring) group-hover/card:rotate-45" />
            </span>
          </div>
        </div>

        <div className="poster-glare" />
        <div className="poster-edge" />
        {source.status && (
          <StatusBadge status={source.status} className={cn("poster-badge absolute top-2", rank ? "right-2" : "left-2")} />
        )}
        {rank !== undefined && (
          // Card se juda hua dark notch: top 3 lime mein, baaki white
          <span
            aria-label={`Rank ${rank}`}
            className="absolute top-0 left-0 flex items-baseline gap-px rounded-br-xl bg-ink-950/85 py-1 pr-2.5 pl-2 shadow-[0_6px_16px_-6px_rgb(0_0_0/0.8)] ring-1 ring-white/10 backdrop-blur-sm"
          >
            <span className="font-mono text-[10px] text-white/45">#</span>
            <span
              className={cn(
                "font-display text-[19px] leading-none font-extrabold tracking-[-0.03em]",
                rank <= 3 ? "text-accent-300" : "text-white",
              )}
            >
              {rank}
            </span>
          </span>
        )}
      </div>

      <div className="mt-2.5">
        <h3 className="truncate text-[13.5px] font-medium text-white/90 transition-colors duration-300 group-hover/card:text-accent-200">
          {source.title}
        </h3>
        {/* @container: patle cards (phone pe 3-column grid) mein downloads chhupta hai, warna line agle card mein ghusti thi */}
        <div className="@container mt-1 flex items-center gap-2.5 overflow-hidden font-mono text-[10.5px] whitespace-nowrap text-white/40">
          {showCategory || category.people ? <span>{category.label}</span> : <span>{source.year}</span>}
          <span className="inline-flex items-center gap-1">
            <Layers className="size-3" />
            {source.packs}
          </span>
          <span className="inline-flex items-center gap-1 @max-[150px]:hidden">
            <Download className="size-3" />
            {formatCount(source.downloads)}
          </span>
        </div>
      </div>
    </Link>
  );
}
