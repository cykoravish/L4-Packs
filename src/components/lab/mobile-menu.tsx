"use client";

import { useState } from "react";
import { Menu, X } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { cn } from "@/lib/utils";

/**
 * Phone pe header ke links (desktop pe yeh button chhupa rehta hai). Teeno concepts yahi use karte hain,
 * bas `tone` se style thoda badalta hai. Link pe click karte hi menu band.
 */
export function LabMobileMenu({
  links,
  tone = "square",
  className,
}: {
  links: [label: string, href: string][];
  tone?: "square" | "round";
  className?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className={cn("md:hidden", className)}>
      <button
        type="button"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "grid size-9 place-items-center border border-white/12 text-white/80 transition-colors hover:border-white/30",
          tone === "round" ? "rounded-full" : "rounded-md",
        )}
      >
        {open ? <X className="size-4" /> : <Menu className="size-4" />}
      </button>
      {open && (
        <nav className="absolute inset-x-0 top-full z-50 border-b border-white/[0.08] bg-[#0b0c0d] px-(--gutter) pt-2 pb-4 shadow-[0_24px_40px_-20px_rgb(0_0_0/0.9)]">
          {links.map(([label, href]) => (
            <Link
              key={label}
              href={href}
              onClick={() => setOpen(false)}
              className="flex h-11 items-center border-b border-white/[0.05] text-[15px] text-white/80 last:border-b-0 hover:text-accent-300"
            >
              {label}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
