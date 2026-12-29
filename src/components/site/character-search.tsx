"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Search } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";

/**
 * Homepage aur 404 ka bada search box. Likhte waqt koi list nahi khulti (client, 29 Dec): Enter ya button pe /search.
 * Khaali hone pe placeholder naam badalta rehta hai.
 */
export function CharacterSearch({ chips }: { chips: string[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [hint, setHint] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  // Placeholder mein site ke top characters (chips), khaali site pe ek seedha text
  const prompts = chips.length ? chips : ["a title or character"];
  const href = (term: string) => `/search?q=${encodeURIComponent(term)}`;

  // Placeholder har 2.4 s pe agla naam
  useEffect(() => {
    const t = setInterval(() => setHint((h) => (h + 1) % prompts.length), 2400);
    return () => clearInterval(t);
  }, [prompts.length]);

  // "/" dabane pe search pe focus
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="mx-auto w-full max-w-2xl">
      <form
        role="search"
        className="cf-search flex h-14 items-center gap-3 rounded-2xl border border-white/12 bg-[#111213] pr-2 pl-5 transition-shadow sm:h-16"
        onSubmit={(e) => {
          e.preventDefault();
          if (query.trim()) router.push(href(query.trim()));
        }}
      >
        <Search className="size-5 shrink-0 text-accent-300" />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          maxLength={100}
          enterKeyHint="search"
          autoComplete="off"
          aria-label="Search titles, characters and packs"
          placeholder={`Search ${prompts[hint % prompts.length]}…`}
          className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-white outline-none placeholder:text-white/35 sm:text-[17px]"
        />
        <kbd className="hidden rounded-md border border-white/10 px-2 py-1 font-mono text-[11px] text-white/40 sm:block">/</kbd>
        <button aria-label="Search" className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-400 text-on-accent transition-colors hover:bg-accent-300 sm:size-11">
          <ArrowRight className="size-4.5" />
        </button>
      </form>

      {chips.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <span className="text-[12px] text-white/35">Popular:</span>
          {chips.map((c) => (
            <Link
              key={c}
              href={href(c)}
              className="inline-flex h-9 items-center rounded-full border border-white/10 px-3 text-[12px] text-white/65 transition-colors hover:border-accent-400/50 hover:text-white sm:pointer-fine:h-7"
            >
              {c}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
