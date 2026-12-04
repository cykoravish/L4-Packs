"use client";

import Image from "next/image";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { ArrowUpRight, Clock, Film, Flame, MessageSquarePlus, Scissors, Search, Wrench } from "lucide-react";
import { categories, sourcesByCategory, type CategoryId } from "@/lib/mock-data";
import { resources, type ResourceId } from "@/lib/mock-resources";
import { CategoryIcon, ResourceIcon } from "@/components/ui/category-icon";
import { SectionHeading } from "@/components/ui/section-heading";
import { cn, formatCount, openSearch } from "@/lib/utils";

const resourceNotes: Record<ResourceId, string> = {
  "voice-lines": "lines",
  music: "tracks",
  sfx: "sounds",
  pictures: "pictures",
};

/** In resources ke pill mein chhota equalizer naachta hai */
const audioResources = new Set<ResourceId>(["voice-lines", "music", "sfx"]);

const shortcuts = [
  { label: "Scenepacks", note: "Full scenes", href: "/packs?type=scenepack", icon: Film },
  { label: "Clip packs", note: "Short cuts", href: "/packs?type=clippack", icon: Scissors },
  { label: "Trending", note: "This week", href: "/trending", icon: Flame },
  { label: "New", note: "Just dropped", href: "/new", icon: Clock },
  { label: "Request", note: "Ask for a pack", href: "/request", icon: MessageSquarePlus },
];

/** Har category ke 3 sabse zyada download hone wale titles ke posters (tile ka pankha) */
const fanPosters = Object.fromEntries(
  categories.map((c) => [
    c.id,
    [...sourcesByCategory(c.id)]
      .sort((a, b) => b.downloads - a.downloads)
      .slice(0, 3)
      .map((s) => s.poster),
  ]),
) as Record<CategoryId, string[]>;

type BrowseProps = {
  /** Is category / resource ka tile highlight hoga */
  active?: CategoryId | ResourceId | "tools";
  /** Homepage pe heading + search; baaki pages pe sirf tiles */
  heading?: boolean;
};

/**
 * "Browse" block (client feedback 1 Dec: editpacks jaisa na lage, apna style ho).
 * Row 1 = categories: har tile mein us category ke 3 posters taash ki tarah fanned, hover pe pankha khulta hai.
 * Row 2 = resources, Tools aur shortcuts: pills (audio wale pills mein chhota equalizer).
 * Phone pe har row side mein scroll hoti hai; md se grid ban jaati hai.
 */
export function Browse({ active, heading = true }: BrowseProps) {
  return (
    <section id="browse" aria-label={heading ? undefined : "Browse categories"} className="scroll-mt-24">
      {heading && (
        <div className="shell mb-6">
          <SectionHeading
            title="Browse"
            actions={
              <button
                type="button"
                onClick={() => openSearch()}
                className="group flex h-10 w-full items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.03] pr-1.5 pl-4 text-left transition-colors duration-300 hover:border-white/20 hover:bg-white/[0.05] max-sm:mt-3 sm:w-80 lg:w-96"
                aria-label="Search scenepacks, characters and titles"
              >
                <Search className="size-4 shrink-0 text-white/50" />
                <span className="flex-1 truncate text-[13.5px] text-white/45">Search a character or title…</span>
                <kbd className="hidden rounded-md border border-white/10 bg-white/[0.05] px-1.5 py-0.5 font-mono text-[10px] text-white/45 sm:block">
                  Ctrl K
                </kbd>
              </button>
            }
          />
        </div>
      )}

      <div className="space-y-6 sm:space-y-7">
        <div>
          <RowLabel>Categories</RowLabel>
          <div
            role="list"
            aria-label="Categories"
            className="no-scrollbar rail-pad flex snap-x gap-3 overflow-x-auto py-1 md:grid md:grid-cols-5 md:overflow-visible 2xl:grid-cols-10"
          >
            {categories.map((c) => (
              <CategoryTile
                key={c.id}
                href={c.href}
                label={c.plural}
                note={`${c.titles} titles`}
                posters={fanPosters[c.id]}
                people={c.people}
                active={c.id === active}
                icon={<CategoryIcon id={c.id} className="size-4" />}
              />
            ))}
          </div>
        </div>

        <div>
          <RowLabel>Resources & shortcuts</RowLabel>
          <div
            role="list"
            aria-label="Resources and shortcuts"
            className="no-scrollbar rail-pad flex snap-x gap-3 overflow-x-auto py-1 md:grid md:grid-cols-5 md:overflow-visible"
          >
            {resources.map((r) => (
              <Pill
                key={r.id}
                href={r.href}
                label={r.label}
                note={`${formatCount(r.count)} ${resourceNotes[r.id]}`}
                active={r.id === active}
                eq={audioResources.has(r.id)}
                icon={<ResourceIcon id={r.id} className="size-[18px]" />}
              />
            ))}
            <Pill href="/tools" label="Tools" note="Coming soon" muted active={active === "tools"} icon={<Wrench className="size-[18px]" />} />
            {shortcuts.map((s) => (
              <Pill key={s.label} href={s.href} label={s.label} note={s.note} icon={<s.icon className="size-[18px]" />} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function RowLabel({ children }: { children: React.ReactNode }) {
  return <p className="shell mb-2.5 font-mono text-[10px] tracking-[0.18em] text-white/35 uppercase">{children}</p>;
}

function CategoryTile({
  href,
  label,
  note,
  posters,
  people,
  active,
  icon,
}: {
  href: string;
  label: string;
  note: string;
  posters: string[];
  people?: boolean;
  active?: boolean;
  icon: React.ReactNode;
}) {
  // beech wala poster sabse upar: order [left, right, center] taaki center last mein paint ho
  const fan = [
    { src: posters[1], i: -1 },
    { src: posters[2], i: 1 },
    { src: posters[0], i: 0 },
  ].filter((p) => p.src);

  return (
    <div role="listitem" className="shrink-0 snap-start">
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "browse-tile group/tile relative flex h-[184px] w-[150px] flex-col overflow-hidden rounded-[22px] border outline-none md:w-full",
          "bg-[linear-gradient(180deg,rgb(255_255_255/0.055),rgb(255_255_255/0.012))]",
          "transition-[border-color,box-shadow,translate] duration-500 ease-(--ease-out-expo)",
          "hover:-translate-y-1 focus-visible:ring-2 focus-visible:ring-accent-400 active:translate-y-0",
          active
            ? "border-accent-400/45 shadow-[0_18px_40px_-22px_rgb(195_239_46/0.45)]"
            : "border-white/[0.08] hover:border-white/20 hover:shadow-[0_22px_40px_-24px_rgb(0_0_0/0.95)]",
        )}
      >
        {/* neeche se lime roshni, hover / active pe */}
        <span
          aria-hidden
          className={cn(
            "absolute -bottom-20 left-1/2 h-36 w-[130%] -translate-x-1/2 rounded-full bg-accent-400/20 blur-2xl transition-opacity duration-500",
            active ? "opacity-100" : "opacity-0 group-hover/tile:opacity-100",
          )}
        />

        <div className="fan relative mx-3 mt-3.5 h-[92px] md:h-[100px]" aria-hidden>
          {fan.map((p) => (
            <span
              key={p.i}
              className={cn(
                "fan-card overflow-hidden rounded-lg bg-ink-800 shadow-[0_10px_24px_-8px_rgb(0_0_0/0.9)] ring-1 ring-white/15",
                p.i === 0 && "fan-card-center",
              )}
              style={{ "--i": p.i, "--d": Math.abs(p.i) } as React.CSSProperties}
            >
              <Image src={p.src} alt="" fill sizes="120px" quality={75} className={cn("object-cover", people && "object-top")} />
              {p.i !== 0 && <span className="absolute inset-0 bg-ink-950/35" />}
            </span>
          ))}
        </div>

        <div className="relative mt-auto flex items-center gap-2.5 p-3">
          <span
            className={cn(
              "grid size-8 shrink-0 place-items-center rounded-xl ring-1 transition-colors duration-300",
              active
                ? "bg-accent-400/15 text-accent-300 ring-accent-400/30"
                : "bg-white/[0.06] text-white/75 ring-white/10 group-hover/tile:text-accent-300",
            )}
          >
            {icon}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] leading-tight font-semibold text-white">{label}</span>
            <span className="mt-0.5 block truncate font-mono text-[10px] text-white/40">{note}</span>
          </span>
          <ArrowUpRight
            aria-hidden
            className="size-3.5 shrink-0 -translate-x-1 text-accent-300 opacity-0 transition-[opacity,translate] duration-300 group-hover/tile:translate-x-0 group-hover/tile:opacity-100 max-md:hidden"
          />
        </div>
      </Link>
    </div>
  );
}

function Pill({
  href,
  label,
  note,
  icon,
  muted,
  active,
  eq,
}: {
  href: string;
  label: string;
  note: string;
  icon: React.ReactNode;
  muted?: boolean;
  active?: boolean;
  eq?: boolean;
}) {
  return (
    <div role="listitem" className="shrink-0 snap-start">
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "browse-pill group/pill relative flex h-14 w-[200px] items-center gap-3 overflow-hidden rounded-2xl border pr-4 pl-2 outline-none md:w-full",
          "transition-[border-color,background-color,translate] duration-500 ease-(--ease-out-expo)",
          "hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-accent-400 active:translate-y-0",
          active
            ? "border-accent-400/45 bg-accent-400/[0.07]"
            : "border-white/[0.08] bg-white/[0.025] hover:border-white/20 hover:bg-white/[0.05]",
        )}
      >
        <span
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-xl ring-1 transition-[color,background-color,scale] duration-500 ease-(--ease-spring) group-hover/pill:scale-105",
            active
              ? "bg-accent-400/15 text-accent-300 ring-accent-400/30"
              : cn("bg-white/[0.05] ring-white/10 group-hover/pill:text-accent-300", muted ? "text-white/40" : "text-white/75"),
          )}
        >
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className={cn("block truncate text-[13.5px] leading-tight font-semibold", muted ? "text-white/55" : "text-white")}>
            {label}
          </span>
          <span className="mt-0.5 block truncate font-mono text-[10px] text-white/40">{note}</span>
        </span>
        {eq ? (
          <span aria-hidden className="eq-mini flex h-4 shrink-0 items-end gap-[2px]">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="w-[3px] rounded-full bg-accent-400/70" />
            ))}
          </span>
        ) : (
          <ArrowUpRight
            aria-hidden
            className="size-3.5 shrink-0 -translate-x-1 text-accent-300 opacity-0 transition-[opacity,translate] duration-300 group-hover/pill:translate-x-0 group-hover/pill:opacity-100"
          />
        )}
      </Link>
    </div>
  );
}
