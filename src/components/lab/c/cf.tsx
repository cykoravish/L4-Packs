import Image from "next/image";
import { ArrowRight, ArrowUp, ArrowDown, ArrowUpRight, Image as ImageIcon, Minus, PlayCircle } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { Logo } from "@/components/ui/logo";
import { ResourceIcon } from "@/components/ui/category-icon";
import { posterFrameClass } from "@/components/ui/poster-card";
import { getSource, type Pack } from "@/lib/mock-data";
import { resources } from "@/lib/mock-resources";
import { packKindLabel } from "@/lib/pack-meta";
import { cn, formatCount } from "@/lib/utils";
import { LabMobileMenu } from "../mobile-menu";

/** Ek character (title ke andar), uske saare packs mila ke */
export type CharacterEntry = {
  key: string;
  name: string;
  sourceSlug: string;
  sourceTitle: string;
  image: string;
  packs: number;
  downloads: number;
  href: string;
  /** Pichle hafte se rank kitni badli (+ upar, - neeche) */
  move: number;
};

/* ---------------- Background ---------------- */

/**
 * Concept C ke har page ke peeche fixed layer (client, 8 Dec: "visually appealing backgrounds, without
 * affecting performance"): dheere tairte lime / teal glows, do patli projector-beam lakeerein, upar dot
 * grid, aur grain. Sab CSS (`.cfbg*` lab.css mein), sirf transform animate hota hai.
 * Pages ka apna solid background nahi hona chahiye, warna yeh chhup jaata hai.
 */
export function CfBackground() {
  return (
    <div aria-hidden className="cfbg">
      <div className="cfbg-glow a" />
      <div className="cfbg-glow b" />
      <div className="cfbg-glow c" />
      <div className="cfbg-beam" />
      <div className="cfbg-beam two" />
      <div className="cfbg-grid" />
      <div className="cfbg-grain" />
    </div>
  );
}

/* ---------------- Header ---------------- */

export function CfHeader() {
  const links = [
    ["Characters", "/lab/c#characters"],
    ["Library", "/lab/c#library"],
    ["Fresh", "/lab/c#fresh"],
    ["Creator kit", "/lab/c#kit"],
    ["Requests", "/request"],
  ];
  return (
    // site-header naam: page transition ke dauraan header apni jagah tika rehta hai
    <header style={{ viewTransitionName: "site-header" }} className="sticky top-0 z-50 border-b border-white/[0.06] bg-[#08090a]/85 backdrop-blur-xl">
      <div className="shell flex h-14 items-center gap-6">
        <Logo />
        <nav className="mx-auto hidden items-center gap-1 md:flex">
          {links.map(([l, h]) => (
            <Link key={l} href={h} className="rounded-lg px-3 py-1.5 text-[13px] text-white/60 transition-colors hover:bg-white/[0.04] hover:text-white">
              {l}
            </Link>
          ))}
        </nav>
        <button className="ml-auto h-9 rounded-xl border border-white/12 px-4 text-[12.5px] text-white/85 transition-colors hover:border-accent-400/60 md:ml-0">
          <span className="sm:hidden">Log in</span>
          <span className="hidden sm:inline">Log in with Discord</span>
        </button>
        <LabMobileMenu links={links as [string, string][]} />
      </div>
    </header>
  );
}

/* ---------------- Character wall (marquee) ---------------- */

function WallRow({ items, reverse, speed }: { items: CharacterEntry[]; reverse?: boolean; speed: string }) {
  // Loop ke liye list do baar (track -50% tak chalta hai)
  const loop = [...items, ...items];
  return (
    <div className="cf-track" data-reverse={reverse ? "" : undefined} style={{ ["--cf-speed" as string]: speed }}>
      {loop.map((c, i) => (
        <Link
          key={`${c.key}-${i}`}
          href={c.href}
          tabIndex={i >= items.length ? -1 : undefined}
          className="cf-tile relative block aspect-[2/3] w-[112px] shrink-0 overflow-hidden rounded-xl bg-ink-800 sm:w-[136px]"
        >
          <Image src={c.image} alt={c.name} fill sizes="160px" className="cf-tile-img object-cover object-top" />
          <span className="cf-tile-name absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-2.5 pt-8">
            <span className="block truncate text-[12px] font-semibold text-white">{c.name}</span>
            <span className="block truncate text-[10.5px] text-white/55">{c.sourceTitle}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}

export function CharacterWall({ top, bottom }: { top: CharacterEntry[]; bottom: CharacterEntry[] }) {
  return (
    <div className="cf-wall space-y-3 overflow-hidden">
      <WallRow items={top} speed="80s" />
      <WallRow items={bottom} speed="95s" reverse />
    </div>
  );
}

/* ---------------- Section heading ---------------- */

export function CfHeading({ id, title, text, href, linkLabel }: { id?: string; title: string; text?: string; href?: string; linkLabel?: string }) {
  return (
    <div id={id} className="flex scroll-mt-24 flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="font-display text-[1.6rem] leading-none font-bold tracking-[-0.025em]">{title}</h2>
        {text && <p className="mt-2 text-[13.5px] text-white/50">{text}</p>}
      </div>
      {href && (
        <Link href={href} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 px-3 text-[12.5px] text-white/70 transition-colors hover:border-white/25 hover:text-white">
          {linkLabel ?? "View all"} <ArrowRight className="size-3.5" />
        </Link>
      )}
    </div>
  );
}

/* ---------------- Trending characters ---------------- */

function Move({ move }: { move: number }) {
  if (move === 0) return <span className="inline-flex items-center gap-0.5 text-white/40"><Minus className="size-3" /></span>;
  return move > 0 ? (
    <span className="inline-flex items-center gap-0.5 text-accent-300"><ArrowUp className="size-3" />{move}</span>
  ) : (
    <span className="inline-flex items-center gap-0.5 text-rose-300"><ArrowDown className="size-3" />{-move}</span>
  );
}

/** Character ka 2:3 card: purane PackCard wala motion (tilt + parallax + lime edge + hover info) */
export function CharacterCard({ c, rank, sizes = "(min-width: 1024px) 16vw, (min-width: 640px) 30vw, 45vw" }: { c: CharacterEntry; rank?: number; sizes?: string }) {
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
            <span>{c.packs} packs · {formatCount(c.downloads)}</span>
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

export function TrendingCharacters({ list }: { list: CharacterEntry[] }) {
  return (
    <section className="shell">
      <CfHeading id="characters" title="Trending characters" text="Who editors are downloading this week." href="/trending" />
      <ol className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
        {list.map((c, i) => (
          <li key={c.key}>
            <CharacterCard c={c} rank={i + 1} />
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ---------------- Fresh drops: latest packs as tickets ---------------- */

export function FreshDrops({ packs }: { packs: Pack[] }) {
  return (
    <section className="shell">
      <CfHeading id="fresh" title="Fresh drops" text="The newest packs, straight from the cutting room." href="/packs" linkLabel="All packs" />
      <ul className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {packs.map((p) => {
          const source = getSource(p.sourceSlug);
          return (
            <li key={p.id}>
              <Link
                href={`/lab/c/source/${p.sourceSlug}#p-${p.id}`}
                className="group flex gap-3.5 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-2.5 transition-colors hover:border-accent-400/40 hover:bg-white/[0.035]"
              >
                <span className="img-skeleton relative aspect-[2/3] w-[68px] shrink-0 overflow-hidden rounded-xl bg-ink-800">
                  <Image src={p.image} alt="" fill sizes="96px" className="object-cover object-top transition-transform duration-500 group-hover:scale-105" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col py-0.5">
                  <span className="flex items-center justify-between gap-2 font-mono text-[10.5px] text-white/40">
                    <span>{p.ago}</span>
                    <span className="rounded-md bg-accent-400/12 px-1.5 py-0.5 text-accent-300">{p.quality}</span>
                  </span>
                  <span className="mt-1.5 truncate text-[14.5px] font-semibold text-white">{p.character}</span>
                  <span className="truncate text-[12px] text-white/50">{source.title}</span>
                  <span className="mt-auto flex gap-3 pt-2 font-mono text-[10.5px] text-white/45">
                    <span className="truncate">{packKindLabel(p)}</span>
                    {/* Scenepack ka clip count nahi hota (client spec): uski jagah fps */}
                    <span className="shrink-0">{p.clips ? `${p.clips} clips` : `${p.fps} fps`}</span>
                    <span>{p.sizeGb} GB</span>
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ---------------- Creator kit: audio, pictures, tutorials ---------------- */

export function CreatorKit() {
  const items = [
    ...resources.map((r) => ({ key: r.id, label: r.label, text: r.description, href: r.href, count: `${r.count} files`, icon: <ResourceIcon id={r.id} className="size-5" />, soon: false })),
    { key: "pictures", label: "Pictures", text: "HD stills and wallpapers for thumbnails and covers.", href: "/lab/c#kit", count: "New look soon", icon: <ImageIcon className="size-5" />, soon: true },
    { key: "tutorials", label: "Tutorials", text: "Hand-picked YouTube tutorials to level up your edits.", href: "/lab/c#kit", count: "New", icon: <PlayCircle className="size-5" />, soon: true },
  ];
  return (
    <section className="shell">
      <CfHeading id="kit" title="Creator kit" text="Everything else your edit needs, in one place." />
      <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {items.map((it) => (
          <li key={it.key}>
            <Link
              href={it.href}
              className="group flex h-full flex-col rounded-2xl border border-white/[0.07] bg-[linear-gradient(160deg,rgb(255_255_255/0.035),transparent_60%)] p-5 transition-colors hover:border-accent-400/40"
            >
              <span className="flex items-center justify-between">
                <span className="grid size-10 place-items-center rounded-xl bg-accent-400/10 text-accent-300 transition-colors group-hover:bg-accent-400 group-hover:text-on-accent">
                  {it.icon}
                </span>
                <span className={cn("font-mono text-[10.5px]", it.soon ? "text-accent-300" : "text-white/40")}>{it.count}</span>
              </span>
              <span className="mt-6 text-[15px] font-semibold text-white">{it.label}</span>
              <span className="mt-1 text-[12.5px] leading-snug text-white/50">{it.text}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------------- Footer ---------------- */

export function CfFooter() {
  return (
    <footer className="mt-24 border-t border-white/[0.06] pb-20">
      <div className="shell flex flex-col gap-8 py-10 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-4">
          <Logo />
          <span className="text-[12.5px] text-white/40">Free scenepacks for editors.</span>
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-white/55">
          {[["Anime", "/anime"], ["Movies", "/movies"], ["Series", "/series"], ["Games", "/games"], ["Music", "/music"], ["SFX", "/sfx"], ["Requests", "/request"], ["Support", "mailto:support@l4packs.com"]].map(([l, h]) => (
            <Link key={l} href={h} className="transition-colors hover:text-white">{l}</Link>
          ))}
        </nav>
      </div>
      <p className="shell text-[12px] text-white/30">© 2026 L4PACKS · Metadata and images from TMDB, AniList and Steam.</p>
    </footer>
  );
}
