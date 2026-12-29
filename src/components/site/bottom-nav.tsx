"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronRight, Compass, House, LayoutGrid, Menu, Search } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { CategoryIcon } from "@/components/ui/category-icon";
import { DiscordIcon } from "@/components/ui/brand-icons";
import { cn, countOf, openSearch } from "@/lib/utils";
import { PerfToggle } from "./perf-mode";
import { shownCategories, useSiteData, useSocial } from "./site-data";
import { companyLinks, discoverLinks, inAudios, inBrowse, inKit, legalLinks, moreLinks, type NavLink } from "./site-nav";
import { SocialLinks } from "./social-links";

type Sheet = "browse" | "more";

/**
 * Phone / tablet ka menu (client, 27 Dec §03 + §21): neeche Home, Browse, Search, Creator Kit, More. lg se upar nahi.
 * Browse aur More ek sheet kholte hain jo bar ke upar tak aati hai. Bar ki unchai `--bottom-nav` (site.css) mein hai:
 * audio player, download dock aur clip bar usi ke upar baithte hain. Keyboard khula ho toh bar chhup jaati hai (CSS).
 */
export function BottomNav() {
  const pathname = usePathname();
  const nav = useSiteData();
  const [open, setOpen] = useState<Sheet | null>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    sheet.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(null);
      opener.current?.focus();
    };
    const wide = window.matchMedia("(min-width: 1024px)");
    const onWide = () => wide.matches && setOpen(null);
    document.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => {
      document.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
    };
  }, [open]);

  const toggle = (id: Sheet, button: HTMLButtonElement) => {
    opener.current = button;
    setOpen(open === id ? null : id);
  };
  const browse = inBrowse(pathname, nav.categories);
  const kit = inKit(pathname) || inAudios(pathname);
  const more = !browse && !kit && pathname !== "/" && pathname !== "/search";
  // Sheet khuli ho toh sirf uska button jalta hai
  const on = (id: string, here: boolean) => (open ? open === id : here);

  return (
    <div className="lg:hidden">
      {open && (
        <>
          <button type="button" tabIndex={-1} aria-label="Close menu" onClick={() => setOpen(null)} className="cfm-scrim fixed inset-0 z-[51] bg-black/70" />
          <div
            ref={sheet}
            role="dialog"
            aria-label={open === "browse" ? "Browse" : "More"}
            tabIndex={-1}
            onClick={(e) => (e.target as Element).closest("a") && setOpen(null)}
            className="cfm-sheet fixed inset-x-0 bottom-(--bottom-nav) z-[52] max-h-[calc(100dvh-var(--bottom-nav)-3rem)] overflow-y-auto overscroll-contain rounded-t-3xl border-t border-white/12 bg-[#101112] outline-none"
          >
            <div className="mx-auto max-w-2xl space-y-6 px-4 pt-5 pb-6">{open === "browse" ? <BrowseSheet pathname={pathname} /> : <MoreSheet pathname={pathname} />}</div>
          </div>
        </>
      )}

      <nav aria-label="Main" style={{ viewTransitionName: "site-nav" }} className="cfn-bar fixed inset-x-0 bottom-0 z-[53] border-t border-white/10 bg-[#0c0d0e]">
        <div className="mx-auto grid h-[60px] max-w-xl grid-cols-5">
          <Link href="/" onClick={() => setOpen(null)} aria-current={pathname === "/" ? "page" : undefined} className={tab(on("home", pathname === "/"))}>
            <House className="size-5" /> Home
          </Link>
          <button type="button" aria-expanded={open === "browse"} onClick={(e) => toggle("browse", e.currentTarget)} className={tab(on("browse", browse))}>
            <Compass className="size-5" /> Browse
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(null);
              openSearch();
            }}
            className={tab(on("search", pathname === "/search"))}
          >
            <span className="-mt-1 grid size-9 place-items-center rounded-full bg-accent-400 text-on-accent">
              <Search className="size-[18px]" strokeWidth={2.4} />
            </span>
            <span className="-mt-0.5">Search</span>
          </button>
          <Link href="/resources" onClick={() => setOpen(null)} aria-current={pathname === "/resources" ? "page" : undefined} className={tab(on("kit", kit))}>
            <LayoutGrid className="size-5" /> Creator Kit
          </Link>
          <button type="button" aria-expanded={open === "more"} onClick={(e) => toggle("more", e.currentTarget)} className={tab(on("more", more))}>
            <Menu className="size-5" /> More
          </button>
        </div>
      </nav>
    </div>
  );
}

const tab = (on: boolean) =>
  cn("flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors", on ? "text-accent-300" : "text-white/60 active:text-white");

function BrowseSheet({ pathname }: { pathname: string }) {
  const categories = shownCategories(useSiteData());
  return (
    <>
      <Section title="Categories">
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {categories.map((c) => (
            <li key={c.id}>
              <Link
                href={c.href}
                aria-current={pathname === c.href ? "page" : undefined}
                className={cn(
                  "flex h-14 items-center gap-3 rounded-2xl border px-3",
                  pathname === c.href ? "border-accent-400/50 bg-accent-400/10" : "border-white/[0.08] bg-white/[0.03]",
                )}
              >
                <CategoryIcon id={c.id} className="size-5 shrink-0 text-accent-300" />
                <span className="min-w-0">
                  <span className="block truncate text-[13.5px] font-medium text-white">{c.plural}</span>
                  <span className="block text-[11.5px] text-white/45">{c.packs ? countOf(c.packs, "pack") : "No packs yet"}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Discover">
        <Links links={discoverLinks} pathname={pathname} />
      </Section>
    </>
  );
}

function MoreSheet({ pathname }: { pathname: string }) {
  const { site } = useSiteData();
  const { discordLink } = useSocial();
  return (
    <>
      <Links links={moreLinks} pathname={pathname} />
      <div className="flex gap-2">
        <Link
          href={discordLink.href}
          {...(discordLink.external ? { target: "_blank", rel: "noreferrer" } : {})}
          className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#5865f2] text-[13.5px] font-semibold text-white"
        >
          <DiscordIcon className="size-4" />
          Join the Discord
        </Link>
        <SocialLinks social={site.social} className="size-11 shrink-0 rounded-xl border border-white/10 text-white/70" />
      </div>
      <PerfToggle className="w-full rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3" />
      <nav aria-label="About L4" className="flex flex-wrap gap-x-5 text-[13px] text-white/55">
        {[...companyLinks.filter((l) => l.href !== "/premium"), ...legalLinks].map((l) => (
          <Link key={l.href} href={l.href} className="flex min-h-9 items-center hover:text-white">
            {l.label}
          </Link>
        ))}
      </nav>
    </>
  );
}

function Links({ links, pathname }: { links: NavLink[]; pathname: string }) {
  return (
    <ul className="divide-y divide-white/[0.07] rounded-2xl border border-white/[0.08] bg-white/[0.03]">
      {links.map((l) => (
        <li key={l.href}>
          <Link href={l.href} aria-current={pathname === l.href ? "page" : undefined} className="flex min-h-14 items-center gap-3 px-4 py-2">
            <span className="min-w-0 flex-1">
              <span className={cn("block text-[14px] font-medium", pathname === l.href ? "text-accent-300" : "text-white")}>{l.label}</span>
              {l.note && <span className="block text-[12px] text-white/45">{l.note}</span>}
            </span>
            <ChevronRight className="size-4 text-white/35" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2.5 text-[13px] font-medium text-white/55">{title}</h2>
      {children}
    </section>
  );
}
