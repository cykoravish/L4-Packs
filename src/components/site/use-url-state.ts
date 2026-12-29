"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";

/** URL hamne ya Next ne badla: sab lists dobara padhein */
const CHANGED = "l4:url";
const subscribe = (onChange: () => void) => {
  window.addEventListener("popstate", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
};

/** Isi page pe naye ?…= wala link (menu, search palette): lists ko batao. SiteShell mein ek baar, <Suspense> ke andar */
export function UrlWatcher() {
  const params = useSearchParams().toString();
  useEffect(() => {
    window.dispatchEvent(new Event(CHANGED));
  }, [params]);
  return null;
}

const TEXT_MAX = 100;

/**
 * Lists ke filters URL mein (client, 26 Dec): refresh, Back aur share pe wahi search, filters, sort aur page.
 * Static page rehta hai: server pe `defaults`, browser mein hydration ke baad URL wali values. Default value URL mein nahi likhi
 * jaati. Hydration ke liye `defaults` component ke bahar banao.
 *
 * `set` = ek ya zyada values. "page" ke alawa kuch bhi badle toh list phir pehle page se.
 */
export function useUrlState<K extends string>(defaults: Record<K, string>) {
  const search = useSyncExternalStore(subscribe, () => window.location.search, () => "");
  // Abhi likha hua, URL mein thodi der mein jaayega. URL kisi aur ne badla ho toh yeh bekaar
  const [draft, setDraft] = useState<{ search: string; values: Record<K, string> } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const keys = Object.keys(defaults) as K[];
  const params = new URLSearchParams(search);
  const fromUrl = Object.fromEntries(keys.map((k) => [k, params.get(k)?.slice(0, TEXT_MAX) ?? defaults[k]])) as Record<K, string>;
  const values = draft && draft.search === search ? draft.values : fromUrl;

  const set = (patch: Partial<Record<K, string>>) => {
    const next = { ...values, ...("page" in defaults && !("page" in patch) ? { page: "1" } : {}), ...patch } as Record<K, string>;
    setDraft({ search, values: next });
    clearTimeout(timer.current);
    // Likhte waqt har akshar pe URL nahi (Safari 30 second mein 100 baar hi deta hai)
    timer.current = setTimeout(() => write(defaults, next), "q" in patch ? 300 : 0);
  };
  const changed = keys.filter((k) => k !== "page" && k !== "sort" && values[k].trim() !== defaults[k]);

  return {
    values,
    set,
    /** Kitne filters lage hain (sort aur page nahi ginte) */
    active: changed.length,
    /** Sab filters hatao (sort bhi) */
    clear: () => set(defaults),
  };
}

function write<K extends string>(defaults: Record<K, string>, values: Record<K, string>) {
  const { pathname, search, hash } = window.location;
  const params = new URLSearchParams(search);
  for (const k of Object.keys(defaults) as K[]) {
    if (values[k].trim() === defaults[k]) params.delete(k);
    else params.set(k, values[k]);
  }
  const query = params.toString();
  // Next is badlav ko khud samajhta hai (useSearchParams, Back button)
  window.history.replaceState(null, "", `${pathname}${query ? `?${query}` : ""}${hash}`);
  window.dispatchEvent(new Event(CHANGED));
}

/** URL mein kuch bhi likha ho sakta hai: sirf jaani hui value, warna default */
export const oneOf = <T extends string>(value: string, allowed: readonly T[], fallback: T): T => (allowed.includes(value as T) ? (value as T) : fallback);

/** "Show more" kitni baar daba: 1 se shuru, had ke saath */
export const pageOf = (value: string) => Math.min(200, Math.max(1, Math.trunc(Number(value)) || 1));
