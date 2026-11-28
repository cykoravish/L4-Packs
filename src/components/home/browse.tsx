"use client";

import Link from "next/link";
import { Clock, Film, Flame, MessageSquarePlus, Scissors, Search, Wrench } from "lucide-react";
import { categories, type CategoryId } from "@/lib/mock-data";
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

const shortcuts = [
  { label: "Scenepacks", note: "Full scenes", href: "/packs?type=scenepack", icon: Film },
  { label: "Clip packs", note: "Short cuts", href: "/packs?type=clippack", icon: Scissors },
  { label: "Trending", note: "This week", href: "/trending", icon: Flame },
  { label: "New", note: "Just dropped", href: "/new", icon: Clock },
  { label: "Request", note: "Ask for a pack", href: "/request", icon: MessageSquarePlus },
];

type BrowseProps = {
  /** Is category / resource ka tile highlight hoga */
  active?: CategoryId | ResourceId | "tools";
  /** Homepage pe heading + search; baaki pages pe sirf tiles */
  heading?: boolean;
};

/**
 * "Browse" block: row 1 = saari categories (rounded squares), row 2 = resources, Tools aur
 * shortcuts (circles). Homepage, category pages aur resources hub sab yahi use karte hain.
 * Phone pe har row side mein scroll hoti hai; lg se upar har row poori width ka 10-column grid hai.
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

      <div className="space-y-5 sm:space-y-6">
        <TileRow label="Categories">
          {categories.map((c) => (
            <Tile key={c.id} href={c.href} label={c.plural} note={`${c.titles} titles`} active={c.id === active}>
              <CategoryIcon id={c.id} className="size-[22px] sm:size-6" />
            </Tile>
          ))}
        </TileRow>

        <TileRow label="Resources and shortcuts">
          {resources.map((r) => (
            <Tile
              key={r.id}
              round
              href={r.href}
              label={r.label}
              note={`${formatCount(r.count)} ${resourceNotes[r.id]}`}
              active={r.id === active}
            >
              <ResourceIcon id={r.id} className="size-[22px] sm:size-6" />
            </Tile>
          ))}
          <Tile round href="/tools" label="Tools" note="Soon" muted active={active === "tools"}>
            <Wrench className="size-[22px] sm:size-6" />
          </Tile>
          {shortcuts.map((s) => (
            <Tile key={s.label} round href={s.href} label={s.label} note={s.note}>
              <s.icon className="size-[22px] sm:size-6" />
            </Tile>
          ))}
        </TileRow>
      </div>
    </section>
  );
}

function TileRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div
      role="list"
      aria-label={label}
      className="no-scrollbar rail-pad flex snap-x gap-3 overflow-x-auto pt-1 pb-1 sm:gap-4 lg:grid lg:grid-cols-10 lg:gap-x-3 lg:overflow-visible"
    >
      {children}
    </div>
  );
}

function Tile({
  href,
  label,
  note,
  muted,
  active,
  round,
  children,
}: {
  href: string;
  label: string;
  note: string;
  muted?: boolean;
  active?: boolean;
  round?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div role="listitem" className="shrink-0 snap-start lg:flex lg:justify-center">
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className="group/tile flex w-[78px] flex-col items-center gap-2.5 outline-none sm:w-[90px] lg:w-full lg:max-w-[112px]"
      >
        <span
          className={cn(
            "relative grid aspect-square w-full place-items-center overflow-hidden border",
            round ? "rounded-full" : "rounded-[22px]",
            "transition-[transform,border-color,background-color,color,box-shadow] duration-500 ease-(--ease-out-expo)",
            "group-hover/tile:-translate-y-1 group-active/tile:translate-y-0 group-active/tile:scale-[0.96]",
            "group-focus-visible/tile:ring-2 group-focus-visible/tile:ring-accent-400",
            active
              ? "border-accent-400/50 bg-accent-400/10 text-accent-300 shadow-[0_10px_30px_-12px_rgb(195_239_46/0.35)]"
              : cn(
                  "border-white/[0.08] bg-white/[0.03]",
                  "group-hover/tile:border-accent-400/35 group-hover/tile:bg-white/[0.06] group-hover/tile:text-accent-300",
                  "group-hover/tile:shadow-[0_14px_30px_-14px_rgb(0_0_0/0.9),0_0_0_1px_rgb(195_239_46/0.06)]",
                  muted ? "text-white/40" : "text-white/80",
                ),
          )}
        >
          {/* hover pe tile ke neeche se halki roshni upar aati hai */}
          <span
            aria-hidden
            className="absolute inset-x-0 -bottom-1/2 h-full bg-[radial-gradient(closest-side,rgb(195_239_46/0.16),transparent)] opacity-0 transition-opacity duration-500 group-hover/tile:opacity-100"
          />
          <span className="relative transition-transform duration-500 ease-(--ease-spring) group-hover/tile:-translate-y-0.5 group-hover/tile:scale-110">
            {children}
          </span>
        </span>
        <span className="text-center">
          <span
            className={cn(
              "block text-[12.5px] leading-tight font-medium transition-colors group-hover/tile:text-white sm:text-[13px]",
              active ? "text-white" : "text-white/85",
            )}
          >
            {label}
          </span>
          <span className="mt-0.5 block font-mono text-[10px] text-white/35">{note}</span>
        </span>
      </Link>
    </div>
  );
}
