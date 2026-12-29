"use client";

import type { Track } from "@/components/audio/audio-store";
import type { KitAudio } from "@/lib/kit-pages";

// Audio rows (audio-kit.tsx) aur cards (audio-card.tsx) ke common hisse

/** Row → player ka track. Mega / Drive wali file ka src nahi, woh queue mein nahi aati */
export const toTrack = (item: KitAudio, kit: Track["kit"]): Track | null =>
  item.src ? { id: item.id, title: item.title, subtitle: item.subtitle, src: item.src, image: item.image, kit } : null;
export const tracksOf = (items: KitAudio[], kit: Track["kit"]) => items.map((i) => toTrack(i, kit)).filter((t): t is Track => t !== null);

export const formatSeconds = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Purani files (waveform ke bina): har baar same naqli bars (0.15–1), id se */
export function fakeWave(id: string, bars: number) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  let a = h >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Array.from({ length: bars }, (_, i) => Math.min(1, Math.max(0.15, (Math.sin((i / bars) * Math.PI) * 0.45 + 0.35) * (0.55 + r() * 0.9))));
}

/** Waveform ki bars 0–1: asli peaks (upload pe bane) ko `bars` mein, warna naqli */
export function waveBars(item: KitAudio, bars: number) {
  const p = item.peaks;
  if (!p?.length) return fakeWave(item.id, bars);
  const max = Math.max(1, ...p);
  return Array.from({ length: bars }, (_, i) => Math.max(0.08, p[Math.min(p.length - 1, Math.floor((i / bars) * p.length))] / max));
}

/** "Now playing": teen uchhalti bars */
export function Equalizer() {
  return (
    <span className="flex h-3.5 items-end gap-[3px]">
      {[0, 1, 2].map((i) => (
        <span key={i} className="eq-bar w-[3px] rounded-full bg-current" style={{ animationDelay: `${i * 0.18}s` }} />
      ))}
    </span>
  );
}
