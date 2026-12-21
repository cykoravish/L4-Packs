// Bot ke messages ke links + images (D2 posts, D3 search). Next import nahi.

export const SITE = "https://l4packs.com";
const MEDIA = "https://media.l4packs.com";

/** Source page ka character anchor: site.ts characterSlug() jaisa ("Satoru Gojo" → "satoru-gojo") */
export const charSlug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

/**
 * DB ki image → Discord embed ke liye poora URL. Admin se upload hui (/media/img/<id>) = media domain ki WebP
 * (`og` = 1200×630 JPEG, L4 mark ke saath). TMDB / AniList / YouTube wale seedhe. Kuch aur (fallback svg) = null.
 */
export function imageUrl(src: string | null | undefined, size: 320 | 640 | 1280 | "og" = 640) {
  if (!src) return null;
  const own = src.match(/^\/media\/(img\/[\w-]+)$/);
  if (own) return `${MEDIA}/${own[1]}/${size === "og" ? "og.jpg" : `${size}.webp`}`;
  return /^https:\/\//.test(src) ? src : null;
}

export const sourceUrl = (slug: string, character?: string | null) => `${SITE}/source/${slug}${character ? `#c-${charSlug(character)}` : ""}`;
export const packUrl = (id: number) => `${SITE}/pack/${id}`;

/** Discord ka link button (style 5) */
export const linkButton = (label: string, url: string) => ({ type: 2, style: 5, label: label.slice(0, 80), url });
export const buttons = (...list: (Record<string, unknown> | null | false)[]) => [{ type: 1, components: list.filter(Boolean).slice(0, 5) }];

/** "2026-12-21 05:16:15" / ISO → Discord ka relative time (<t:…:R> = "2 hours ago", member ki apni bhasha mein) */
export function discordTime(dbTime: string | null) {
  if (!dbTime) return "";
  const ms = Date.parse(dbTime.endsWith("Z") || dbTime.includes("T") ? dbTime : `${dbTime.replace(" ", "T")}Z`);
  return Number.isFinite(ms) ? `<t:${Math.floor(ms / 1000)}:R>` : "";
}
