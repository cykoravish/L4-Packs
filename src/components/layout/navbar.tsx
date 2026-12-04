"use client";

import { IntentLink as Link } from "@/components/ui/intent-link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, Menu, MessageSquarePlus, Search, Wrench, X } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { CategoryIcon, ResourceIcon } from "@/components/ui/category-icon";
import { DiscordIcon, InstagramIcon } from "@/components/ui/brand-icons";
import { categories } from "@/lib/mock-data";
import { resources } from "@/lib/mock-resources";
import { cn, formatCount, openSearch } from "@/lib/utils";

const links = [
  { label: "Home", href: "/" },
  { label: "Trending", href: "/trending" },
  { label: "Latest", href: "/packs" },
  { label: "Resources", href: "/resources" },
];

/**
 * Compact floating pill: max ~1120px aur center mein, jabki page khud full width rehta hai
 * (client feedback, 28 Nov: full-width navbar bahut chauda lag raha tha).
 */
export function Navbar() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const inBrowse = categories.some((c) => pathname === c.href) || pathname.startsWith("/source/");
  const inResources = pathname === "/resources" || resources.some((r) => pathname === r.href);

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
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-4 sm:pt-4">
      {/* view transition name: page badalte waqt navbar apni jagah tika rehta hai (globals.css).
          Naam nav pe hi hai, header pe nahi: naam wala element "backdrop root" ban jaata hai, aur uske
          andar ka backdrop-blur peeche ka page dekh hi nahi paata (navbar transparent dikhne lagta tha). */}
      <nav
        aria-label="Main"
        style={{ viewTransitionName: "site-header" }}
        className={cn(
          "relative mx-auto flex h-12 max-w-[1120px] items-center justify-between gap-3 rounded-full border pr-1.5 pl-2.5 transition-all duration-500 ease-(--ease-out-expo)",
          scrolled
            ? "border-white/10 bg-ink-950/92 shadow-[0_12px_40px_-12px_rgb(0_0_0/0.9)] backdrop-blur-xl"
            : "border-white/[0.08] bg-ink-950/75 backdrop-blur-xl",
        )}
      >
        <Logo />

        <DesktopLinks pathname={pathname} inBrowse={inBrowse} inResources={inResources} />

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => openSearch()}
            className="group flex h-9 items-center gap-2 rounded-full px-2.5 text-white/70 transition-colors hover:text-white md:w-40 md:border md:border-white/10 md:bg-white/[0.04] md:pr-1.5 md:pl-3 md:hover:border-white/20 md:hover:bg-white/[0.07]"
            aria-label="Search"
          >
            <Search className="size-4" />
            <span className="hidden flex-1 truncate text-left text-[12.5px] whitespace-nowrap md:block">Search…</span>
            <kbd className="hidden rounded-md border border-white/10 bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-white/60 md:block">
              Ctrl K
            </kbd>
          </button>
          <Link
            href="/request"
            className="shine hidden h-9 items-center gap-1.5 rounded-full bg-accent-gradient px-3.5 text-[12.5px] font-semibold text-on-accent transition-transform active:scale-[0.97] sm:inline-flex"
          >
            <MessageSquarePlus className="size-3.5" />
            Request
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="grid size-9 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/[0.06] hover:text-white lg:hidden"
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
      data-nav-item
      data-active={active || undefined}
      className={cn(
        "relative inline-flex items-center rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors duration-300",
        active ? "text-white" : "text-white/70 hover:text-white",
      )}
    >
      {children}
    </Link>
  );
}

/** Mega menu: left mein categories, right mein resources. Poore nav pill ke center mein khulta hai. */
function BrowseMenu() {
  return (
    <div className="invisible absolute top-full left-1/2 w-[680px] origin-top -translate-x-1/2 translate-y-2 scale-[0.97] pt-2 opacity-0 blur-[3px] transition-[opacity,translate,scale,filter,visibility] duration-400 ease-(--ease-out-expo) group-focus-within/browse:visible group-focus-within/browse:translate-y-0 group-focus-within/browse:scale-100 group-focus-within/browse:opacity-100 group-focus-within/browse:blur-none group-hover/browse:visible group-hover/browse:translate-y-0 group-hover/browse:scale-100 group-hover/browse:opacity-100 group-hover/browse:blur-none">
      {/* Solid, not glass: the nav already has backdrop-blur, and a blurred element nested inside
          another one can't blur the page behind it, so a see-through panel shows the hero text. */}
      <div className="grid grid-cols-[minmax(0,1fr)_200px] gap-2 rounded-3xl border border-white/10 bg-ink-900 p-2 shadow-[inset_0_1px_0_0_rgb(255_255_255/0.06),0_24px_60px_-16px_rgb(0_0_0/0.9)]">
        <div>
          <p className="px-3 pt-2 pb-1 font-mono text-[10px] tracking-[0.16em] text-white/35 uppercase">Categories</p>
          <div className="grid grid-cols-2 gap-0.5">
            {categories.map((c) => (
              <MenuItem
                key={c.id}
                href={c.href}
                label={c.plural}
                note={`${c.titles} titles · ${formatCount(c.packs)} packs`}
                icon={<CategoryIcon id={c.id} className="size-4" />}
              />
            ))}
          </div>
        </div>
        <div className="rounded-2xl bg-white/[0.025] p-1 ring-1 ring-white/[0.05]">
          <p className="px-3 pt-2 pb-1 font-mono text-[10px] tracking-[0.16em] text-white/35 uppercase">Resources</p>
          {resources.map((r) => (
            <MenuItem
              key={r.id}
              href={r.href}
              label={r.label}
              note={`${formatCount(r.count)} files`}
              icon={<ResourceIcon id={r.id} className="size-4" />}
            />
          ))}
          <MenuItem href="/tools" label="Tools" note="Coming soon" icon={<Wrench className="size-4" />} muted />
        </div>
      </div>
    </div>
  );
}

function MenuItem({
  href,
  label,
  note,
  icon,
  muted,
}: {
  href: string;
  label: string;
  note: string;
  icon: React.ReactNode;
  muted?: boolean;
}) {
  return (
    <Link href={href} className="group/item flex items-center gap-3 rounded-2xl px-2.5 py-2 transition-colors hover:bg-white/[0.06]">
      <span
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-xl bg-white/[0.05] ring-1 ring-white/10 transition-[color,transform] duration-300 group-hover/item:scale-105 group-hover/item:text-accent-300",
          muted ? "text-white/40" : "text-white/75",
        )}
      >
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[13.5px] font-semibold text-white">{label}</span>
        <span className="block truncate font-mono text-[10.5px] text-(--subtle)">{note}</span>
      </span>
    </Link>
  );
}

function MobileMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <div
      className={cn("fixed inset-0 z-[60] lg:hidden", open ? "pointer-events-auto" : "pointer-events-none")}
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
          "glass-strong absolute inset-x-3 top-3 max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain rounded-[28px] p-4 transition-all duration-500 ease-(--ease-out-expo)",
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

        <p className="mt-5 mb-2 font-mono text-[10px] tracking-[0.16em] text-white/35 uppercase">Categories</p>
        <div className="grid grid-cols-2 gap-2">
          {categories.map((c) => (
            <Link
              key={c.id}
              href={c.href}
              onClick={onClose}
              className="flex items-center gap-2.5 rounded-2xl bg-white/[0.04] p-2.5 ring-1 ring-white/[0.06]"
            >
              <span className="text-accent-300">
                <CategoryIcon id={c.id} className="size-[18px]" />
              </span>
              <span className="truncate text-[13.5px] font-semibold text-white">{c.plural}</span>
            </Link>
          ))}
        </div>

        <p className="mt-4 mb-2 font-mono text-[10px] tracking-[0.16em] text-white/35 uppercase">Resources</p>
        <div className="grid grid-cols-2 gap-2">
          {resources.map((r) => (
            <Link
              key={r.id}
              href={r.href}
              onClick={onClose}
              className="flex items-center gap-2.5 rounded-2xl bg-white/[0.04] p-2.5 ring-1 ring-white/[0.06]"
            >
              <span className="text-accent-300">
                <ResourceIcon id={r.id} className="size-[18px]" />
              </span>
              <span className="truncate text-[13.5px] font-semibold text-white">{r.label}</span>
            </Link>
          ))}
        </div>

        <ul className="mt-3 divide-y divide-white/[0.06]">
          {[...links, { label: "Request a pack", href: "/request" }].map((l) => (
            <li key={l.label}>
              <Link
                href={l.href}
                onClick={onClose}
                className="flex items-center justify-between py-3 font-display text-[20px] font-bold text-white"
              >
                {l.label}
              </Link>
            </li>
          ))}
          <li>
            <Link
              href="/tools"
              onClick={onClose}
              className="flex items-center justify-between py-3 font-display text-[20px] font-bold text-white/50"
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

/**
 * Desktop links + sliding pill: ek hi pill hover wale link ke peeche jaata hai, aur pointer hatne pe
 * active link pe wapas. Pehli baar bina animation ke jagah leta hai (warna left: 0 se slide karta dikhta).
 */
function DesktopLinks({ pathname, inBrowse, inResources }: { pathname: string; inBrowse: boolean; inResources: boolean }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ x: 0, w: 0, show: false, animate: false });

  const moveTo = useCallback((el: HTMLElement | null) => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    if (!el) return setBox((b) => ({ ...b, show: false }));
    const a = wrap.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    setBox((b) => ({ x: r.left - a.left, w: r.width, show: true, animate: b.show }));
  }, []);

  const moveToActive = useCallback(
    () => moveTo(wrapRef.current?.querySelector<HTMLElement>("[data-nav-item][data-active]") ?? null),
    [moveTo],
  );

  // route badla → active link pe (agle frame mein, aur fonts load hone ke baad ek baar phir naapo)
  useEffect(() => {
    const id = requestAnimationFrame(moveToActive);
    document.fonts?.ready.then(moveToActive);
    return () => cancelAnimationFrame(id);
  }, [pathname, moveToActive]);

  return (
    <div
      ref={wrapRef}
      onPointerOver={(e) => {
        const item = (e.target as Element).closest<HTMLElement>("[data-nav-item]");
        if (item) moveTo(item);
      }}
      onPointerLeave={moveToActive}
      className="relative hidden h-full lg:block"
    >
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute top-1/2 h-8 -translate-y-1/2 rounded-full bg-white/[0.09] ring-1 ring-white/10",
          box.animate && "transition-[left,width,opacity] duration-500 ease-(--ease-spring)",
        )}
        style={{ left: box.x, width: box.w, opacity: box.show ? 1 : 0 }}
      />
        <ul className="relative flex h-full items-center gap-0.5">
          <li>
            <NavLink href="/" active={pathname === "/"}>
              Home
            </NavLink>
          </li>
          {/* poori nav height, taaki menu tak jaate waqt pointer item se bahar na nikle */}
          <li className="group/browse flex h-full items-center">
            <button
              type="button"
              data-nav-item
              data-active={inBrowse || undefined}
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors duration-300 hover:text-white",
                inBrowse ? "text-white" : "text-white/70",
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
              <NavLink href={l.href} active={l.href === "/resources" ? inResources : pathname === l.href}>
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
    </div>
  );
}
