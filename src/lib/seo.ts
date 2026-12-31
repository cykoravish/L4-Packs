import type { Metadata } from "next";
import { mediaOg } from "./media";

// Link previews (Discord / WhatsApp / Telegram / X) ke liye common metadata.
// Har page `pageMeta()` use kare: Next metadata ko shallow merge karta hai, toh agar page sirf
// `openGraph: { title }` de, toh layout ki og:image gum ho jaati hai. Yeh helper har baar poora set deta hai.

export const SITE_URL = "https://l4packs.com";
export const SITE_NAME = "L4PACKS";
export const SITE_DESCRIPTION =
  "Free 4K and 1080p scenepacks and clip packs from anime, movies, TV series and games. Search a character, preview and download in seconds.";

/** Branded 1200×630 banner (public/og.jpg). Jis page ki apni image nahi, wahan yeh dikhta hai. */
export const DEFAULT_OG_IMAGE = {
  url: "/og.jpg",
  width: 1200,
  height: 630,
  alt: "L4PACKS — free scenepacks & clip packs for editors",
};

type OgImage = { url: string; width?: number; height?: number; alt?: string };

/**
 * Page ki apni preview image. R2 pe ho toh 1200×630 branded JPEG (kone mein L4 mark, scripts/media-sync.ts),
 * warna TMDB ki w780 (~100 KB). WhatsApp ~300 KB se badi image ka preview nahi dikhata,
 * aur TMDB "original" kai baar 500 KB+ hoti hai.
 */
export function ogImage(src: string, alt: string): OgImage {
  // Apni static file (jaise bina poster wale title ka fallback SVG): preview mein site ka banner
  if (src.startsWith("/") && !src.startsWith("/media/")) return DEFAULT_OG_IMAGE;
  const r2 = mediaOg(src);
  if (r2) return { url: r2, width: 1200, height: 630, alt };
  // Cast ki photo (h632) TMDB ke kisi bhi size mein milti hai
  return { url: src.replace(/^(https:\/\/image\.tmdb\.org\/t\/p\/)[^/]+\//, "$1w780/"), alt };
}

/** Pack ka apna text tabhi jab woh sach mein kuch bataye: "credit- xyz" jaisi chhoti line Google mein kaam ki nahi */
export const metaText = (own: string, fallback: string) => (own.trim().length >= 50 ? clip(own.trim().replace(/\s+/g, " ")) : fallback);
const clip = (s: string) => (s.length <= 160 ? s : `${s.slice(0, 157).replace(/\s+\S*$/, "")}…`);

/** Homepage: site ka naam, logo aur official profiles Google ko batata hai */
export const siteJson = (profiles: string[]) => ({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", "@id": `${SITE_URL}/#site`, name: "L4Packs", alternateName: ["L4PACKS", "L4 Scenepacks"], url: `${SITE_URL}/`, description: SITE_DESCRIPTION, publisher: { "@id": `${SITE_URL}/#org` } },
    { "@type": "Organization", "@id": `${SITE_URL}/#org`, name: "L4Packs", url: `${SITE_URL}/`, logo: `${SITE_URL}/icon.png`, sameAs: profiles },
  ],
});

/** Google ke result mein "Movies › Iron Man" wali patti. Kram: [naam, path] upar se neeche */
export const breadcrumbs = (...items: [string, string][]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [["Home", "/"] as [string, string], ...items].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE_URL}${path === "/" ? "" : path}` })),
});

/** Peeche ki badi dhundhli image: phone pe thodi chhoti chalti hai (opacity kam hai), 2x phone ko 1280 ki jagah 640 milti hai */
export const BACKDROP_SIZES = "(max-width: 640px) 75vw, 100vw";

export function pageMeta({
  title,
  description,
  path,
  image,
  type = "website",
}: {
  title: string;
  description: string;
  /** "/source/naruto" — canonical aur og:url (metadataBase se poora URL banta hai) */
  path: string;
  image?: OgImage;
  type?: "website" | "article";
}): Metadata {
  const images = [image ?? DEFAULT_OG_IMAGE];
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, siteName: SITE_NAME, type, locale: "en_US", images },
    twitter: { card: "summary_large_image", title, description, images: images.map((i) => i.url) },
  };
}
