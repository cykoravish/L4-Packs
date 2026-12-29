// next/image ka custom loader: server pe image resize NAHI karte (Cloudflare Images ka paisa lagta hai,
// aur local mein har image 2–5 sec leti thi). Iski jagah seedha source CDN ka sahi size maangte hain.
// - TMDB khud har size deta hai (w92 … w1280), toh width ke hisaab se sabse chhota fit size chunte hain.
//   Badi width pe bhi w1280 hi (pehle "original" jaata tha: hero backdrop 650 KB).
// - AniList / Steam / apni static files waise hi jaati hain (unka ek hi size hota hai). Pehle inpe `?w=` lagta
//   tha — CDN usko ignore karta hai, par browser ke liye har width alag URL thi, toh ek hi 550 KB image
//   2–3 baar download hoti thi. Ab URL same rehta hai, toh ek baar.
// - Sabse pehle apna R2 (media.l4packs.com, src/lib/media.ts): image wahan WebP mein 320/640/1280 pe hai.

import { mediaSrc } from "./media";

const TMDB_WIDTHS = [92, 154, 185, 342, 500, 780, 1280];

export default function imageLoader({ src, width }: { src: string; width: number; quality?: number }) {
  const r2 = mediaSrc(src, width);
  if (r2) return r2;
  // Cast ki photo: TMDB ke profile sizes alag hote hain (w185, phir seedha h632)
  if (src.startsWith("https://image.tmdb.org/t/p/h632/")) return width <= 185 ? src.replace("/h632/", "/w185/") : src;
  const tmdb = src.match(/^https:\/\/image\.tmdb\.org\/t\/p\/[^/]+\/(.+)$/);
  if (tmdb) {
    const size = TMDB_WIDTHS.find((w) => w >= width) ?? 1280;
    return `https://image.tmdb.org/t/p/w${size}/${tmdb[1]}`;
  }
  return src;
}
