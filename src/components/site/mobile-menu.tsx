"use client";

import { useSiteData } from "./site-data";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, ChevronRight, Gem, Menu, Search, X } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { CategoryIcon, ResourceIcon } from "@/components/ui/category-icon";
import { DiscordIcon, InstagramIcon } from "@/components/ui/brand-icons";
import { cn, openSearch } from "@/lib/utils";
import { companyLinks, discordExternal, discordHref, discoverLinks, social } from "./site-nav";

/**
 * lg se neeche ka menu: header ke neeche poori height ki sheet (search, Premium, categories,
 * Discover, Creator kit, Requests, Discord). Body mein portal hota hai: header ka backdrop-blur
 * `position: fixed` ko header ke andar hi qaid kar deta.
 * Sirf khuli ho tab render hoti hai (entry animation `@starting-style` se, site.css `.cfm-sheet`).
 * Koi bhi link dabao → band. Khuli sheet ke peeche page scroll nahi hota.
 */
export function MobileMenu({ pathname }: { pathname: string }) {
  const [open, setOpen] = useState(false);
  const { categories, kits: resources } = useSiteData();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onWide = () => window.innerWidth >= 1024 && setOpen(false);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onWide);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onWide);
    };
  }, [open]);

  const sheet = (
    <div
      id="mobile-menu"
      onClick={(e) => (e.target as Element).closest("a") && setOpen(false)}
      className="cfm-sheet fixed inset-x-0 top-14 bottom-0 z-40 overflow-y-auto overscroll-contain bg-[#08090a]/97 backdrop-blur-xl lg:hidden"
    >
      <div className="shell space-y-7 pt-4 pb-10">
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            openSearch();
          }}
          className="flex h-12 w-full items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-4 text-left text-[14px] text-white/50"
        >
          <Search className="size-4 text-white/70" />
          Search characters, titles, packs…
        </button>

        <Link href="/premium" className="cfm-premium-card flex items-center gap-3.5 rounded-2xl p-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-400 text-on-accent">
            <Gem className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold text-white">L4 Premium</span>
            <span className="block text-[12.5px] text-white/55">Unlimited downloads, no wait, no gateway</span>
          </span>
          <ArrowRight className="size-4 text-accent-300" />
        </Link>

        <Section title="Categories">
          <ul className="grid grid-cols-2 gap-1.5">
            {categories.map((c) => (
              <li key={c.id}>
                <Link
                  href={c.href}
                  className={cn(
                    "flex h-11 items-center gap-2.5 rounded-xl border px-3 text-[13.5px] transition-colors",
                    pathname === c.href
                      ? "border-accent-400/50 bg-accent-400/10 text-white"
                      : "border-white/[0.07] bg-white/[0.025] text-white/80",
                  )}
                >
                  <CategoryIcon id={c.id} className="size-4 shrink-0 text-white/55" />
                  <span className="truncate">{c.plural}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Discover">
          <ul className="divide-y divide-white/[0.06] rounded-2xl border border-white/[0.07] bg-white/[0.02]">
            {[...discoverLinks, { label: "Request a pack", href: "/request", note: "Vote or add to the queue" }].map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="flex items-center gap-3 px-4 py-3">
                  <span className="min-w-0 flex-1">
                    <span className={cn("block text-[14px]", pathname === l.href ? "text-accent-300" : "text-white/85")}>
                      {l.label}
                    </span>
                    <span className="block text-[12px] text-white/40">{l.note}</span>
                  </span>
                  <ChevronRight className="size-4 text-white/30" />
                </Link>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Creator kit" href="/resources">
          <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
            {resources.map((r) => (
              <li key={r.id}>
                <Link
                  href={r.href}
                  className={cn(
                    "flex h-[68px] flex-col items-center justify-center gap-1.5 rounded-xl border text-[12px] transition-colors",
                    pathname === r.href
                      ? "border-accent-400/50 bg-accent-400/10 text-white"
                      : "border-white/[0.07] bg-white/[0.025] text-white/75",
                  )}
                >
                  <ResourceIcon id={r.id} className="size-[18px] text-white/60" />
                  {r.label}
                </Link>
              </li>
            ))}
          </ul>
        </Section>

        <div className="flex gap-2">
          <Link
            href={discordHref}
            {...(discordExternal ? { target: "_blank", rel: "noreferrer" } : {})}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#5865f2] text-[13.5px] font-semibold text-white"
          >
            <DiscordIcon className="size-4" />
            Join the Discord
          </Link>
          <a
            href={social.instagram}
            target="_blank"
            rel="noreferrer"
            aria-label="L4 on Instagram"
            className="grid size-11 place-items-center rounded-xl border border-white/10 text-white/70"
          >
            <InstagramIcon className="size-4" />
          </a>
        </div>

        <nav aria-label="About L4" className="flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-white/50">
          {companyLinks.slice(1).map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-white">
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );

  return (
    <div className="lg:hidden">
      <button
        type="button"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => setOpen((o) => !o)}
        className="grid size-9 place-items-center rounded-xl border border-white/12 text-white/80 transition-colors hover:border-white/30"
      >
        {open ? <X className="size-4" /> : <Menu className="size-4" />}
      </button>
      {open && createPortal(sheet, document.body)}
    </div>
  );
}

function Section({ title, href, children }: { title: string; href?: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-2.5 flex items-center justify-between">
        <h2 className="eyebrow text-[10.5px] text-white/40">{title}</h2>
        {href && (
          <Link href={href} className="text-[12px] text-white/45 hover:text-white">
            See all
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
