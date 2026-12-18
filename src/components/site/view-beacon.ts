"use client";

import { useEffect } from "react";

/**
 * Ek view gino (creator analytics). Ek browser mein ek item din mein ek hi baar (refresh / wapas aana dobara nahi ginta).
 * sendBeacon: page chhodte waqt bhi pahunchta hai, aur kuch rokta nahi.
 */
export function countView(kind: "pack" | "resource", id: string | number) {
  try {
    const key = `l4v:${kind}:${id}`;
    const today = new Date().toISOString().slice(0, 10);
    if (localStorage.getItem(key) === today) return;
    localStorage.setItem(key, today);
  } catch {
    // Private mode / storage band: phir bhi gino
  }
  const body = JSON.stringify({ kind, id: Number(id) });
  if (!navigator.sendBeacon?.("/api/view", new Blob([body], { type: "application/json" }))) {
    fetch("/api/view", { method: "POST", body, keepalive: true }).catch(() => {});
  }
}

/** Pack page pe: khulte hi ek view */
export function ViewBeacon({ kind, id }: { kind: "pack" | "resource"; id: string }) {
  useEffect(() => countView(kind, id), [kind, id]);
  return null;
}
