import { ArrowUpRight } from "lucide-react";
import { ResourceIcon } from "@/components/ui/category-icon";
import { IntentLink as Link } from "@/components/ui/intent-link";
import type { Resource } from "@/lib/kit-pages";
import { kitCount } from "@/lib/kit-rules";
import { cn } from "@/lib/utils";
import { KitArt } from "./kit-art";

// Homepage ki Library aur Creator Kit hub ke bade 4:5 cards

export const cardFrame = "group/lib relative block aspect-[4/5] overflow-hidden rounded-2xl bg-ink-850 outline-none focus-visible:ring-2 focus-visible:ring-accent-400";

export function CardText({ title, meta, icon }: { title: string; meta: string; icon: React.ReactNode }) {
  return (
    <>
      <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 via-45% to-transparent" />
      <span aria-hidden className="absolute inset-0 rounded-2xl ring-1 ring-white/10 ring-inset" />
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
    <Link href={k.href} data-tilt className={cn(cardFrame, className)}>
      <KitArt id={k.id} className="absolute inset-0 transition-transform duration-700 ease-(--ease-out-expo) group-hover/lib:scale-105" />
      <CardText title={k.label} meta={k.count ? kitCount(k.kind, k.count) : "Coming soon"} icon={<ResourceIcon id={k.id} className="size-4" />} />
    </Link>
  );
}
