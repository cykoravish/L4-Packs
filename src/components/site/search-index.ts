"use client";

import { useEffect, useState } from "react";
import type { SearchIndex } from "@/lib/search";

// Ek page session mein index ek hi baar aata hai: palette, hero search, /search sab isi promise ko share karte hain
let pending: Promise<SearchIndex> | null = null;
let loaded: SearchIndex | null = null;

function load() {
  pending ??= fetch("/api/search-index")
    .then((r) => {
      if (!r.ok) throw new Error(`search index ${r.status}`);
      return r.json() as Promise<SearchIndex>;
    })
    .then((index) => (loaded = index))
    .catch((e) => {
      // Agli baar dobara try ho
      pending = null;
      throw e;
    });
  return pending;
}

/**
 * Search index. `enabled` false ho toh kuch nahi laata (band palette, khaali search box): pehli visit pe
 * bekaar ka JSON nahi. Aane tak null.
 */
export function useSearchIndex(enabled = true) {
  const [index, setIndex] = useState<SearchIndex | null>(loaded);
  useEffect(() => {
    if (!enabled || index) return;
    let live = true;
    load()
      .then((i) => live && setIndex(i))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [enabled, index]);
  return index;
}
