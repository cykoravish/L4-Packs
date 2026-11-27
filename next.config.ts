import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  images: {
    // Required in Next 16. Keep the list short to limit optimisation variants.
    qualities: [60, 75, 85],
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      // Mock data sources for the homepage preview. Real uploads will come from R2 later.
      new URL("https://image.tmdb.org/t/p/**"),
      new URL("https://s4.anilist.co/file/anilistcdn/**"),
      new URL("https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/**"),
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
