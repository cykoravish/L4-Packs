"use client";

import { usePathname } from "next/navigation";
import { Search } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { Logo } from "@/components/ui/logo";
import { UserMenu } from "@/components/layout/user-menu";
import { cn, openSearch } from "@/lib/utils";
import { MobileMenu } from "./mobile-menu";

const links: [label: string, href: string][] = [
  ["Characters", "/#characters"],
  ["Library", "/#library"],
  ["Fresh", "/#fresh"],
  ["Creator kit", "/resources"],
  ["Requests", "/request"],
];

/**
 * Naye design ka header (Concept C, 11 Dec se poori site pe). Fixed hai, isliye har page upar
 * `pt-14` (header ki height) jitni jagah chhodta hai. Login asli Discord wala (UserMenu).
 */
export function SiteHeader() {
  const pathname = usePathname();
  return (
    // site-header naam: page transition ke dauraan header apni jagah tika rehta hai
    <header
      style={{ viewTransitionName: "site-header" }}
      className="fixed inset-x-0 top-0 z-50 border-b border-white/[0.06] bg-[#08090a]/85 backdrop-blur-xl"
    >
      <div className="shell flex h-14 items-center gap-4 md:gap-6">
        <Logo />
        <nav aria-label="Main" className="mx-auto hidden items-center gap-1 md:flex">
          {links.map(([label, href]) => (
            <Link
              key={label}
              href={href}
              className={cn(
                "rounded-lg px-3 py-1.5 text-[13px] transition-colors hover:bg-white/[0.04] hover:text-white",
                pathname === href ? "text-white" : "text-white/60",
              )}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1.5 md:ml-0">
          <button
            type="button"
            onClick={() => openSearch()}
            aria-label="Search"
            className="flex h-9 items-center gap-2 rounded-xl px-2.5 text-white/70 transition-colors hover:text-white lg:w-44 lg:border lg:border-white/10 lg:bg-white/[0.03] lg:pr-1.5 lg:pl-3 lg:hover:border-white/20"
          >
            <Search className="size-4" />
            <span className="hidden flex-1 text-left text-[12.5px] lg:block">Search…</span>
            <kbd className="hidden rounded-md border border-white/10 bg-white/[0.05] px-1.5 py-0.5 font-mono text-[10px] text-white/55 lg:block">
              Ctrl K
            </kbd>
          </button>
          <UserMenu />
          <MobileMenu links={links} />
        </div>
      </div>
    </header>
  );
}
