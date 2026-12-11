import Image from "next/image";
import { ArrowRight, ArrowUpRight, Check, ChevronUp, Folder, FolderOpen, Image as ImageIcon, PlayCircle, Plus, Search } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { Logo } from "@/components/ui/logo";
import { CategoryIcon, ResourceIcon } from "@/components/ui/category-icon";
import { DiscordIcon, InstagramIcon } from "@/components/ui/brand-icons";
import { POSTER_SIZES } from "@/components/ui/poster-card";
import { categories, getCategory, getSource, siteStats, type Pack, type PackRequest, type Source } from "@/lib/mock-data";
import { resources } from "@/lib/mock-resources";
import { cn, formatCount } from "@/lib/utils";
import { Timecode } from "./timecode";
import { LabMobileMenu } from "../mobile-menu";

const pad = (n: number) => String(n).padStart(2, "0");

/* ---------------- Header: editing app ka top bar ---------------- */

const tabs = [
  { label: "Library", href: "/lab/a", active: true },
  { label: "Trending", href: "/trending" },
  { label: "New", href: "/new" },
  { label: "Audio", href: "/resources" },
  { label: "Tutorials", href: "/lab/a#bins" },
  { label: "Requests", href: "/request" },
];

export function SuiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.07] bg-[#0a0b0b]/95 backdrop-blur-md">
      <div className="shell flex h-12 items-center gap-4">
        <Logo />
        <span className="hidden h-5 w-px bg-white/10 md:block" />
        <nav className="no-scrollbar hidden h-full items-stretch overflow-x-auto md:flex">
          {tabs.map((t) => (
            <Link
              key={t.label}
              href={t.href}
              className={cn(
                "relative flex items-center px-3 text-[13px] transition-colors",
                t.active ? "text-white" : "text-white/50 hover:text-white",
              )}
            >
              {t.label}
              {t.active && <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-t bg-accent-400" />}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link
            href="/search"
            className="flex h-8 items-center gap-2 rounded-md border border-white/[0.08] bg-white/[0.03] px-2.5 text-[12.5px] text-white/45 transition-colors hover:border-white/20 sm:w-64"
          >
            <Search className="size-3.5" />
            <span className="hidden sm:inline">Search characters, titles…</span>
            <kbd className="ml-auto hidden rounded border border-white/10 px-1.5 font-mono text-[10px] sm:inline">/</kbd>
          </Link>
          <span className="hidden items-center gap-1.5 rounded-md border border-white/[0.08] px-2 py-1 font-mono text-[11px] text-white/60 xl:flex">
            <span className="text-white/30">TC</span>
            <Timecode />
          </span>
          <button className="h-8 rounded-md bg-white px-3 text-[12.5px] font-semibold text-ink-950 transition-colors hover:bg-accent-300">
            Log in
          </button>
          <LabMobileMenu links={tabs.map((t) => [t.label, t.href])} />
        </div>
      </div>
    </header>
  );
}

/* ---------------- Section heading: track label + ruler ---------------- */

export function TrackHeading({ track, title, meta, href }: { track: string; title: string; meta?: string; href?: string }) {
  return (
    <div className="shell flex items-center gap-3">
      <span className="rounded-[4px] bg-accent-400/12 px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-accent-300 ring-1 ring-accent-400/25">
        {track}
      </span>
      <h2 className="font-display text-[1.35rem] font-bold tracking-[-0.02em] whitespace-nowrap">{title}</h2>
      {meta && <span className="hidden font-mono text-[11px] whitespace-nowrap text-white/35 sm:inline">{meta}</span>}
      <span className="suite-tickline mx-2 min-w-6 flex-1" />
      {href && (
        <Link href={href} className="inline-flex items-center gap-1 text-[12.5px] whitespace-nowrap text-white/50 transition-colors hover:text-accent-300">
          View all <ArrowRight className="size-3.5" />
        </Link>
      )}
    </div>
  );
}

/* ---------------- Clip card (2:3) ---------------- */

export function ClipCard({ source, index, rank }: { source: Source; index: number; rank?: number }) {
  const category = getCategory(source.category);
  return (
    <Link href={`/source/${source.slug}`} prefetchOnView className="clip group block w-(--poster-w) shrink-0 snap-start outline-none">
      <div className="clip-frame img-skeleton relative aspect-[2/3] overflow-hidden rounded-md bg-ink-800 ring-1 ring-white/[0.08] transition-shadow duration-300">
        <Image
          src={source.poster}
          alt={`${source.title} poster`}
          fill
          sizes={POSTER_SIZES}
          className={cn("clip-img object-cover", category.people && "object-top")}
        />
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/80 to-transparent" />
        <span className="absolute top-2 left-2 rounded-[3px] bg-black/60 px-1.5 py-0.5 font-mono text-[9.5px] text-white/75">
          {rank ? <span className={rank <= 3 ? "text-accent-300" : "text-white"}>#{rank}</span> : `C${pad(index + 1)}`}
        </span>
        {source.status === "new" && (
          <span className="absolute top-2 right-2 rounded-[3px] bg-accent-400 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-on-accent">NEW</span>
        )}
        <span className="absolute right-2 bottom-2 left-2 flex items-center justify-between font-mono text-[10px] text-white/75">
          <span>{source.packs} PK</span>
          <span>{formatCount(source.downloads)}</span>
        </span>
        <span className="clip-bracket tl" />
        <span className="clip-bracket tr" />
        <span className="clip-bracket bl" />
        <span className="clip-bracket br" />
        <span className="clip-scrub" />
      </div>
      <p className="mt-2 truncate text-[13.5px] font-medium text-white/90 transition-colors group-hover:text-accent-200">{source.title}</p>
      <p className="mt-0.5 font-mono text-[10.5px] text-white/40">
        {category.people ? category.label : `${category.label} · ${source.year}`}
      </p>
    </Link>
  );
}

export function TrackRow({ track, title, meta, href, sources, ranked }: {
  track: string;
  title: string;
  meta?: string;
  href?: string;
  sources: Source[];
  ranked?: boolean;
}) {
  return (
    <section>
      <TrackHeading track={track} title={title} meta={meta} href={href} />
      <div className="no-scrollbar rail-pad mt-4 flex snap-x gap-3 overflow-x-auto pb-2 sm:gap-4">
        {sources.map((s, i) => (
          <ClipCard key={s.slug} source={s} index={i} rank={ranked ? i + 1 : undefined} />
        ))}
      </div>
    </section>
  );
}

/* ---------------- Project bins: categories + assets as a file browser ---------------- */

export function ProjectBins() {
  const assets = [
    ...resources.map((r) => ({ key: r.id, label: r.label, href: r.href, count: r.count, unit: "files", icon: <ResourceIcon id={r.id} className="size-4" /> })),
    { key: "pictures", label: "Pictures", href: "/lab/a#bins", count: 220, unit: "stills", icon: <ImageIcon className="size-4" /> },
    { key: "tutorials", label: "Tutorials", href: "/lab/a#bins", count: 36, unit: "videos", icon: <PlayCircle className="size-4" /> },
  ];

  return (
    <section id="bins" className="shell scroll-mt-20">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="suite-panel overflow-hidden">
          <div className="suite-panel-head">
            <FolderOpen className="size-3.5 text-accent-300" />
            <span className="text-white/70">Project bins</span>
            <span className="ml-auto">{categories.length} folders</span>
          </div>
          <div className="grid grid-cols-[1fr_auto_auto] gap-x-6 px-4 py-2 font-mono text-[10px] tracking-[0.12em] text-white/30 uppercase sm:grid-cols-[1fr_70px_70px_90px]">
            <span>Name</span>
            <span className="text-right">Titles</span>
            <span className="text-right">Packs</span>
            <span className="hidden text-right sm:block">Updated</span>
          </div>
          <ul className="pb-1.5 sm:columns-1">
            {categories.map((c, i) => (
              <li key={c.id}>
                <Link
                  href={c.href}
                  className="group grid grid-cols-[1fr_auto_auto] items-center gap-x-6 border-t border-white/[0.04] px-4 py-2.5 transition-colors hover:bg-white/[0.03] sm:grid-cols-[1fr_70px_70px_90px]"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <Folder className="size-4 shrink-0 text-white/30 transition-colors group-hover:hidden" />
                    <FolderOpen className="hidden size-4 shrink-0 text-accent-400 group-hover:block" />
                    <CategoryIcon id={c.id} className="size-3.5 shrink-0 text-white/45" />
                    <span className="truncate text-[13.5px] text-white/85 group-hover:text-white">{c.plural}</span>
                  </span>
                  <span className="text-right font-mono text-[12px] text-white/55">{c.titles}</span>
                  <span className="text-right font-mono text-[12px] text-white/55">{formatCount(c.packs)}</span>
                  <span className="hidden text-right font-mono text-[11px] text-white/35 sm:block">{["2h", "5h", "1d", "1d", "2d", "3d", "3d", "4d", "5d", "6d"][i]} ago</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="suite-panel overflow-hidden">
          <div className="suite-panel-head">
            <FolderOpen className="size-3.5 text-teal-300" />
            <span className="text-white/70">Assets</span>
            <span className="ml-auto">For your edit</span>
          </div>
          <ul className="grid grid-cols-2 gap-2 p-2">
            {assets.map((a) => (
              <li key={a.key}>
                <Link
                  href={a.href}
                  className="group flex h-full flex-col justify-between gap-6 rounded-md border border-white/[0.06] bg-white/[0.015] p-3 transition-colors hover:border-teal-300/30 hover:bg-white/[0.03]"
                >
                  <span className="grid size-8 place-items-center rounded-md bg-teal-300/10 text-teal-200">{a.icon}</span>
                  <span>
                    <span className="block text-[13.5px] font-medium text-white/90">{a.label}</span>
                    <span className="block font-mono text-[10.5px] text-white/40">{a.count} {a.unit}</span>
                  </span>
                </Link>
              </li>
            ))}
            <li className="flex items-center rounded-md border border-dashed border-white/10 p-3 text-[12px] leading-snug text-white/40">
              Pictures and Tutorials are coming in the redesign.
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Recent imports: latest packs as a log ---------------- */

export function RecentImports({ packs }: { packs: Pack[] }) {
  return (
    <section className="shell">
      <div className="suite-panel overflow-hidden">
        <div className="suite-panel-head">
          <span className="text-accent-300">Import log</span>
          <span>Latest packs</span>
          <Link href="/packs" className="ml-auto normal-case tracking-normal text-white/50 hover:text-accent-300">
            All packs →
          </Link>
        </div>
        <ul>
          {packs.map((p) => {
            const source = getSource(p.sourceSlug);
            return (
              <li key={p.id} className="border-t border-white/[0.04] first:border-t-0">
                <Link href={`/pack/${p.id}`} className="group flex items-center gap-3 px-3 py-2 transition-colors hover:bg-white/[0.03] sm:gap-4 sm:px-4">
                  <span className="hidden w-14 shrink-0 font-mono text-[11px] text-white/35 sm:block">{p.ago}</span>
                  <span className="img-skeleton relative aspect-video w-20 shrink-0 overflow-hidden rounded-[4px] bg-ink-800 sm:w-24">
                    <Image src={p.thumb} alt="" fill sizes="96px" className="object-cover" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-medium text-white/90 group-hover:text-white">{p.character}</span>
                    <span className="block truncate text-[12px] text-white/45">{source.title}</span>
                  </span>
                  <span className="hidden w-24 font-mono text-[11px] text-white/55 md:block">{p.type === "scenepack" ? "Scenepack" : "Clip pack"}</span>
                  <span className="hidden w-14 font-mono text-[11px] text-accent-300 sm:block">{p.quality}</span>
                  <span className="hidden w-16 text-right font-mono text-[11px] text-white/45 lg:block">{p.clips ? `${p.clips} clips` : `${p.fps} fps`}</span>
                  <span className="hidden w-16 text-right font-mono text-[11px] text-white/45 lg:block">{p.sizeGb} GB</span>
                  <ArrowUpRight className="size-4 shrink-0 text-white/25 transition-colors group-hover:text-accent-300" />
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/* ---------------- Render queue: requests ---------------- */

const progressFor = (r: PackRequest, i: number) => (r.status === "done" ? 100 : r.status === "in-progress" ? 40 + ((i * 17) % 45) : 0);

export function RenderQueue({ requests }: { requests: PackRequest[] }) {
  return (
    <section className="shell">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <div className="suite-panel flex flex-col justify-between gap-8 p-6 sm:p-8">
          <div>
            <p className="font-mono text-[10.5px] tracking-[0.2em] text-accent-300 uppercase">Render queue</p>
            <h2 className="mt-3 font-display text-3xl leading-[1] font-extrabold tracking-[-0.03em]">
              Missing a character?<br />Put it in the queue.
            </h2>
            <p className="mt-3 max-w-sm text-sm text-white/55">
              Tell us the title and character. The most wanted ones get cut first, and you can follow the progress here.
            </p>
          </div>
          <Link
            href="/request"
            className="inline-flex h-10 w-fit items-center gap-2 rounded-md bg-accent-400 px-4 text-[13px] font-semibold text-on-accent transition-colors hover:bg-accent-300"
          >
            <Plus className="size-4" /> Add to queue
          </Link>
        </div>
        <div className="suite-panel overflow-hidden">
          <div className="suite-panel-head">
            <span>Job</span>
            <span className="ml-auto">Status</span>
          </div>
          <ul>
            {requests.map((r, i) => {
              const pct = progressFor(r, i);
              return (
                <li key={r.id} className="flex items-center gap-4 border-t border-white/[0.04] px-4 py-3 first:border-t-0">
                  <span className="flex w-10 shrink-0 flex-col items-center font-mono text-[11px] text-white/55">
                    <ChevronUp className="size-3.5 text-white/35" />
                    {r.votes}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] text-white/90">{r.title}</span>
                    <span className="mt-1.5 flex items-center gap-3">
                      <span className="relative h-1 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                        <span
                          className={cn("absolute inset-y-0 left-0 rounded-full", r.status === "in-progress" ? "suite-stripes" : "bg-accent-400")}
                          style={{ width: `${pct}%` }}
                        />
                      </span>
                      <span className="w-20 shrink-0 text-right font-mono text-[10.5px] text-white/45">
                        {r.status === "done" ? (
                          <span className="inline-flex items-center gap-1 text-accent-300"><Check className="size-3" /> Rendered</span>
                        ) : r.status === "in-progress" ? (
                          `${pct}%`
                        ) : (
                          "Queued"
                        )}
                      </span>
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Footer + status bar ---------------- */

export function SuiteFooter() {
  return (
    <footer className="mt-20 border-t border-white/[0.07] bg-[#0a0b0b]">
      <div className="shell grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-[13px] text-white/45">Free scenepacks and clip packs for editors. Cut clean, sorted by character.</p>
        </div>
        {[
          { title: "Library", links: [["Anime", "/anime"], ["Movies", "/movies"], ["TV Series", "/series"], ["Games", "/games"]] },
          { title: "Assets", links: [["Music", "/music"], ["SFX", "/sfx"], ["Voice lines", "/voice-lines"], ["Tutorials", "/lab/a#bins"]] },
          { title: "Community", links: [["Requests", "/request"], ["Discord", "#"], ["Instagram", "https://www.instagram.com/l4scenepacks/"], ["Support", "mailto:support@l4packs.com"]] },
        ].map((col) => (
          <div key={col.title}>
            <p className="font-mono text-[10.5px] tracking-[0.16em] text-white/35 uppercase">{col.title}</p>
            <ul className="mt-3 space-y-2">
              {col.links.map(([label, href]) => (
                <li key={label}>
                  <Link href={href} className="text-[13px] text-white/60 transition-colors hover:text-white">{label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {/* Status bar */}
      <div className="border-t border-white/[0.06] bg-[#080909] pb-16 sm:pb-0">
        <div className="shell flex h-9 items-center gap-5 overflow-x-auto font-mono text-[10.5px] whitespace-nowrap text-white/40">
          <span className="flex items-center gap-1.5 text-accent-300">
            <span className="suite-dot size-1.5 rounded-full bg-accent-400" /> Online
          </span>
          <span>{formatCount(siteStats.titles)} titles</span>
          <span>{formatCount(siteStats.packs)} packs</span>
          <span>{siteStats.downloads} downloads</span>
          <span className="ml-auto flex items-center gap-3">
            <DiscordIcon className="size-3.5" />
            <InstagramIcon className="size-3.5" />
            <span>© 2026 L4PACKS · Metadata: TMDB</span>
          </span>
        </div>
      </div>
    </footer>
  );
}
