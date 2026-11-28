"use client";

import { useSyncExternalStore } from "react";

// Ek waqt pe sirf ek audio "play" ho: poore page ke rows yahi chhota store share karte hain
let playing: string | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setPlaying(id: string | null) {
  playing = id;
  listeners.forEach((l) => l());
}

/** The id of the row that is playing right now (null on the server and when nothing plays) */
export function usePlaying() {
  return useSyncExternalStore(
    subscribe,
    () => playing,
    () => null,
  );
}
