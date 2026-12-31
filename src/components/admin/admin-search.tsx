"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Search, X } from "lucide-react";
import { listHref } from "./list-controls";

type Props = { q: string; path: string; keep: Record<string, string | null>; label: string; placeholder: string };

/** List ka search box: type karte hi (300 ms ruk ke) URL ka ?q= badalta hai, list server se aati hai. `keep` = baaki filters */
export function AdminSearch({ q, path, keep, label, placeholder }: Props) {
  const router = useRouter();
  const [value, setValue] = useState(q);
  const [pending, startTransition] = useTransition();
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const go = (next: string, wait: number) => {
    setValue(next);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      startTransition(() => router.replace(listHref(path, { ...keep, q: next.trim() }), { scroll: false }));
    }, wait);
  };

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        go(value, 0);
      }}
      className="relative w-full sm:max-w-sm lg:w-72"
    >
      <span className="pointer-events-none absolute inset-y-0 left-3.5 grid place-items-center text-white/45">
        {pending ? <LoaderCircle className="size-4 animate-spin" /> : <Search className="size-4" />}
      </span>
      <input
        type="text"
        inputMode="search"
        enterKeyHint="search"
        aria-label={label}
        placeholder={placeholder}
        maxLength={100}
        value={value}
        onChange={(e) => go(e.target.value, 300)}
        // 16px phone pe: isse chhota ho toh iPhone input pe zoom kar deta hai
        className="h-11 w-full rounded-xl border border-white/10 bg-[#0f1011] pr-11 pl-10 text-[16px] outline-none transition-colors placeholder:text-white/40 focus:border-accent-400/60 sm:text-[14px] lg:h-9"
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => go("", 0)}
          className="absolute inset-y-0 right-0 grid w-11 place-items-center text-white/50 hover:text-white"
        >
          <X className="size-4" />
        </button>
      )}
    </form>
  );
}
