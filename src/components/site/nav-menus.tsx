"use client";

import { shownCategories, useSiteData, useSocial } from "./site-data";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronDown, Search } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { CategoryIcon, ResourceIcon } from "@/components/ui/category-icon";
import { DiscordIcon } from "@/components/ui/brand-icons";
import { cn, formatCount, openSearch } from "@/lib/utils";
import { discoverLinks } from "./site-nav";

/**
 * Header ka dropdown: mouse pe hover se khulta hai (thoda delay, taaki guzarte hue na khule),
 * touch / keyboard pe click se. Bahar click, Esc, focus bahar jaana ya panel ka link → band.
 */
export function NavDropdown({
  label,
  active,
  align = "center",
  panelClassName,
  children,
}: {
  label: string;
  active?: boolean;
  /** start = panel trigger ki left edge se (bada panel screen se bahar na jaaye) */
  align?: "start" | "center";
  panelClassName?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);

  const later = (next: boolean, ms: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(next), ms);
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <div
      ref={ref}
      className="relative"
      onPointerEnter={(e) => e.pointerType === "mouse" && later(true, 70)}
      onPointerLeave={(e) => e.pointerType === "mouse" && later(false, 160)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOpen(false)}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          window.clearTimeout(timer.current);
          setOpen((o) => !o);
        }}
        className={cn(
          "flex h-9 items-center gap-1 rounded-full px-3 text-[13px] transition-colors hover:text-white",
          open || active ? "bg-white/[0.08] text-white" : "text-white/65",
        )}
      >
        {label}
        <ChevronDown className={cn("size-3.5 opacity-60 transition-transform duration-300", open && "rotate-180")} />
      </button>
      {/* pt-3 = trigger aur panel ke beech hover ka pul, mouse beech mein gire toh band na ho */}
      <div
        onClick={(e) => (e.target as Element).closest("a") && setOpen(false)}
        className={cn(
          "absolute top-full z-50 pt-3 transition-[opacity,translate,visibility] duration-300 ease-(--ease-out-expo)",
          align === "start" ? "-left-2" : "left-1/2 -translate-x-1/2",
          open ? "visible translate-y-0 opacity-100" : "invisible -translate-y-1 opacity-0",
        )}
      >
        <div className={cn("cfm-panel glass-strong overflow-hidden rounded-2xl", panelClassName)}>{children}</div>
      </div>
    </div>
  );
}

/** Browse: 10 categories (2 columns) + Discover links + neeche search / Discord / request ki patti */
export function BrowsePanel() {
  const categories = shownCategories(useSiteData());
  const { discordLink } = useSocial();
  return (
    <div className="w-[min(760px,calc(100vw-48px))]">
      <div className="grid grid-cols-[minmax(0,1fr)_224px]">
        <div className="p-3">
          <p className="eyebrow px-2 pt-1 pb-2 text-[10px] text-white/40">Categories</p>
          <ul className="grid grid-cols-2 gap-0.5">
            {categories.map((c) => (
              <li key={c.id}>
                <Link
                  href={c.href}
                  className="group/item flex items-center gap-3 rounded-xl px-2 py-1.5 transition-colors hover:bg-white/[0.05]"
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-white/65 transition-colors group-hover/item:border-accent-400/40 group-hover/item:text-accent-300">
                    <CategoryIcon id={c.id} className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[13.5px] text-white/85 group-hover/item:text-white">
                    {c.plural}
                  </span>
                  <span className="font-mono text-[10.5px] text-white/35">{formatCount(c.packs)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="border-l border-white/[0.07] bg-white/[0.015] p-3">
          <p className="eyebrow px-2 pt-1 pb-2 text-[10px] text-white/40">Discover</p>
          <ul className="space-y-0.5">
            {discoverLinks.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="block rounded-xl px-2 py-2 transition-colors hover:bg-white/[0.05]">
                  <span className="block text-[13.5px] text-white/85">{l.label}</span>
                  <span className="block text-[11.5px] text-white/40">{l.note}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="flex items-center gap-3 border-t border-white/[0.07] bg-black/20 px-5 py-3 text-[12.5px]">
        <button
          type="button"
          onClick={() => openSearch()}
          className="flex items-center gap-2 text-white/55 transition-colors hover:text-white"
        >
          <Search className="size-3.5" />
          Looking for one character? Search by name
          <kbd className="rounded-md border border-white/10 bg-white/[0.05] px-1.5 py-0.5 font-mono text-[10px] text-white/50">
            Ctrl K
          </kbd>
        </button>
        <Link
          href={discordLink.href}
          {...(discordLink.external ? { target: "_blank", rel: "noreferrer" } : {})}
          className="ml-auto flex items-center gap-1.5 text-white/55 transition-colors hover:text-white"
        >
          <DiscordIcon className="size-3.5" />
          Discord
        </Link>
        <Link href="/request" className="group/req ml-3 flex items-center gap-1.5 font-medium text-accent-300 hover:text-accent-200">
          Request a pack
          <ArrowRight className="size-3.5 transition-transform group-hover/req:translate-x-0.5" />
        </Link>
      </div>
    </div>
  );
}

/** Creator Kit: 6 kits, ek line ka description + file count */
export function KitPanel() {
  const { kits: resources } = useSiteData();
  return (
    <div className="w-[440px]">
      <ul className="space-y-0.5 p-2">
        {resources.map((r) => (
          <li key={r.id}>
            <Link
              href={r.href}
              className="group/item flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors hover:bg-white/[0.05]"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-white/65 transition-colors group-hover/item:border-accent-400/40 group-hover/item:text-accent-300">
                <ResourceIcon id={r.id} className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="text-[13.5px] text-white/85 group-hover/item:text-white">{r.label}</span>
                  <span className="font-mono text-[10.5px] text-white/35">{formatCount(r.count)}</span>
                </span>
                <span className="block truncate text-[11.5px] text-white/40">{r.description}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <Link
        href="/resources"
        className="group/all flex items-center justify-between border-t border-white/[0.07] bg-black/20 px-5 py-3 text-[12.5px] text-white/55 transition-colors hover:text-white"
      >
        Everything in the Creator Kit
        <ArrowRight className="size-3.5 transition-transform group-hover/all:translate-x-0.5" />
      </Link>
    </div>
  );
}
