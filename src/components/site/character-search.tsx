"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CornerDownLeft, Plus, Search } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { quickSearch } from "@/lib/search";
import { useSearchIndex } from "./search-index";
import { cn } from "@/lib/utils";


/**
 * Concept C ka hero search: page ke beech mein badi search. Type karte hi neeche results
 * (characters pehle). Kuch na mile toh wahin "Request it" — request flow search ke andar hi hai.
 * Khaali hone pe placeholder character naam badalta rehta hai.
 */
export function CharacterSearch({ chips, align = "center" }: { chips: string[]; align?: "center" | "left" }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [hint, setHint] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  // Placeholder mein site ke top characters (chips), khaali site pe ek seedha text
  const prompts = chips.length ? chips : ["a character"];
  // Index tabhi aata hai jab koi search box use kare
  const index = useSearchIndex(open || query !== "");

  // Placeholder har 2.4 s pe agla character
  useEffect(() => {
    const t = setInterval(() => setHint((h) => (h + 1) % prompts.length), 2400);
    return () => clearInterval(t);
  }, [prompts.length]);

  // "/" dabane pe search pe focus
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const q = query.trim();
  const results = q && index ? quickSearch(index, q, 3).sort((a, b) => (a.group === "Characters" ? -1 : 0) - (b.group === "Characters" ? -1 : 0)).slice(0, 6) : [];

  return (
    <div className={cn("relative w-full max-w-2xl", align === "center" ? "mx-auto" : "max-lg:mx-auto")}>
      <form
        className="cf-search flex h-14 items-center gap-3 rounded-2xl border border-white/12 bg-[#111213] pr-2 pl-5 transition-shadow sm:h-16"
        onSubmit={(e) => {
          e.preventDefault();
          if (q) router.push(`/search?q=${encodeURIComponent(q)}`);
        }}
      >
        <Search className="size-5 shrink-0 text-accent-300" />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          aria-label="Search characters"
          placeholder={`Search ${prompts[hint % prompts.length]}…`}
          className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-white outline-none placeholder:text-white/35 sm:text-[17px]"
        />
        <kbd className="hidden rounded-md border border-white/10 px-2 py-1 font-mono text-[11px] text-white/40 sm:block">/</kbd>
        <button aria-label="Search" className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-400 text-on-accent transition-colors hover:bg-accent-300 sm:size-11">
          <ArrowRight className="size-4.5" />
        </button>
      </form>

      {open && q && (
        <div className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-2xl border border-white/10 bg-[#111213] text-left shadow-[0_30px_60px_-20px_rgb(0_0_0/0.9)]">
          {!index ? (
            <p className="p-4 text-[14px] text-white/45">Searching…</p>
          ) : results.length > 0 ? (
            <ul className="p-1.5">
              {results.map((r) => (
                <li key={r.id}>
                  <Link href={r.href} className="flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors hover:bg-white/[0.05]">
                    <span className="relative h-12 w-8 shrink-0 overflow-hidden rounded-md bg-ink-800">
                      <Image src={r.image} alt="" fill sizes="96px" className="object-cover" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] text-white">{r.title}</span>
                      <span className="block truncate text-[12px] text-white/45">{r.subtitle}</span>
                    </span>
                    <span className="rounded-full bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] text-white/50">{r.group.replace(/s$/, "")}</span>
                  </Link>
                </li>
              ))}
              <li className="flex items-center justify-between border-t border-white/[0.06] px-3 pt-2.5 pb-1.5 text-[12px] text-white/40">
                <span>Press <CornerDownLeft className="inline size-3" /> to see every result</span>
                <Link href={`/request?q=${encodeURIComponent(q)}`} className="hover:text-accent-300">Not here? Request it</Link>
              </li>
            </ul>
          ) : (
            <div className="flex items-center justify-between gap-4 p-4">
              <p className="text-[14px] text-white/60">
                No packs for <span className="text-white">&ldquo;{q}&rdquo;</span> yet.
              </p>
              <Link
                href={`/request?q=${encodeURIComponent(q)}`}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-accent-400 px-3 text-[12.5px] font-semibold text-on-accent"
              >
                <Plus className="size-3.5" /> Request it
              </Link>
            </div>
          )}
        </div>
      )}

      <div className={cn("mt-4 flex flex-wrap items-center gap-2", align === "center" ? "justify-center" : "justify-center lg:justify-start")}>
        {chips.length > 0 && <span className="text-[12px] text-white/35">Popular:</span>}
        {chips.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => {
              setQuery(c);
              setOpen(true);
              inputRef.current?.focus();
            }}
            className={cn(
              "h-9 rounded-full border border-white/10 px-3 text-[12px] sm:pointer-fine:h-7 text-white/65 transition-colors hover:border-accent-400/50 hover:text-white",
              query === c && "border-accent-400/60 text-white",
            )}
          >
            {c}
          </button>
        ))}
      </div>
    </div>
  );
}
