"use client";

import Link from "next/link";
import { Clock, Film, Flame, MessageSquarePlus, Scissors, Search, Wrench } from "lucide-react";
import { categories, type CategoryId } from "@/lib/mock-data";
import { CategoryIcon } from "@/components/ui/category-icon";
import { SectionHeading } from "@/components/ui/section-heading";
import { cn, openSearch } from "@/lib/utils";

const quickLinks = [
  { label: "Scenepacks", note: "Full scenes", href: "/packs?type=scenepack", icon: Film },
  { label: "Clip packs", note: "Short cuts", href: "/packs?type=clippack", icon: Scissors },
  { label: "Trending", note: "This week", href: "/trending", icon: Flame },
  { label: "New", note: "Just dropped", href: "/new", icon: Clock },
  { label: "Request", note: "Ask for a pack", href: "/request", icon: MessageSquarePlus },
  { label: "Tools", note: "Soon", href: "/tools", icon: Wrench, soon: true },
];

type BrowseProps = {
  /** Highlights this category's tile (category pages) */
  active?: CategoryId;
  /** The homepage shows a heading + search; category pages show just the tiles */
  heading?: boolean;
};

/**
 * "Browse" block like editpacks: one row of icon tiles — the four categories first,
 * then quick links. Shared by the homepage and every category page.
 */
export function Browse({ active, heading = true }: BrowseProps) {
  return (
    <section id="browse" aria-label={heading ? undefined : "Browse categories"} className="scroll-mt-24">
      {heading && (
        <div className="shell mb-5">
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

      <div className="no-scrollbar rail-pad flex snap-x gap-3 overflow-x-auto pb-1 sm:gap-4 xl:justify-between">
        {categories.map((c) => (
          <Tile key={c.id} href={c.href} label={c.plural} note={`${c.titles} titles`} active={c.id === active}>
            <CategoryIcon id={c.id} className="size-6" />
          </Tile>
        ))}

        <span aria-hidden className="mx-1 my-3 w-px shrink-0 self-stretch bg-white/[0.07] max-sm:hidden" />

        {quickLinks.map((l) => (
          <Tile key={l.label} href={l.href} label={l.label} note={l.note} muted={l.soon}>
            <l.icon className="size-6" />
          </Tile>
        ))}
      </div>
    </section>
  );
}

function Tile({
  href,
  label,
  note,
  muted,
  active,
  children,
}: {
  href: string;
  label: string;
  note: string;
  muted?: boolean;
  active?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className="group flex w-[84px] shrink-0 snap-start flex-col items-center gap-2.5 outline-none sm:w-[96px] lg:w-[104px]"
    >
      <span
        className={cn(
          "grid aspect-square w-full place-items-center rounded-[22px] border transition-colors duration-300",
          "group-focus-visible:ring-2 group-focus-visible:ring-accent-400",
          active
            ? "border-accent-400/50 bg-accent-400/10 text-accent-300"
            : cn(
                "border-white/[0.08] bg-white/[0.03] group-hover:border-white/20 group-hover:bg-white/[0.06] group-hover:text-accent-300",
                muted ? "text-white/40" : "text-white/80",
              ),
        )}
      >
        {children}
      </span>
      <span className="text-center">
        <span
          className={cn(
            "block text-[13px] leading-tight font-medium group-hover:text-white",
            active ? "text-white" : "text-white/85",
          )}
        >
          {label}
        </span>
        <span className="mt-0.5 block font-mono text-[10px] text-white/35">{note}</span>
      </span>
    </Link>
  );
}
