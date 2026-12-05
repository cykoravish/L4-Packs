import Image from "next/image";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { Download, Play } from "lucide-react";
import type { Pack } from "@/lib/mock-data";
import { packLabel } from "@/lib/search";
import { cn, formatCount } from "@/lib/utils";

/** Mock packs share their title's backdrop, so vary the crop to keep a list from looking copy-pasted. */
const crops = ["50% 40%", "20% 30%", "80% 50%", "35% 70%", "65% 25%", "10% 60%"];
const cropFor = (id: string) => crops[[...id].reduce((n, c) => n + c.charCodeAt(0), 0) % crops.length];

export function PackTag({ children, accent }: { children: React.ReactNode; accent?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-1.5 py-px font-mono text-[10px] font-medium tracking-wider uppercase",
        accent ? "border-accent-400/35 text-accent-200" : "border-white/10 bg-white/[0.03] text-white/65",
      )}
    >
      {children}
    </span>
  );
}

/**
 * One pack in a list (source page, pack page "more" list): preview frame, tags, stats and actions.
 * The whole row links to the pack page; Preview / Download sit above that link.
 */
export function PackRow({ pack }: { pack: Pack }) {
  const href = `/pack/${pack.id}`;

  return (
    <article className="group/row relative flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-2.5 transition-colors duration-300 hover:border-white/15 hover:bg-white/[0.035] sm:gap-4 sm:p-3">
      <div suppressHydrationWarning className="img-skeleton relative aspect-video w-24 shrink-0 overflow-hidden rounded-xl bg-ink-800 sm:w-36">
        <Image
          src={pack.thumb}
          alt=""
          fill
          sizes="(min-width: 640px) 144px, 96px"
          quality={60}
          className="scale-[1.35] object-cover transition-transform duration-500 group-hover/row:scale-[1.4]"
          style={{ objectPosition: cropFor(pack.id) }}
        />
        <span className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
        <span className="absolute top-1/2 left-1/2 grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white ring-1 ring-white/20 backdrop-blur-sm">
          <Play className="ml-0.5 size-3.5 fill-current" />
        </span>
        <span className="absolute right-1.5 bottom-1.5 rounded bg-black/60 px-1 font-mono text-[9.5px] text-white/90">
          {pack.duration}
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <h3 className="truncate text-[14px] font-semibold text-white sm:text-[14.5px]">
          {/* stretched link: the whole row is clickable */}
          <Link href={href} className="outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-accent-400">
            {packLabel(pack)}
          </Link>
        </h3>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {pack.season && <PackTag accent>{pack.season}</PackTag>}
          <PackTag>{pack.type === "scenepack" ? "Scenepack" : "Clip"}</PackTag>
          {pack.audio && <PackTag>{pack.audio}</PackTag>}
          <PackTag>{pack.quality}</PackTag>
          {pack.host !== "r2" && <PackTag>{pack.host === "mega" ? "Mega" : "Drive"}</PackTag>}
          <span className="font-mono text-[10.5px] text-white/40 max-sm:hidden">
            {pack.sizeGb} GB · ↓ {formatCount(pack.downloads)} · by {pack.credit}
          </span>
        </div>
        <p className="mt-1.5 truncate text-[12.5px] text-white/45 italic max-sm:hidden">{pack.description}</p>
      </div>

      <div className="relative z-10 flex shrink-0 items-center gap-2">
        <Link
          href={`${href}#preview`}
          className="hidden h-9 items-center gap-1.5 rounded-full border border-white/10 px-3.5 text-[12.5px] font-medium text-white/80 transition-colors hover:border-white/25 hover:text-white md:inline-flex"
        >
          <Play className="size-3.5" /> Preview
        </Link>
        <Link
          href={href}
          aria-label={`Download ${packLabel(pack)}`}
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-accent-400 px-3 text-[12.5px] font-semibold text-on-accent transition-colors hover:bg-accent-300 sm:px-4"
        >
          <Download className="size-3.5" />
          <span className="max-sm:hidden">Download</span>
        </Link>
      </div>
    </article>
  );
}
