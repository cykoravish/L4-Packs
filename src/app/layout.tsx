import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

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
  title: {
    default: "L4PACKS — Free Scenepacks & Clip Packs for Editors",
    template: "%s · L4PACKS",
  },
  description:
    "Free 4K and 1080p scenepacks and clip packs from anime, movies, TV series and games. Search a character, preview and download in seconds.",
  keywords: ["scenepacks", "clip packs", "anime scenepacks", "4k scenepacks", "editing", "video editors"],
};

export const viewport: Viewport = {
  themeColor: "#09090a",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${bricolage.variable} ${geist.variable} ${geistMono.variable} antialiased`}
    >
      <body className="min-h-dvh overflow-x-clip">{children}</body>
    </html>
  );
}
