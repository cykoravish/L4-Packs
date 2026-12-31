import Image from "next/image";
import { ArrowRight, ArrowUp, ArrowDown, ArrowUpRight, Minus } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { PlatformBadge } from "@/components/ui/badges";
import { posterFrameClass } from "@/components/ui/poster-frame";
import { typeLabel, type CharacterEntry, type Pack } from "@/lib/catalog";

export type { CharacterEntry };
import { clipNoun } from "@/lib/pack-meta";
import { formatCount, formatGb, countOf, dots } from "@/lib/utils";


/* ---------------- Section heading ---------------- */

/** `actions`: link ke paas aur buttons (Row ke teer) */
export function CfHeading({ id, title, text, href, linkLabel, actions }: { id?: string; title: string; text?: string; href?: string; linkLabel?: string; actions?: React.ReactNode }) {
  return (
    <div id={id} className="flex scroll-mt-24 items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 className="live-head font-display text-[1.6rem] leading-[1.1] font-bold tracking-[-0.025em]">{title}</h2>
        {text && <p className="mt-1.5 text-[13.5px] text-white/55">{text}</p>}
      </div>
      {(href || actions) && (
        <div className="flex shrink-0 items-center gap-2">
          {href && (
            <Link href={href} className="group/all inline-flex h-9 items-center gap-1.5 rounded-full border border-white/12 px-3.5 text-[12.5px] text-white/75 transition-colors hover:border-white/30 hover:text-white">
              {linkLabel ?? "View all"} <ArrowRight className="size-3.5 transition-transform group-hover/all:translate-x-0.5" />
            </Link>
          )}
          {actions}
        </div>
      )}
    </div>
  );
}

/* ---------------- Characters ---------------- */

export function Move({ move }: { move: number }) {
  if (move === 0) return <span className="inline-flex items-center gap-0.5 text-white/40"><Minus className="size-3" /></span>;
  return move > 0 ? (
    <span className="inline-flex items-center gap-0.5 text-accent-300"><ArrowUp className="size-3" />{move}</span>
  ) : (
    <span className="inline-flex items-center gap-0.5 text-rose-300"><ArrowDown className="size-3" />{-move}</span>
  );
}

/** Character ka 2:3 card: purane PackCard wala motion (tilt + parallax + lime edge + hover info) */
/** `weekly`: is hafte ki ranking mein, toh number bhi is hafte ka (client 27 Dec: rank hafte ka tha, number kul). */
export function CharacterCard({ c, rank, weekly, sizes = "(min-width: 1024px) 16vw, (min-width: 640px) 30vw, 45vw" }: { c: CharacterEntry; rank?: number; weekly?: boolean; sizes?: string }) {
  return (
    <Link href={c.href} prefetchOnView data-tilt className="group/pack block outline-none">
      <div className={posterFrameClass("pack")} suppressHydrationWarning>
        <Image src={c.image} alt={c.name} fill sizes={sizes} className="poster-img object-cover object-top" />
        <div className="poster-shade" />
        {rank !== undefined && (
          <span className="poster-badge absolute top-2 left-2 flex items-center gap-2 rounded-full bg-black/60 py-1 pr-2.5 pl-2 font-mono text-[11px] backdrop-blur-sm">
            <span className={rank <= 3 ? "font-semibold text-accent-300" : "text-white"}>#{rank}</span>
            <Move move={c.move} />
          </span>
        )}
        <div className="poster-info">
          <p className="poster-info-row font-display text-[15px] leading-[1.1] font-bold tracking-[-0.01em] text-white">{c.name}</p>
          <p className="poster-info-row mt-1 truncate text-[11px] text-white/60">{c.sourceTitle}</p>
          <p className="poster-info-row mt-2 flex items-center justify-between font-mono text-[10.5px] text-white/85">
            <span>{weekly ? `${countOf(c.week, "download")} this week` : `${countOf(c.packs, "pack")} · ${formatCount(c.downloads)}`}</span>
            <span className="grid size-7 place-items-center rounded-full bg-accent-400 text-on-accent">
              <ArrowUpRight className="size-3.5 transition-transform duration-500 ease-(--ease-spring) group-hover/pack:rotate-45" />
            </span>
          </p>
        </div>
        <div className="poster-glare" />
        <div className="poster-edge" />
      </div>
      <div className="mt-2.5">
        <h3 className="truncate text-[14px] font-semibold text-white/90 transition-colors duration-300 group-hover/pack:text-accent-200">{c.name}</h3>
        <p className="mt-0.5 truncate text-[12px] text-white/45">{c.sourceTitle}</p>
      </div>
    </Link>
  );
}

/**
 * Ek pack ka "ticket": chhota 2:3 thumb, umar + quality, character, title, type / clips / size.
 * /new, /packs, /trending aur search yahi use karte hain.
 * `meta`: neeche ki line mein size ki jagah kuch aur (jaise /trending pe downloads).
 */
export function PackTicket({ p, href, meta }: { p: Pack; href?: string; meta?: string }) {
  return (
    <Link
      href={href ?? `/pack/${p.id}`}
      // Pack pages zyadatar prerender nahi hote: unka prefetch Worker CPU khaata hai, isliye band
      {...(href ? {} : { prefetch: false })}
      data-tilt
      className="group block h-full outline-none"
    >
      <span className="soft-frame relative flex h-full gap-3.5 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-2.5 group-hover:bg-white/[0.035] group-focus-visible:border-accent-400">
      <span aria-hidden className="poster-edge" />
      <span suppressHydrationWarning className="img-skeleton relative aspect-[2/3] w-14 shrink-0 overflow-hidden rounded-xl bg-ink-800 sm:w-[68px]">
        <Image src={p.image} alt="" fill sizes="96px" className="poster-img object-cover object-top" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col py-0.5">
        <span className="flex items-center justify-between gap-2 text-[12px] text-white/50">
          <span className="min-w-0 truncate">{p.ago}</span>
          <PlatformBadge pack={p} className="ml-auto px-1 py-0.75 text-[9px]" />
          <span className="rounded-md bg-accent-400/12 px-1.5 py-0.5 text-[11px] text-accent-300">{p.quality}</span>
        </span>
        <span className="mt-1.5 truncate text-[14.5px] font-semibold text-white">{p.character}</span>
        {/* Season / episode pehle: ek hi character ke kai packs isi se alag dikhte hain */}
        <span className="truncate text-[12.5px] text-white/60">{dots(p.season, p.sourceTitle)}</span>
        <span className="mt-auto flex gap-2.5 pt-2 text-[12px] whitespace-nowrap text-white/50">
          {/* Chhota card: sirf "ScenePack" / "Clip Pack" / "Intro" (poora type source page pe) */}
          <span className="min-w-0 truncate">{typeLabel[p.type]}</span>
          {/* Scenepack ka clip count nahi hota (client spec): uski jagah fps */}
          <span className="shrink-0">{p.clips ? countOf(p.clips, clipNoun(p)) : p.fps ? `${p.fps} fps` : p.duration}</span>
          <span className="shrink-0">{meta ?? formatGb(p.sizeGb)}</span>
        </span>
      </span>
      </span>
    </Link>
  );
}
