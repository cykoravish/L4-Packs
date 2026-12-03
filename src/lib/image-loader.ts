// next/image ka custom loader: server pe image resize NAHI karte (Cloudflare Images ka paisa lagta hai,
// aur local mein har image 2–5 sec leti thi). Iski jagah seedha source CDN ka sahi size maangte hain.
// - TMDB khud har size deta hai (w92 … w1280), toh width ke hisaab se sabse chhota fit size chunte hain.
// - AniList / Steam / apni static files waise hi jaati hain (unka ek hi size hota hai).
// Baad mein R2 uploads ke liye: upload ke time sharp se 2–3 size banenge, aur yahin unka URL chunenge.

const TMDB_WIDTHS = [92, 154, 185, 342, 500, 780, 1280];

export default function imageLoader({ src, width }: { src: string; width: number; quality?: number }) {
  const tmdb = src.match(/^https:\/\/image\.tmdb\.org\/t\/p\/[^/]+\/(.+)$/);
  if (tmdb) {
    const size = TMDB_WIDTHS.find((w) => w >= width);
    return `https://image.tmdb.org/t/p/${size ? `w${size}` : "original"}/${tmdb[1]}`;
  }
  // Next chahta hai ki loader width use kare; yeh CDNs query ko ignore karte hain, toh ?w= safe hai
  return src.startsWith("/") ? src : `${src}${src.includes("?") ? "&" : "?"}w=${width}`;
}
