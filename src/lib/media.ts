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
export const MEDIA_FILES = [...MEDIA_WIDTHS.map((w) => `${w}.webp`), "og.jpg"];

/**
 * R2 bucket `l4packs-media` ka custom domain (Ravish ne 4 Dec ko dashboard se joda, TLS 1.2+).
 * `NEXT_PUBLIC_MEDIA_URL=` (khali) set karo toh images seedha TMDB / AniList / Steam se aati hain.
 */
export const MEDIA_URL = process.env.NEXT_PUBLIC_MEDIA_URL ?? "https://media.l4packs.com";

/**
 * Admin se upload hui images DB mein "/media/img/<id>" likhi hoti hain. Live pe yeh bhi CDN se aati hain. Local aur
 * staging ke apne buckets hain: wahan app/media route deta hai (NEXT_PUBLIC_UPLOADS_URL=/media, dev mein apne aap).
 */
const UPLOADS_URL = process.env.NEXT_PUBLIC_UPLOADS_URL ?? (process.env.NODE_ENV === "development" ? "/media" : "https://media.l4packs.com");
const baseFor = (key: string) => (key.startsWith("img/") ? UPLOADS_URL : MEDIA_URL);

/**
 * Cast / crew ki photos R2 pe copy nahi hoti (import sirf URL rakhta hai), isliye seedha TMDB se. "h632" = TMDB ka profile photo
 * size; mediaKey isi se pehchaanta hai ki yeh R2 pe nahi milegi. Pehle w780 tha aur site har photo R2 pe dhoondhti thi (404, 29 Dec).
 */
export const personPhoto = (url: string | null) => url?.replace(/^(https:\/\/image\.tmdb\.org\/t\/p\/)[^/]+\//, "$1h632/") ?? null;

/** Cast / crew ki photo jo import deta hai: TMDB ki h632 ya AniList ki staff photo. mediaKey inhe jaan-bujh ke nahi maanta (R2 pe nahi hain) */
export const isPersonPhoto = (src: string) =>
  /^https:\/\/image\.tmdb\.org\/t\/p\/h632\/[\w-]+\.(jpg|jpeg|png|webp)$/.test(src) || /^https:\/\/s4\.anilist\.co\/file\/anilistcdn\/staff\/[\w/.-]+\.(jpg|jpeg|png|webp)$/.test(src);

export function mediaKey(src: string): string | null {
  let m = src.match(/^\/media\/(img\/[\w-]+)$/);
  if (m) return m[1];
  m = src.match(/^https:\/\/image\.tmdb\.org\/t\/p\/(?!h632\/)[^/]+\/([\w-]+)\.\w+$/);
  if (m) return `tmdb/${m[1]}`;
  m = src.match(/^https:\/\/s4\.anilist\.co\/file\/anilistcdn\/(?!staff\/).+\/([\w-]+)\.\w+$/);
  if (m) return `anilist/${m[1]}`;
  m = src.match(/^https:\/\/shared\.akamai\.steamstatic\.com\/.+\/apps\/(\d+)\/([\w-]+)\.\w+$/);
  if (m) return `steam/${m[1]}-${m[2]}`;
  return null;
}

/** Separate clips ke chhote thumbnails: ek hi size, upload ke waqt browser banata hai (lib/video-probe.ts) */
const CLIP_THUMB = /^\/media\/(clip\/[\w-]+\.webp)$/;
export const isClipThumb = (src: string) => CLIP_THUMB.test(src);

/** Packs / clips ke chhote silent preview videos (lib/preview-maker.ts), public */
const PREVIEW = /^\/media\/(preview\/[\w-]+\.(?:mp4|webm))$/;
export const isPreview = (src: string) => PREVIEW.test(src);
/** <video src> ke liye poora URL */
export const previewUrl = (src: string | null | undefined) => {
  const m = src?.match(PREVIEW);
  return m ? `${UPLOADS_URL}/${m[1]}` : null;
};

/** next/image loader ke liye: R2 pe sabse chhoti fit width, warna null */
export function mediaSrc(src: string, width: number): string | null {
  const clip = src.match(CLIP_THUMB);
  if (clip) return `${UPLOADS_URL}/${clip[1]}`;
  const key = mediaKey(src);
  const base = key && baseFor(key);
  if (!base) return null;
  const w = MEDIA_WIDTHS.find((x) => x >= width) ?? MEDIA_WIDTHS[MEDIA_WIDTHS.length - 1];
  return `${base}/${key}/${w}.webp`;
}

/** Link preview (og:image) ke liye 1200×630 JPEG, L4 mark ke saath; R2 pe nahi toh null */
export function mediaOg(src: string): string | null {
  const key = mediaKey(src);
  const base = key && baseFor(key);
  return base ? `${base}/${key}/og.jpg` : null;
}
