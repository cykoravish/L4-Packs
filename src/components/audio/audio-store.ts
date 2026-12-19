"use client";

import { useSyncExternalStore } from "react";
import { countView } from "@/components/site/view-beacon";

/**
 * Poori site ka ek hi audio player (music, SFX, voice lines). Neeche ka `AudioDock` (client, 18 Dec) isi ko chalata hai:
 * play / pause, pichhla / agla, seek, volume. Module mein rehta hai, isliye dusre page pe jaane pe bhi bajta rehta hai.
 * Row `play(track, queue)` bulati hai: queue = us list ki baaki rows usi order mein (agla / pichhla inhi mein).
 */
export type Track = {
  id: string;
  title: string;
  subtitle: string;
  src: string;
  image?: string;
  /** Kahan se aaya: dock ka chhota label */
  kit: "music" | "sfx" | "voice-line";
};

type State = {
  track: Track | null;
  queue: Track[];
  paused: boolean;
  time: number;
  duration: number;
  volume: number;
  /** Music: khatam hone pe agla track khud. SFX / voice lines nahi (chhote hote hain, lagatar bajna shor hai) */
  autoNext: boolean;
};

let state: State = { track: null, queue: [], paused: true, time: 0, duration: 0, volume: 1, autoNext: false };
let audio: HTMLAudioElement | null = null;
const listeners = new Set<() => void>();

const set = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const VOLUME_KEY = "l4:volume";

function element() {
  if (audio) return audio;
  audio = new Audio();
  audio.preload = "none";
  try {
    const v = Number(localStorage.getItem(VOLUME_KEY));
    if (v > 0 && v <= 1) audio.volume = v;
  } catch {}
  state = { ...state, volume: audio.volume };
  audio.addEventListener("timeupdate", () => audio && set({ time: audio.currentTime }));
  audio.addEventListener("durationchange", () => audio && set({ duration: Number.isFinite(audio.duration) ? audio.duration : 0 }));
  audio.addEventListener("play", () => set({ paused: false }));
  audio.addEventListener("pause", () => set({ paused: true }));
  audio.addEventListener("ended", () => {
    if (state.autoNext && index() < state.queue.length - 1) next();
    else set({ paused: true, time: 0 });
  });
  // File na chale (hata di gayi, network): dock band
  audio.addEventListener("error", () => state.track && close());
  return audio;
}

const index = () => state.queue.findIndex((t) => t.id === state.track?.id);

function load(track: Track) {
  const a = element();
  a.src = track.src;
  set({ track, time: 0, duration: 0, paused: false });
  // Kit item ka "view" = pehli baar sunna (din mein ek baar)
  countView("resource", track.id);
  a.play().catch(() => set({ paused: true }));
}

/** Row se: naya track (queue ke saath), ya wahi track ho toh play / pause */
export function play(track: Track, queue: Track[] = [track], autoNext = false) {
  if (state.track?.id === track.id) return toggle();
  state = { ...state, queue: queue.some((t) => t.id === track.id) ? queue : [track], autoNext };
  load(track);
}

export function toggle() {
  const a = element();
  if (!state.track) return;
  if (a.paused) a.play().catch(() => set({ paused: true }));
  else a.pause();
}

export function next() {
  const t = state.queue[index() + 1];
  if (t) load(t);
}

/** 3 sec se aage baj chuka ho toh shuru se, warna pichhla (music players jaisa) */
export function prev() {
  const a = element();
  const t = state.queue[index() - 1];
  if (a.currentTime > 3 || !t) {
    a.currentTime = 0;
    return set({ time: 0 });
  }
  load(t);
}

export function seek(seconds: number) {
  const a = element();
  if (!state.track || !Number.isFinite(seconds)) return;
  a.currentTime = Math.max(0, Math.min(seconds, state.duration || seconds));
  set({ time: a.currentTime });
}

export function setVolume(v: number) {
  const a = element();
  a.volume = Math.max(0, Math.min(1, v));
  try {
    if (a.volume > 0) localStorage.setItem(VOLUME_KEY, String(a.volume));
  } catch {}
  set({ volume: a.volume });
}

export function close() {
  audio?.pause();
  audio?.removeAttribute("src");
  set({ track: null, queue: [], paused: true, time: 0, duration: 0 });
}

/** Store ka ek hissa. Selector primitive / wahi object lautaye, warna har render naya. Server pe khaali state. */
const empty = state;
export function useAudio<T>(select: (s: State) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => select(state),
    () => select(empty),
  );
}

/** Jo row abhi load hai (baj rahi ho ya pause) */
export const useCurrentId = () => useAudio((s) => s.track?.id ?? null);

/** Is row ka progress 0–1 (baaki rows ke liye 0, taaki unka re-render na ho) */
export const useProgress = (id: string) => useAudio((s) => (s.track?.id === id && s.duration ? s.time / s.duration : 0));
