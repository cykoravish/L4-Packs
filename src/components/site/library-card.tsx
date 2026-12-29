import { ArrowUpRight } from "lucide-react";
import { ResourceIcon } from "@/components/ui/category-icon";
import { IntentLink as Link } from "@/components/ui/intent-link";
import type { Resource } from "@/lib/kit-pages";
import { kitCount } from "@/lib/kit-rules";
import { cn } from "@/lib/utils";
import { KitArt } from "./kit-art";

// Homepage ki Library aur Creator Kit hub ke bade 4:5 cards

/** Bahar ka link (hover yahin pakda jaata hai) aur andar ka frame jo hilta hai (globals.css) */
export function LibraryCard({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  return (
    <Link href={href} data-tilt className={cn("group/lib block outline-none", className)}>
      <span className="poster-frame relative block aspect-[4/5] overflow-hidden rounded-2xl bg-ink-850 group-focus-visible/lib:ring-2 group-focus-visible/lib:ring-accent-400 group-active/lib:scale-[0.98]">{children}</span>
    </Link>
  );
}

export function CardText({ title, meta, icon }: { title: string; meta: string; icon: React.ReactNode }) {
  return (
    <>
      <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 via-45% to-transparent" />
      <span aria-hidden className="absolute inset-0 rounded-2xl ring-1 ring-white/10 ring-inset" />
      <span aria-hidden className="poster-glare" />
      <span aria-hidden className="poster-edge" />
      <span className="absolute top-3 left-3 grid size-9 place-items-center rounded-full bg-black/60 text-white">{icon}</span>
      <span className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-2">
        <span className="min-w-0">
          <span className="block font-display text-[1.35rem] leading-[1.05] font-bold tracking-[-0.025em] text-white">{title}</span>
          <span className="mt-1.5 block truncate text-[12px] text-white/70">{meta}</span>
        </span>
        <ArrowUpRight className="size-5 shrink-0 text-white/60 transition-[rotate,color] duration-300 group-hover/lib:rotate-45 group-hover/lib:text-accent-300" />
      </span>
    </>
  );
}

/** Music, SFX, Voice lines… rangeen artwork ke saath */
export function KitCard({ k, className }: { k: Resource; className?: string }) {
  return (
    <LibraryCard href={k.href} className={className}>
      <KitArt id={k.id} className="poster-img absolute inset-0" />
      <CardText title={k.label} meta={k.count ? kitCount(k.kind, k.count) : "Coming soon"} icon={<ResourceIcon id={k.id} className="size-4" />} />
    </LibraryCard>
  );
}
