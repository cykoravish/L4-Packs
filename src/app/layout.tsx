import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { preconnect } from "react-dom";
import "./globals.css";
import "./site.css";
import { MEDIA_URL } from "@/lib/media";
import { PERF_SCRIPT } from "@/lib/perf-mode";
import { DEFAULT_OG_IMAGE, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/seo";

// Fonts project ke andar hi hain (src/app/fonts, latin variable woff2). Pehle next/font/google tha:
// dev server start hote waqt Google tak na pahunch paaye toh chupchaap Arial jaisa fallback lag jaata tha.
const bricolage = localFont({
  src: "./fonts/bricolage-grotesque.woff2",
  variable: "--font-bricolage",
  weight: "200 800",
  display: "swap",
});

const geist = localFont({
  src: "./fonts/geist.woff2",
  variable: "--font-geist",
  weight: "100 900",
  display: "swap",
});

const geistMono = localFont({
  src: "./fonts/geist-mono.woff2",
  variable: "--font-geist-mono",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  // relative URLs (og:image, canonical) isse poore https://l4packs.com/... bante hain
  metadataBase: new URL(SITE_URL),
  title: {
    default: "L4PACKS — Free Scenepacks & Clip Packs for Editors",
    template: "%s · L4PACKS",
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: ["scenepacks", "clip packs", "anime scenepacks", "4k scenepacks", "editing", "video editors"],
  // Link preview (Discord / WhatsApp / Telegram): pages apna title / image / canonical pageMeta() se dete hain.
  // canonical / og:url yahan nahi: layout ki value har us page pe lag jaati jo apni na de.
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_US",
    title: "L4PACKS — Free Scenepacks & Clip Packs for Editors",
    description: SITE_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "L4PACKS — Free Scenepacks & Clip Packs for Editors",
    description: SITE_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE.url],
  },
};

export const viewport: Viewport = {
  themeColor: "#09090a",
  colorScheme: "dark",
};

// Naye deploy ke baad purani CSS files hat jaati hain. Phone ne purana HTML (cache / band tab) dobara khola toh
// woh purani CSS maangta hai → 404 → page bina style ke dikhta hai. Ye check karta hai ki CSS laga ya nahi
// (globals.css ka --gutter); nahi laga toh ek baar reload (naya HTML + nayi CSS). 60 s guard = reload loop nahi.
const STYLE_GUARD = `(function(){var K="l4-css-reload";function ok(){return getComputedStyle(document.documentElement).getPropertyValue("--gutter").trim()!==""}function fix(){if(ok())return;try{var t=+sessionStorage.getItem(K)||0;if(Date.now()-t<6e4)return;sessionStorage.setItem(K,String(Date.now()))}catch(e){return}location.reload()}addEventListener("error",function(e){var l=e.target;if(l&&l.tagName==="LINK"&&l.rel==="stylesheet")setTimeout(fix,0)},true);addEventListener("load",fix);addEventListener("pageshow",function(e){if(e.persisted)fix()})})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  // posters media.l4packs.com se aate hain: HTML aate hi wahan ka connection (DNS + TLS) shuru, pehli image ka wait kam
  if (MEDIA_URL) preconnect(MEDIA_URL);
  return (
    <html
      lang="en"
      // Inline scripts paint se pehle data-perf / data-announce-off laga sakte hain
      suppressHydrationWarning
      className={`${bricolage.variable} ${geist.variable} ${geistMono.variable} antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: PERF_SCRIPT + STYLE_GUARD }} />
      </head>
      <body className="min-h-dvh overflow-x-clip">
        {children}
        {/* Testing site (scripts/deploy-staging.mjs): koi ise live na samjhe. Live pe yeh dikhta nahi. */}
        {process.env.NEXT_PUBLIC_STAGING && (
          <p className="pointer-events-none fixed bottom-3 left-3 z-[70] rounded-md bg-amber-300 px-2 py-1 text-[11px] font-bold text-black">
            STAGING: test site
          </p>
        )}
      </body>
    </html>
  );
}
