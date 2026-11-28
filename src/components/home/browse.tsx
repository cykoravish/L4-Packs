"use client";

import Link from "next/link";
import { Clock, Film, Flame, MessageSquarePlus, Scissors, Search, Wrench } from "lucide-react";
import { categories } from "@/lib/mock-data";
import { CategoryIcon } from "@/components/ui/category-icon";
import { SectionHeading } from "@/components/ui/section-heading";
import { openSearch } from "@/lib/utils";

const quickLinks = [
  { label: "Scenepacks", note: "Full scenes", href: "/scenepacks", icon: Film },
  { label: "Clip packs", note: "Short cuts", href: "/clip-packs", icon: Scissors },
  { label: "Trending", note: "This week", href: "#trending", icon: Flame },
  { label: "New", note: "Just dropped", href: "#new", icon: Clock },
  { label: "Request", note: "Ask for a pack", href: "#request", icon: MessageSquarePlus },
  { label: "Tools", note: "Soon", href: "#tools", icon: Wrench, soon: true },
];

/**
 * "Browse" block like editpacks: one row of icon tiles — the four categories first,
 * then quick links — with search on the right. Reusable on category pages later.
 */
export function Browse() {
  return (
    <section id="browse" className="scroll-mt-24">
      <div className="shell">
        <SectionHeading
          title="Browse"
          actions={
            <button
              type="button"
              onClick={() => openSearch()}
              className="group flex h-10 w-full items-center max-sm:mt-3 gap-2.5 rounded-full border border-white/10 bg-white/[0.03] pr-1.5 pl-4 text-left transition-colors duration-300 hover:border-white/20 hover:bg-white/[0.05] sm:w-80 lg:w-96"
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

      <div className="no-scrollbar rail-pad mt-5 flex snap-x gap-3 overflow-x-auto pb-1 sm:gap-4 xl:justify-between">
        {categories.map((c) => (
          <Tile key={c.id} href={c.href} label={c.plural} note={`${c.titles} titles`}>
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
  children,
}: {
  href: string;
  label: string;
  note: string;
  muted?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link href={href} className="group flex w-[84px] shrink-0 snap-start flex-col items-center gap-2.5 outline-none sm:w-[96px] lg:w-[104px]">
      <span
        className={
          "grid aspect-square w-full place-items-center rounded-[22px] border border-white/[0.08] bg-white/[0.03] transition-colors duration-300 " +
          "group-hover:border-white/20 group-hover:bg-white/[0.06] group-hover:text-accent-300 group-focus-visible:ring-2 group-focus-visible:ring-accent-400 " +
          (muted ? "text-white/40" : "text-white/80")
        }
      >
        {children}
      </span>
      <span className="text-center">
        <span className="block text-[13px] leading-tight font-medium text-white/85 group-hover:text-white">{label}</span>
        <span className="mt-0.5 block font-mono text-[10px] text-white/35">{note}</span>
      </span>
    </Link>
  );
}
