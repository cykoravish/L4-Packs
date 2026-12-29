"use client";

import { usePathname } from "next/navigation";
import { Gem, Search } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { Logo } from "@/components/ui/logo";
import { DiscordIcon } from "@/components/ui/brand-icons";
import { UserMenu } from "@/components/layout/user-menu";
import { cn, openSearch } from "@/lib/utils";
import { MobileMenu } from "./mobile-menu";
import { useSiteData, useSocial } from "./site-data";
import { BrowsePanel, KitPanel, NavDropdown } from "./nav-menus";

const browsePaths = ["/trending", "/new", "/packs", "/creators", "/source/", "/pack/"];
const kitPaths = ["/resources", "/music", "/sfx", "/voice-lines", "/pictures", "/overlays", "/tutorials"];

/**
 * Site header (12 Dec redesign, client: "too basic"). Fixed h-14, isliye har page upar `pt-14`.
 * Desktop (lg+): Browse ▾ (10 categories + Discover) · Fresh · Creator kit ▾ · Requests, right mein
 * search, Discord, Premium, account. lg se neeche sab MobileMenu ki sheet mein.
 */
export function SiteHeader() {
  const pathname = usePathname();
  const { categories } = useSiteData();
  const { discordLink } = useSocial();
  const inBrowse =
    categories.some((c) => pathname === c.href) || browsePaths.some((p) => pathname.startsWith(p) && p !== "/new");

  return (
    // site-header naam: page transition ke dauraan header apni jagah tika rehta hai
    <header
      style={{ viewTransitionName: "site-header" }}
      className="fixed inset-x-0 top-0 z-50 border-b border-white/[0.06] bg-[#08090a]/85 backdrop-blur-xl"
    >
      <div className="shell flex h-14 items-center gap-3 lg:gap-6">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-0.5 lg:flex">
          <NavDropdown label="Browse" active={inBrowse} align="start">
            <BrowsePanel />
          </NavDropdown>
          <TopLink href="/new" pathname={pathname}>
            <span aria-hidden className="size-1.5 rounded-full bg-accent-400 shadow-[0_0_8px] shadow-accent-400/70" />
            Fresh
          </TopLink>
          <NavDropdown label="Creator kit" active={kitPaths.includes(pathname)}>
            <KitPanel />
          </NavDropdown>
          <TopLink href="/request" pathname={pathname}>
            Requests
          </TopLink>
        </nav>

        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => openSearch()}
            aria-label="Search"
            className="flex h-9 items-center gap-2 rounded-xl px-2.5 text-white/70 transition-colors hover:text-white lg:w-40 lg:border lg:border-white/10 lg:bg-white/[0.03] lg:pr-1.5 lg:pl-3 lg:hover:border-white/20 xl:w-52"
          >
            <Search className="size-4" />
            <span className="hidden flex-1 text-left text-[12.5px] lg:block">Search…</span>
            <kbd className="hidden rounded-md border border-white/10 bg-white/[0.05] px-1.5 py-0.5 font-mono text-[10px] text-white/55 lg:block">
              Ctrl K
            </kbd>
          </button>
          <Link
            href={discordLink.href}
            {...(discordLink.external ? { target: "_blank", rel: "noreferrer" } : {})}
            aria-label="L4 Discord community"
            title="Discord community"
            className="hidden size-9 place-items-center rounded-xl text-white/65 transition-colors hover:bg-[#5865f2]/15 hover:text-[#8f98ff] sm:grid"
          >
            <DiscordIcon className="size-[18px]" />
          </Link>
          <Link
            href="/premium"
            className={cn(
              "cfm-premium hidden h-9 items-center gap-1.5 rounded-xl px-3 text-[12.5px] font-semibold sm:flex",
              pathname === "/premium" && "is-on",
            )}
          >
            <Gem className="size-3.5" />
            Premium
          </Link>
          <span aria-hidden className="mx-1 hidden h-5 w-px bg-white/10 sm:block" />
          <UserMenu />
          <MobileMenu pathname={pathname} />
        </div>
      </div>
    </header>
  );
}

function TopLink({ href, pathname, children }: { href: string; pathname: string; children: React.ReactNode }) {
  const on = pathname === href;
  return (
    <Link
      href={href}
      aria-current={on ? "page" : undefined}
      className={cn(
        "flex h-9 items-center gap-2 rounded-lg px-3 text-[13px] transition-colors hover:bg-white/[0.04] hover:text-white",
        on ? "text-white" : "text-white/60",
      )}
    >
      {children}
    </Link>
  );
}
