/**
 * Account pages ka mock data (12 Dec, client point 12). Phase E mein yeh D1 se aayega:
 * `downloads` (user + pack + kya liya + kab), `saved_packs`, uploads = packs.uploaded_by, settings.
 * Har user ko abhi same demo data dikhta hai.
 */
import { packs, type Pack } from "./mock-data";
import { clipsFor } from "./mock-clips";

export type DownloadKind = "video" | "full-zip" | "clips";

export type DownloadEntry = {
  id: string;
  pack: Pack;
  kind: DownloadKind;
  /** kind "clips": kaunse clip numbers */
  clips?: number[];
  sizeGb: number;
  /** Kitne ghante pehle (mock) */
  hoursAgo: number;
};

/** Deterministic chhota random (har render same) */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let history: DownloadEntry[] | undefined;
export function downloadHistory(): DownloadEntry[] {
  if (history) return history;
  const r = seeded(4242);
  const pool = packs.filter((_, i) => i % 7 === 3).slice(0, 60);
  // Har teesri entry alag-clips wala pack: history mein "5 clips" / "Full ZIP" bhi dikhein
  const separate = packs.filter((p) => p.format === "separate").slice(0, 30);
  // Aaj 2 (free meter: 2 of 5 used), kal 3, phir pichhle 3 hafte
  const hours = [1, 5, 26, 30, 41, 52, 75, 98, 120, 145, 170, 200, 236, 290, 330, 380, 430, 470];
  history = hours.map((h, i) => {
    const list = i % 3 === 1 ? separate : pool;
    const pack = list[Math.floor(r() * list.length)];
    let kind: DownloadKind = "video";
    let clips: number[] | undefined;
    let sizeGb = pack.sizeGb;
    if (pack.type === "clippack" && pack.format === "separate") {
      if (r() < 0.55) {
        const all = clipsFor(pack);
        const count = 2 + Math.floor(r() * 6);
        const start = Math.floor(r() * Math.max(1, all.length - count));
        const picked = all.slice(start, start + count);
        clips = picked.map((c) => c.n);
        kind = "clips";
        sizeGb = Math.round((picked.reduce((n, c) => n + c.sizeMb, 0) / 1024) * 10) / 10;
      } else kind = "full-zip";
    }
    return { id: `dl-${i}`, pack, kind, clips, sizeGb, hoursAgo: h };
  });
  return history;
}

/** Pack page ka "Save" (dil) yahan aata hai */
export const savedPacks = () => packs.filter((_, i) => i % 41 === 5).slice(0, 8);

export type UploadStatus = "published" | "review" | "draft";
export type UploadEntry = { pack: Pack; status: UploadStatus; daysAgo: number };

/** "My uploads": sirf creators / staff / owner ke liye (mock: L4 Team ke packs) */
export function myUploads(): UploadEntry[] {
  const mine = packs.filter((p) => p.credit === "L4 Team").slice(0, 14);
  return mine.map((pack, i) => ({
    pack,
    status: i === 0 ? "draft" : i < 3 ? "review" : "published",
    daysAgo: i * 2 + (i % 3),
  }));
}

export const ageLabel = (hours: number) =>
  hours < 1 ? "just now" : hours < 24 ? `${hours}h ago` : hours < 48 ? "yesterday" : `${Math.floor(hours / 24)}d ago`;
