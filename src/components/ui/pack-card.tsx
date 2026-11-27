import Image from "next/image";
import Link from "next/link";
import { Download } from "lucide-react";
import { getSource, type Pack } from "@/lib/mock-data";
import { cn, formatCount } from "@/lib/utils";
import { QualityChip, TypeBadge } from "./badges";

/** 16:9 pack card: preview thumbnail, type, quality, size and a download action. */
export function PackCard({ pack, className }: { pack: Pack; className?: string }) {
  const source = getSource(pack.sourceSlug);

  return (
    <article
      className={cn(
        "group/pack relative flex flex-col overflow-hidden rounded-xl border border-white/[0.07] bg-white/[0.02] transition-colors duration-300 hover:border-white/15 hover:bg-white/[0.035]",
        className,
      )}
    >
      <Link href={`/pack/${pack.id}`} className="relative block aspect-video overflow-hidden bg-ink-800 outline-none">
        <Image
          src={pack.thumb}
          alt={`${pack.character} — ${source.title}`}
          fill
          sizes="(min-width: 1280px) 270px, (min-width: 768px) 45vw, 92vw"
          quality={75}
          className="object-cover transition-transform duration-500 ease-out group-hover/pack:scale-[1.03]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
        <TypeBadge type={pack.type} className="absolute top-2 left-2" />
        <QualityChip className="absolute top-2 right-2">{pack.quality}</QualityChip>
      </Link>

      <div className="flex flex-1 items-center justify-between gap-3 p-3.5">
        <div className="min-w-0">
          <h3 className="truncate text-[14px] font-semibold text-white">
            <Link href={`/pack/${pack.id}`} className="outline-none hover:underline focus-visible:underline">
              {pack.character}
            </Link>
          </h3>
          <p className="mt-0.5 truncate text-[12px] text-white/45">{source.title}</p>
          <p className="mt-1.5 truncate font-mono text-[10.5px] text-white/35">
            {pack.clips} clips · {pack.sizeGb} GB · {formatCount(pack.downloads)} dl
          </p>
        </div>
        <Link
          href={`/pack/${pack.id}`}
          aria-label={`Download ${pack.character} ${pack.type}`}
          className="grid size-9 shrink-0 place-items-center rounded-full border border-white/10 text-white/70 transition-colors duration-300 hover:border-accent-400/60 hover:bg-accent-500 hover:text-white"
        >
          <Download className="size-4" />
        </Link>
      </div>
    </article>
  );
}
