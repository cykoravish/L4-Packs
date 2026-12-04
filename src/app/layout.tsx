import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { preconnect } from "react-dom";
import "./globals.css";
import { Splash, SplashGate } from "@/components/layout/splash";
import { MEDIA_URL } from "@/lib/media";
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

export default function RootLayout({ children }: LayoutProps<"/">) {
  // posters media.l4packs.com se aate hain: HTML aate hi wahan ka connection (DNS + TLS) shuru, pehli image ka wait kam
  if (MEDIA_URL) preconnect(MEDIA_URL);
  return (
    <html
      lang="en"
      // SplashGate paint se pehle html pe `no-splash` laga sakta hai
      suppressHydrationWarning
      className={`${bricolage.variable} ${geist.variable} ${geistMono.variable} antialiased`}
    >
      <head>
        <SplashGate />
      </head>
      <body className="min-h-dvh overflow-x-clip">
        <Splash />
        {children}
      </body>
    </html>
  );
}
