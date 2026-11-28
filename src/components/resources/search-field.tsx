"use client";

import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

/** Resource pages ka search box (TitleGrid wale box jaisa hi dikhta hai) */
export function SearchField({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  className?: string;
}) {
  return (
    <label
      className={cn(
        "flex h-11 w-full items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.03] pr-1.5 pl-4 transition-colors focus-within:border-accent-400/50 sm:w-80 lg:w-96",
        className,
      )}
    >
      <Search className="size-4 shrink-0 text-white/45" />
      <span className="sr-only">{placeholder}</span>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-full min-w-0 flex-1 bg-transparent text-[14px] text-white outline-none placeholder:text-white/35 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          className="grid size-8 place-items-center rounded-full text-white/50 hover:bg-white/[0.06] hover:text-white"
          aria-label="Clear search"
        >
          <X className="size-4" />
        </button>
      )}
    </label>
  );
}

/** Jab filter ke baad kuch na mile */
export function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center text-[14px] text-white/45">
      {children}
    </p>
  );
}
