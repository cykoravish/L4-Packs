"use client";

import { Fragment, useId, useRef, useState } from "react";
import Image from "next/image";
import { LoaderCircle, Plus } from "lucide-react";
import { input } from "@/components/site/form-bits";
import { cn } from "@/lib/utils";

export type PickItem = { key: string; title: string; sub?: string; image?: string | null; add?: boolean; /** List mein iske upar chhoti heading (pehle wale se alag ho tab) */ group?: string };

/** 2:3 poster ya 3:4 photo, na ho toh pehla akshar */
export function PickThumb({ item, className }: { item: Pick<PickItem, "title" | "image" | "add">; className?: string }) {
  return (
    <span className={cn("relative grid shrink-0 place-items-center overflow-hidden rounded-md bg-white/[0.07] text-[13px] font-semibold text-white/50", className)}>
      {item.add ? <Plus className="size-4 text-accent-300" /> : item.image ? <Image src={item.image} alt="" fill sizes="48px" className="object-cover" /> : item.title.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** Likho → list se chuno. Upar / neeche arrow, Enter, Esc bhi chalte hain. Dhoondhna parent karta hai. */
export function PickBox({
  label,
  hint,
  placeholder,
  query,
  onQuery,
  items,
  loading,
  empty,
  autoFocus,
  onPick,
}: {
  label: string;
  hint?: React.ReactNode;
  placeholder: string;
  query: string;
  onQuery: (q: string) => void;
  items: PickItem[];
  loading?: boolean;
  /** Kuch na mile toh */
  empty: React.ReactNode;
  autoFocus?: boolean;
  onPick: (key: string) => void;
}) {
  const id = useId();
  const list = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const on = Math.min(at, items.length - 1);

  const move = (to: number) => {
    setAt(to);
    list.current?.querySelector(`[data-at="${to}"]`)?.scrollIntoView({ block: "nearest" });
  };
  const pick = (i: PickItem) => {
    setOpen(false);
    onPick(i.key);
  };

  return (
    <div className="relative min-w-0" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <label htmlFor={id} className="mb-1.5 block text-[12.5px] font-medium text-white/75">
        {label}
      </label>
      <input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open && on >= 0 ? `${id}-${on}` : undefined}
        aria-autocomplete="list"
        autoComplete="off"
        autoFocus={autoFocus}
        value={query}
        placeholder={placeholder}
        maxLength={80}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onChange={(e) => {
          onQuery(e.target.value);
          setAt(0);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
            if (items.length) move((on + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length);
          } else if (e.key === "Enter") {
            e.preventDefault();
            if (open && items[on] && !loading) pick(items[on]);
          } else if (e.key === "Escape") setOpen(false);
        }}
        className={cn(input, "text-[16px] sm:text-[14px]")}
      />
      {open && (
        <div className="absolute inset-x-0 top-full z-20 mt-1.5 overflow-hidden rounded-xl border border-white/12 bg-ink-900 shadow-[0_18px_40px_rgb(0_0_0/0.6)]">
          {items.length > 0 ? (
            <ul ref={list} id={`${id}-list`} role="listbox" aria-label={label} className={cn("max-h-72 overflow-y-auto overscroll-contain p-1.5", loading && "opacity-50")}>
              {items.map((i, n) => (
                <Fragment key={i.key}>
                {i.group && i.group !== items[n - 1]?.group && (
                  <li role="presentation" className="px-2 pt-2 pb-1 text-[11.5px] font-medium text-white/50">
                    {i.group}
                  </li>
                )}
                <li
                  data-at={n}
                  id={`${id}-${n}`}
                  role="option"
                  aria-selected={n === on}
                  // Focus input mein hi rahe, warna click se pehle list band ho jaati
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseMove={() => n !== at && setAt(n)}
                  onClick={() => !loading && pick(i)}
                  className={cn("flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5", n === on && "bg-white/[0.07]")}
                >
                  <PickThumb item={i} className="h-11 w-8" />
                  <span className="min-w-0">
                    <span className="block truncate text-[13.5px] text-white/90">{i.title}</span>
                    {i.sub && <span className="block truncate text-[12px] text-white/50">{i.sub}</span>}
                  </span>
                </li>
                </Fragment>
              ))}
            </ul>
          ) : (
            <div className="flex items-center gap-2 px-3.5 py-3 text-[13px] leading-relaxed text-white/60">
              {loading ? (
                <>
                  <LoaderCircle className="size-4 animate-spin" /> Searching
                </>
              ) : (
                <div>{empty}</div>
              )}
            </div>
          )}
        </div>
      )}
      {hint && <div className="mt-1.5 text-[11.5px] leading-snug text-white/45">{hint}</div>}
    </div>
  );
}

/** Chuna hua: photo + naam + "Change" */
export function Picked({ label, item, hint, onChange }: { label: string; item: PickItem; hint?: string; onChange: () => void }) {
  return (
    <div className="min-w-0">
      <p className="mb-1.5 text-[12.5px] font-medium text-white/75">{label}</p>
      <div className="flex min-h-[60px] items-center gap-3 rounded-xl border border-accent-400/40 bg-[#0f1011] py-2 pr-2 pl-2.5">
        <PickThumb item={item} className="h-11 w-8" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-medium text-white">{item.title}</span>
          {item.sub && <span className="block truncate text-[12px] text-white/50">{item.sub}</span>}
        </span>
        <button type="button" onClick={onChange} aria-label={`Change ${label.toLowerCase()}`} className="h-9 shrink-0 rounded-lg px-2.5 text-[12.5px] text-white/60 transition-colors hover:bg-white/[0.06] hover:text-white">
          Change
        </button>
      </div>
      {hint && <p className="mt-1.5 text-[11.5px] leading-snug text-white/45">{hint}</p>}
    </div>
  );
}
