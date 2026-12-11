import type { Pack } from "@/lib/mock-data";
import { hasClipLibrary } from "@/lib/pack-meta";

/**
 * Alag-alag files wale clip pack ke clips (client spec §2–3, docs/pack-system-spec.md).
 * Asli data baad mein `pack_clips` table se aayega (number, file_key, size_bytes, crc32, duration, thumb_key).
 * Abhi mock: har pack ke liye same output (seeded), aur saare clips ka size mila ke pack ka size banta hai.
 */
export type Clip = {
  /** 1 se shuru; UI mein "07" */
  n: number;
  seconds: number;
  /** "0:04" */
  duration: string;
  sizeMb: number;
  /** Mock thumbnail ka crop (sab clips ek hi frame se, alag jagah se kati hui) */
  crop: string;
};

function seeded(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clipsFor(pack: Pack): Clip[] {
  if (!hasClipLibrary(pack) || !pack.clips) return [];
  const r = seeded(`clips:${pack.id}`);
  const raw = Array.from({ length: pack.clips }, (_, i) => {
    const seconds = 2 + Math.floor(r() * 8);
    const crop = `${Math.round(r() * 100)}% ${Math.round(20 + r() * 60)}%`;
    return { n: i + 1, seconds, crop, weight: seconds * (0.8 + r() * 0.4) };
  });
  // Saare clips ka size mila ke pack ka size (MB, 1 decimal)
  const total = raw.reduce((s, c) => s + c.weight, 0);
  const packMb = pack.sizeGb * 1024;
  return raw.map(({ weight, ...c }) => ({
    ...c,
    duration: `0:${String(c.seconds).padStart(2, "0")}`,
    sizeMb: Math.max(0.5, Math.round((weight / total) * packMb * 10) / 10),
  }));
}

/** "48.2 MB" / "1.21 GB" */
export function formatMb(mb: number) {
  return mb >= 1024 ? `${(mb / 1024).toFixed(2)} GB` : `${mb.toFixed(mb >= 100 ? 0 : 1)} MB`;
}
