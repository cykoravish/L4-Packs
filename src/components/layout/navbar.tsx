"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronDown, Menu, MessageSquarePlus, Search, X } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { CategoryIcon } from "@/components/ui/category-icon";
import { DiscordIcon, InstagramIcon } from "@/components/ui/brand-icons";
import { categories } from "@/lib/mock-data";
import { cn, formatCount, openSearch } from "@/lib/utils";

const links = [
  { label: "Home", href: "/" },
  { label: "Trending", href: "/trending" },
  { label: "Latest", href: "/packs" },
];

export function Navbar() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const inBrowse = categories.some((c) => pathname === c.href) || pathname.startsWith("/source/");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.documentElement.style.overflow = menuOpen ? "hidden" : "";
  }, [menuOpen]);

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-[max(0.5rem,calc(var(--gutter)-0.75rem))] pt-3 sm:pt-4">
      <nav
        aria-label="Main"
        className={cn(
          "mx-auto flex h-14 max-w-(--shell-max) items-center justify-between gap-3 rounded-full border pr-1.5 pl-3 transition-all duration-500 ease-(--ease-out-expo)",
          scrolled
            ? "border-white/10 bg-ink-950/90 shadow-[0_12px_40px_-12px_rgb(0_0_0/0.9)] backdrop-blur-xl"
            : "border-white/[0.06] bg-ink-950/45 backdrop-blur-md",
        )}
      >
        <Logo />

        {/* Desktop links */}
        <ul className="hidden items-center gap-1 lg:flex">
          <li>
            <NavLink href="/" active={pathname === "/"}>
              Home
            </NavLink>
          </li>
          <li className="group/browse relative">
            <button
              type="button"
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-[13.5px] font-medium transition-colors hover:text-white",
                inBrowse ? "bg-white/[0.09] text-white ring-1 ring-white/10" : "text-white/70",
              )}
              aria-haspopup="true"
            >
              Browse
              <ChevronDown className="size-3.5 transition-transform duration-300 group-hover/browse:rotate-180 group-focus-within/browse:rotate-180" />
            </button>
            <BrowseMenu />
          </li>
          {links.slice(1).map((l) => (
            <li key={l.label}>
              <NavLink href={l.href} active={pathname === l.href}>
                {l.label}
              </NavLink>
            </li>
          ))}
          <li>
            <NavLink href="/tools" active={pathname === "/tools"}>
              Tools
              <span className="ml-1.5 rounded-full bg-accent-500/20 px-1.5 py-px font-mono text-[9px] font-semibold tracking-[0.14em] text-accent-200 ring-1 ring-accent-400/30">
                SOON
              </span>
            </NavLink>
          </li>
        </ul>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => openSearch()}
            className="group flex h-10 items-center gap-2 rounded-full px-3 text-white/70 transition-colors hover:text-white md:w-48 md:border md:border-white/10 md:bg-white/[0.04] md:pr-1.5 md:pl-3.5 md:hover:border-white/20 md:hover:bg-white/[0.07] xl:w-56"
            aria-label="Search"
          >
            <Search className="size-4" />
            <span className="hidden flex-1 truncate text-left text-[13px] whitespace-nowrap md:block">Search packs…</span>
            <kbd className="hidden rounded-md border border-white/10 bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-white/60 md:block">
              Ctrl K
            </kbd>
          </button>
          <Link
            href="/request"
            className="shine hidden h-10 items-center gap-2 rounded-full bg-accent-gradient px-4 text-[13px] font-semibold text-on-accent transition-transform active:scale-[0.97] sm:inline-flex"
          >
            <MessageSquarePlus className="size-3.5" />
            Request
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="grid size-10 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/[0.06] hover:text-white lg:hidden"
            aria-label="Open menu"
            aria-expanded={menuOpen}
          >
            <Menu className="size-5" />
          </button>
        </div>
      </nav>

      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </header>
  );
}

function NavLink({ href, active, children }: { href: string; active?: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative inline-flex items-center rounded-full px-3.5 py-1.5 text-[13.5px] font-medium transition-colors",
        active ? "bg-white/[0.09] text-white ring-1 ring-white/10" : "text-white/70 hover:text-white",
      )}
    >
      {children}
    </Link>
  );
}

function BrowseMenu() {
  return (
    <div className="invisible absolute top-full left-1/2 w-[470px] -translate-x-1/2 translate-y-2 pt-3 opacity-0 transition-all duration-300 ease-(--ease-out-expo) group-focus-within/browse:visible group-focus-within/browse:translate-y-0 group-focus-within/browse:opacity-100 group-hover/browse:visible group-hover/browse:translate-y-0 group-hover/browse:opacity-100">
      {/* Solid, not glass: the nav already has backdrop-blur, and a blurred element nested inside
          another one can't blur the page behind it, so a see-through panel shows the hero text. */}
      <div className="grid grid-cols-2 gap-1.5 rounded-3xl border border-white/10 bg-ink-900 p-2 shadow-[inset_0_1px_0_0_rgb(255_255_255/0.06),0_24px_60px_-16px_rgb(0_0_0/0.9)]">
        {categories.map((c) => (
          <Link
            key={c.id}
            href={c.href}
            className="group/item flex items-center gap-3 rounded-2xl p-3 transition-colors hover:bg-white/[0.06]"
          >
            <span className="grid size-10 place-items-center rounded-xl bg-white/[0.05] text-white/75 ring-1 ring-white/10 transition-colors duration-300 group-hover/item:text-accent-300">
              <CategoryIcon id={c.id} className="size-[18px]" />
            </span>
            <span>
              <span className="block text-[14px] font-semibold text-white">{c.plural}</span>
              <span className="block font-mono text-[10.5px] whitespace-nowrap text-(--subtle)">
                {c.titles} titles · {formatCount(c.packs)} packs
              </span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function MobileMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <div
      className={cn(
        "fixed inset-0 z-[60] lg:hidden",
        open ? "pointer-events-auto" : "pointer-events-none",
      )}
      aria-hidden={!open}
    >
      <div
        onClick={onClose}
        className={cn(
          "absolute inset-0 bg-ink-950/70 backdrop-blur-sm transition-opacity duration-500",
          open ? "opacity-100" : "opacity-0",
        )}
      />
      <div
        className={cn(
          "glass-strong absolute inset-x-3 top-3 rounded-[28px] p-4 transition-all duration-500 ease-(--ease-out-expo)",
          open ? "translate-y-0 opacity-100" : "-translate-y-6 opacity-0",
        )}
      >
        <div className="flex items-center justify-between">
          <Logo />
          <button
            type="button"
            onClick={onClose}
            className="grid size-11 place-items-center rounded-full bg-white/[0.06] text-white"
            aria-label="Close menu"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2">
          {categories.map((c) => (
            <Link
              key={c.id}
              href={c.href}
              onClick={onClose}
              className="flex items-center gap-3 rounded-2xl bg-white/[0.04] p-3 ring-1 ring-white/[0.06]"
            >
              <span className="text-accent-300">
                <CategoryIcon id={c.id} className="size-5" />
              </span>
              <span className="text-[14px] font-semibold text-white">{c.plural}</span>
            </Link>
          ))}
        </div>

        <ul className="mt-3 divide-y divide-white/[0.06]">
          {[...links, { label: "Request a pack", href: "/request" }].map((l) => (
            <li key={l.label}>
              <Link
                href={l.href}
                onClick={onClose}
                className="flex items-center justify-between py-3.5 font-display text-[22px] font-bold text-white"
              >
                {l.label}
              </Link>
            </li>
          ))}
          <li>
            <Link
              href="/tools"
              onClick={onClose}
              className="flex items-center justify-between py-3.5 font-display text-[22px] font-bold text-white/50"
            >
              Tools
              <span className="rounded-full bg-accent-500/20 px-2 py-0.5 font-mono text-[10px] tracking-[0.14em] text-accent-200">
                SOON
              </span>
            </Link>
          </li>
        </ul>

        <div className="mt-2 flex items-center gap-2">
          <a
            href="https://www.instagram.com/l4scenepacks/"
            target="_blank"
            rel="noreferrer"
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-white/[0.05] py-3 text-[13px] font-medium text-white ring-1 ring-white/[0.06]"
          >
            <InstagramIcon className="size-4" /> Instagram
          </a>
          <a
            href="#"
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-white/[0.05] py-3 text-[13px] font-medium text-white ring-1 ring-white/[0.06]"
          >
            <DiscordIcon className="size-4" /> Discord
          </a>
        </div>
      </div>
    </div>
  );
}
