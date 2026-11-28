"use client";

import { Search } from "lucide-react";
import { cn, openSearch } from "@/lib/utils";

/** Opens the Ctrl+K search palette — usable from server components. */
export function SearchButton({ className, children = "Search" }: { className?: string; children?: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={() => openSearch()}
      className={cn(
        "inline-flex h-11 items-center gap-2 rounded-full border border-white/12 px-5 text-[14px] font-medium text-white/85 transition-colors hover:border-white/25 hover:text-white",
        className,
      )}
    >
      <Search className="size-4" />
      {children}
    </button>
  );
}
