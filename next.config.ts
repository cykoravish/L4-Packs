import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

// `next dev` / `next build` mein bhi Cloudflare bindings (env.DB = local D1) mil jaayein
initOpenNextCloudflareForDev();

const nextConfig: NextConfig = {
  // cacheComponents band hai: Cloudflare (OpenNext) pe abhi hang hota hai (opennextjs-cloudflare PR #1318).
  // Iski jagah purana model: unstable_cache + `revalidate` (ISR). partialPrefetching bhi isi pe depend karta tha.
  reactCompiler: true,
  images: {
    // Server pe resize nahi: images seedha TMDB / AniList / R2 CDN se aati hain (src/lib/image-loader.ts)
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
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
