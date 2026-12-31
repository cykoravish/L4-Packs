"use client";

import { usePathname } from "next/navigation";
import { Gem, Search } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { Logo } from "@/components/ui/logo";
import { UserMenu } from "@/components/layout/user-menu";
import { cn, openSearch } from "@/lib/utils";
import { BrowsePanel, KitPanel, NavDropdown } from "./nav-menus";
import { useSiteData } from "./site-data";
import { inAudios, inBrowse, inKit } from "./site-nav";

/**
 * Site header (client, 27 Dec §03): beech mein tairti chhoti pill. Phone: upar 8px + 48px = 56px, isliye pages ka
 * `pt-14`. Desktop (client, 29 Dec): upar 16px + 60px; baaki jagah `--head` se (globals.css). lg se neeche sirf logo, Premium aur account; baaki sab neeche ki BottomNav mein.
 */
export function SiteHeader() {
  const pathname = usePathname();
  const { categories } = useSiteData();

  return (
    // site-header naam: page transition ke dauraan header apni jagah tika rehta hai
    <header style={{ viewTransitionName: "site-header" }} className="cfn-top pointer-events-none fixed inset-x-0 top-0 z-50 px-3 pt-2 lg:pt-4">
      <div className="pointer-events-auto relative mx-auto flex h-12 w-full items-center gap-1 lg:h-[60px] lg:gap-1.5 lg:pr-2.5 lg:pl-5 rounded-full border border-white/10 bg-[#101112]/95 pr-1.5 pl-3 shadow-[0_18px_40px_-20px_rgb(0_0_0/0.9)] backdrop-blur-xl lg:w-fit">
        <Logo small />
        <nav aria-label="Main" className="ml-3 hidden items-center gap-0.5 lg:flex">
          <TopLink href="/" on={pathname === "/"}>
            Home
          </TopLink>
          <NavDropdown label="Browse" active={inBrowse(pathname, categories)} align="start">
            <BrowsePanel />
          </NavDropdown>
          <NavDropdown label="Creator Kit" active={inKit(pathname)}>
            <KitPanel />
          </NavDropdown>
          <TopLink href="/music" on={inAudios(pathname)}>
            Audios
          </TopLink>
          <TopLink href="/request" on={pathname === "/request"}>
            Requests
          </TopLink>
          {/* Tools abhi nahi bane: link nahi, bas batata hai */}
          <span className="flex h-10 cursor-default items-center gap-1.5 px-3 text-[14px] whitespace-nowrap text-white/45">
            Tools
            <span className="rounded-full bg-white/[0.08] px-1.5 py-px text-[10.5px] text-white/60">Coming soon</span>
          </span>
        </nav>

        <div className="ml-auto flex items-center gap-1 lg:ml-1">
          <button
            type="button"
            onClick={() => openSearch()}
            aria-label="Search"
            title="Search (Ctrl K)"
            className="hidden size-10 place-items-center rounded-full text-white/70 transition-colors hover:bg-white/[0.07] hover:text-white lg:grid"
          >
            <Search className="size-[18px]" />
          </button>
          <Link
            href="/premium"
            className={cn("cfm-premium flex h-9 items-center gap-1.5 rounded-full px-2.5 text-[12.5px] font-semibold min-[360px]:px-3.5 lg:h-10 lg:px-4 lg:text-[13.5px]", pathname === "/premium" && "is-on")}
          >
            <Gem className="size-3.5" />
            <span className="max-[359px]:sr-only">Premium</span>
          </Link>
          <UserMenu />
        </div>
      </div>
    </header>
  );
}

function TopLink({ href, on, children }: { href: string; on: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={on ? "page" : undefined}
      className={cn("flex h-10 items-center rounded-full px-3.5 text-[14px] transition-colors hover:text-white", on ? "bg-white/[0.08] text-white" : "text-white/65")}
    >
      {children}
    </Link>
  );
}
