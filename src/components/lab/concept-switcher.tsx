"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const concepts = [
  { href: "/lab/a", key: "A", name: "Editing Suite" },
  { href: "/lab/b", key: "B", name: "Cinematic" },
  { href: "/lab/c", key: "C", name: "Character First" },
];

/** Neeche beech mein chhota pill: concepts ke beech jaldi switch karne ke liye (sirf /lab pe, client ko dikhane ke liye) */
export function ConceptSwitcher() {
  const pathname = usePathname();
  // Concept C ke andar ke pages (source / pack) pe switcher nahi: wahan list aur dock neeche hote hain,
  // aur breadcrumb se wapas homepage
  if (pathname.startsWith("/lab/c/")) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex justify-center px-4">
      <nav className="pointer-events-auto flex items-center gap-1 rounded-full border border-white/10 bg-[#111213] p-1 shadow-[0_18px_40px_-12px_rgb(0_0_0/0.9)]">
        <span className="hidden px-3 font-mono text-[10px] tracking-[0.16em] text-white/40 uppercase sm:block">Concept</span>
        {concepts.map((c) => {
          const active = pathname === c.href;
          return (
            <Link
              key={c.key}
              href={c.href}
              className={cn(
                "flex h-8 items-center gap-2 rounded-full px-3 text-[12.5px] transition-colors",
                active ? "bg-accent-400 text-on-accent" : "text-white/70 hover:bg-white/[0.06] hover:text-white",
              )}
            >
              <span className="font-mono font-semibold">{c.key}</span>
              <span className="hidden sm:inline">{c.name}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
