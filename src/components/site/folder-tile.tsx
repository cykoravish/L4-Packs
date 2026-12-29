import { IntentLink as Link } from "@/components/ui/intent-link";
import type { Folder } from "@/lib/kit-pages";
import { cn, countOf } from "@/lib/utils";
import { FolderArt } from "./kit-art";

/** SFX folder ka chaukor rangeen card (client §09). Khaali folder: "Coming soon", link nahi */
export function FolderTile({ f, className }: { f: Folder; className?: string }) {
  const inside = (
    <>
      <FolderArt name={f.label} index={f.tone} className="poster-img" />
      <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 via-50% to-transparent" />
      <span className="absolute inset-x-3.5 bottom-3">
        <span className="block truncate font-display text-[1.05rem] leading-tight font-bold tracking-[-0.02em] text-white">{f.label}</span>
        <span className="block text-[12px] text-white/75">{f.count ? countOf(f.count, "sound") : "Coming soon"}</span>
      </span>
    </>
  );
  const frame = "relative block aspect-square overflow-hidden rounded-2xl";
  return f.count ? (
    <Link href={`/sfx/${f.id}`} data-tilt className={cn("group/dir block outline-none", className)}>
      <span className={cn(frame, "poster-frame group-focus-visible/dir:ring-2 group-focus-visible/dir:ring-accent-400 group-active/dir:scale-[0.98]")}>
        {inside}
        <span aria-hidden className="poster-glare" />
        <span aria-hidden className="poster-edge" />
      </span>
    </Link>
  ) : (
    <span className={cn(frame, "opacity-45 saturate-50", className)}>{inside}</span>
  );
}
