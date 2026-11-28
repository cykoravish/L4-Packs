import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";
import { ThemeSwitcher } from "@/components/layout/theme-switcher";
import { themeInitScript } from "@/lib/themes";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  display: "swap",
});

const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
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
  themeColor: "#0a0908",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      // data-theme is set by the inline script before hydration
      suppressHydrationWarning
      className={`${bricolage.variable} ${geist.variable} ${geistMono.variable} antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-dvh overflow-x-clip">
        {children}
        <ThemeSwitcher />
      </body>
    </html>
  );
}
