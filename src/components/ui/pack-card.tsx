import Image from "next/image";
import Link from "next/link";
import { Download } from "lucide-react";
import { getSource, type Pack } from "@/lib/mock-data";
import { cn } from "@/lib/utils";
import { QualityChip, TypeBadge } from "./badges";
import { POSTER_SIZES, posterFrameClass } from "./poster-card";

/** 2:3 character pack card — same size and hover motion as PosterCard so every row lines up. */
export function PackCard({ pack, className, fluid = false }: { pack: Pack; className?: string; fluid?: boolean }) {
  const source = getSource(pack.sourceSlug);

  return (
    <Link
      href={`/pack/${pack.id}`}
      data-tilt
      className={cn(
        "group/pack block shrink-0 snap-start outline-none",
        fluid ? "w-full" : "w-(--poster-w)",
        className,
      )}
    >
      <div className={posterFrameClass("pack")}>
        <Image
          src={pack.image}
          alt={`${pack.character} — ${source.title}`}
          fill
          sizes={POSTER_SIZES}
          quality={75}
          className="object-cover object-top transition-transform duration-700 ease-(--ease-out-expo) group-hover/pack:scale-[1.06]"
        />
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/80 via-black/25 to-transparent opacity-60 transition-opacity duration-500 group-hover/pack:opacity-100" />
        <TypeBadge type={pack.type} className="absolute top-2 left-2" />
        {/* phones: the card is too narrow for both chips, so quality waits for the pack page */}
        <QualityChip className="absolute top-2 right-2 max-sm:hidden">{pack.quality}</QualityChip>

        <span className="absolute bottom-2.5 left-2.5 translate-y-1.5 font-mono text-[10.5px] text-white/85 opacity-0 transition-[opacity,translate] duration-500 ease-(--ease-out-expo) group-hover/pack:translate-y-0 group-hover/pack:opacity-100">
          {pack.sizeGb} GB
        </span>
        <span className="absolute right-2 bottom-2 grid size-8 place-items-center rounded-full bg-ink-950/70 text-white ring-1 ring-white/15 backdrop-blur-sm transition-[background-color,color,scale] duration-300 group-hover/pack:scale-110 group-hover/pack:bg-accent-400 group-hover/pack:text-on-accent group-hover/pack:ring-transparent">
          <Download className="size-3.5 transition-transform duration-500 ease-(--ease-spring) group-hover/pack:translate-y-px" />
        </span>

        <div className="poster-glare" />
      </div>

      <div className="mt-2.5">
        <h3 className="truncate text-[13.5px] font-medium text-white/90 transition-colors duration-300 group-hover/pack:text-accent-200">
          {pack.character}
        </h3>
        <p className="mt-1 flex items-center gap-2.5 font-mono text-[10.5px] text-white/40">
          <span className="truncate">{source.title}</span>
          <span className="shrink-0">{pack.clips} clips</span>
        </p>
      </div>
    </Link>
  );
}
