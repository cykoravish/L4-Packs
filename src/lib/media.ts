// Apni images R2 (`l4packs-media` bucket) se, `media.l4packs.com` pe. TMDB / AniList / Steam ki
// original image ek baar `npm run media:sync` (scripts/media-sync.ts) se WebP mein 3 sizes + ek
// link-preview JPEG bankar upload hoti hai. Yahan sirf URL → R2 key ka hisaab hai, koi lookup table
// nahi (client bundle mein 274 URLs ka map nahi bhejna padta).
//
// R2 key: `<source>/<naam>/<width>.webp` aur `<source>/<naam>/og.jpg`
//   https://image.tmdb.org/t/p/w500/abc.jpg                        → tmdb/abc
//   https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx1-X.png → anilist/bx1-X
//   https://shared.akamai.steamstatic.com/.../apps/1174180/library_hero.jpg → steam/1174180-library_hero

/** R2 pe har image ki yeh widths hain (posters 2x screen pe ~500 px, backdrops 1280 tak) */
export const MEDIA_WIDTHS = [320, 640, 1280] as const;

/**
 * R2 bucket `l4packs-media` ka custom domain (Ravish ne 4 Dec ko dashboard se joda, TLS 1.2+).
 * `NEXT_PUBLIC_MEDIA_URL=` (khali) set karo toh images seedha TMDB / AniList / Steam se aati hain.
 */
export const MEDIA_URL = process.env.NEXT_PUBLIC_MEDIA_URL ?? "https://media.l4packs.com";

export function mediaKey(src: string): string | null {
  let m = src.match(/^https:\/\/image\.tmdb\.org\/t\/p\/[^/]+\/([\w-]+)\.\w+$/);
  if (m) return `tmdb/${m[1]}`;
  m = src.match(/^https:\/\/s4\.anilist\.co\/file\/anilistcdn\/.+\/([\w-]+)\.\w+$/);
  if (m) return `anilist/${m[1]}`;
  m = src.match(/^https:\/\/shared\.akamai\.steamstatic\.com\/.+\/apps\/(\d+)\/([\w-]+)\.\w+$/);
  if (m) return `steam/${m[1]}-${m[2]}`;
  return null;
}

/** next/image loader ke liye: R2 pe sabse chhoti fit width, warna null */
export function mediaSrc(src: string, width: number): string | null {
  if (!MEDIA_URL) return null;
  const key = mediaKey(src);
  if (!key) return null;
  const w = MEDIA_WIDTHS.find((x) => x >= width) ?? MEDIA_WIDTHS[MEDIA_WIDTHS.length - 1];
  return `${MEDIA_URL}/${key}/${w}.webp`;
}

/** Link preview (og:image) ke liye 1200×630 JPEG, L4 mark ke saath; R2 pe nahi toh null */
export function mediaOg(src: string): string | null {
  const key = MEDIA_URL ? mediaKey(src) : null;
  return key ? `${MEDIA_URL}/${key}/og.jpg` : null;
}
