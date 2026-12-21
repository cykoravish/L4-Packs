"use client";

import { useState, useSyncExternalStore } from "react";

const noSubscribe = () => () => {};

/**
 * Kit pages ka search box jo URL ke `?q=` se shuru ho (Discord bot D3 ka "Open on L4Packs" button: /music?q=…).
 * Server pe khaali (page static rehta hai, poori list HTML mein), browser mein hydration ke baad URL wali value.
 * Member kuch type kare toh wahi chalta hai.
 */
export function useUrlQuery(): [string, (v: string) => void] {
  const fromUrl = useSyncExternalStore(noSubscribe, () => new URLSearchParams(window.location.search).get("q")?.slice(0, 100) ?? "", () => "");
  const [typed, setTyped] = useState<string | null>(null);
  return [typed ?? fromUrl, setTyped];
}
