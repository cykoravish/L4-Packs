"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Layers, LayoutGrid, MessageSquarePlus, Search, Sparkles, TrendingUp, X } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { cn } from "@/lib/utils";

// Hamesha wahi paanch, likhne pe nahi badalte
const shortcuts = [
  { title: "This week's chart", href: "/trending", icon: TrendingUp },
  { title: "Fresh drops", href: "/new", icon: Sparkles },
  { title: "All packs", href: "/packs", icon: Layers },
  { title: "Creator Kit", href: "/resources", icon: LayoutGrid },
  { title: "Request a pack", href: "/request", icon: MessageSquarePlus },
];

/**
 * Kahin se bhi khulne wala search box: Ctrl/Cmd+K, "/", header aur phone ka neeche wala Search (`l4:open-search` event).
 * Likhte waqt koi suggestion nahi (client, 29 Dec): Enter ya button dabane pe /search page pe results.
 */
export function SearchPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const q = query.trim();

  useEffect(() => {
    const onOpen = (e: Event) => {
      setQuery((e as CustomEvent<{ query?: string }>).detail?.query ?? "");
      setOpen(true);
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "Escape") {
        setOpen(false);
      } else if (e.key === "/" && !e.defaultPrevented && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("l4:open-search", onOpen);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("l4:open-search", onOpen);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  // Khula ho toh page scroll band + input pe focus
  useEffect(() => {
    if (!open) return;
    document.documentElement.style.overflow = "hidden";
    const t = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => {
      window.clearTimeout(t);
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <div className={cn("fixed inset-0 z-[80] transition-[visibility] duration-300", open ? "visible" : "invisible")} role="dialog" aria-modal="true" aria-label="Search">
      <div onClick={close} className={cn("absolute inset-0 bg-[#060707]/75 backdrop-blur-sm transition-opacity duration-300", open ? "opacity-100" : "opacity-0")} />

      <div
        className={cn(
          "relative mx-auto mt-3 w-[calc(100%-24px)] max-w-[640px] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0c0d0e] shadow-[0_40px_100px_-30px_rgb(0_0_0/0.95)] transition-all duration-500 ease-(--ease-out-expo) sm:mt-[16vh]",
          open ? "translate-y-0 scale-100 opacity-100" : "-translate-y-3 scale-[0.98] opacity-0",
        )}
      >
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            if (!q) return;
            close();
            router.push(`/search?q=${encodeURIComponent(q)}`);
          }}
          className="flex items-center gap-2 border-b border-white/[0.07] py-2 pr-2 pl-4"
        >
          <button type="button" onClick={close} aria-label="Close search" className="grid size-9 shrink-0 place-items-center rounded-lg text-white/55 transition-colors hover:bg-white/[0.06] hover:text-white">
            <X className="size-4" />
          </button>
          <input
            ref={inputRef}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            maxLength={100}
            placeholder="Search a title, character or pack"
            aria-label="Search titles, characters and packs"
            className="h-11 min-w-0 flex-1 bg-transparent text-[16px] text-white outline-none placeholder:text-white/40 [&::-webkit-search-cancel-button]:hidden"
          />
          <button disabled={!q} className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-accent-400 px-4 text-[13.5px] font-semibold text-on-accent transition-opacity disabled:opacity-40">
            <Search className="size-4" /> <span className="max-[380px]:sr-only">Search</span>
          </button>
        </form>

        <ul className="p-1.5">
          {shortcuts.map(({ title, href, icon: Icon }) => (
            <li key={href}>
              <Link href={href} onClick={close} className="group flex h-11 items-center gap-3 rounded-xl px-3 text-[14px] text-white/75 transition-colors hover:bg-white/[0.05] hover:text-white">
                <Icon className="size-4 shrink-0 text-accent-300" />
                <span className="flex-1">{title}</span>
                <ArrowRight className="size-3.5 text-white/30 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
