"use client";

import { useSyncExternalStore } from "react";
import { countView } from "@/components/site/view-beacon";

/**
 * Poore page ka ek hi audio player: ek waqt pe ek hi row bajti hai (music, SFX, voice lines).
 * Rows `play(id, src)` bulati hain; `usePlaying()` batata hai kaun baj raha hai, `useProgress(id)` kitna (0–1).
 */
let playing: string | null = null;
let progress = 0;
let audio: HTMLAudioElement | null = null;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((l) => l());

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function element() {
  if (audio) return audio;
  audio = new Audio();
  audio.preload = "none";
  audio.addEventListener("timeupdate", () => {
    if (!audio?.duration) return;
    progress = audio.currentTime / audio.duration;
    emit();
  });
  audio.addEventListener("ended", () => stop());
  // File na chale (hata di gayi, network): row wapas normal
  audio.addEventListener("error", () => stop());
  return audio;
}

export function play(id: string, src: string) {
  const a = element();
  if (playing !== id) {
    a.src = src;
    progress = 0;
  }
  playing = id;
  emit();
  // Kit item ka "view" = pehli baar sunna (din mein ek baar)
  countView("resource", id);
  a.play().catch(() => stop());
}

export function stop() {
  audio?.pause();
  playing = null;
  progress = 0;
  emit();
}

/** Jo row abhi baj rahi hai (server pe aur khaamosh hone pe null) */
export function usePlaying() {
  return useSyncExternalStore(
    subscribe,
    () => playing,
    () => null,
  );
}

/** Is row ka progress 0–1 (baaki rows ke liye 0, taaki unka re-render na ho) */
export function useProgress(id: string) {
  return useSyncExternalStore(
    subscribe,
    () => (playing === id ? progress : 0),
    () => 0,
  );
}
