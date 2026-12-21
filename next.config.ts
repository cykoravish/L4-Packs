import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

// `next dev` / `next build` mein bhi Cloudflare bindings (env.DB = local D1) mil jaayein
initOpenNextCloudflareForDev();

const nextConfig: NextConfig = {
  // cacheComponents band hai: Cloudflare (OpenNext) pe abhi hang hota hai (opennextjs-cloudflare PR #1318).
  // Iski jagah purana model: unstable_cache + `revalidate` (ISR). partialPrefetching bhi isi pe depend karta tha.
  reactCompiler: true,
  // Build mein static pages sirf 2 workers banayein: har worker apna workerd (local D1) chalata hai,
  // 7 workers pe 8 GB laptop ki RAM khatam ho gayi thi (21 Dec deploy, out of memory).
  experimental: { cpus: 2 },
  // /lab (redesign concepts) 11 Dec ko hat gaya, naya design ab asli pages pe hai.
  // Client ko bheje gaye purane links naye pages pe jaayein.
  async redirects() {
    return [
      { source: "/lab/c/source/:slug", destination: "/source/:slug", permanent: true },
      // Upload ab admin panel mein hai (15 Dec)
      { source: "/account/uploads/new", destination: "/admin/upload/pack", permanent: false },
      { source: "/lab/:path*", destination: "/", permanent: true },
    ];
  },
  // Staging (npm run deploy:staging) Google mein na aaye
  async headers() {
    if (!process.env.NEXT_PUBLIC_STAGING) return [];
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
  images: {
    // Server pe resize nahi: images seedha TMDB / AniList / R2 CDN se aati hain (src/lib/image-loader.ts)
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
    // Required in Next 16. Keep the list short to limit optimisation variants.
    qualities: [60, 75, 85],
    // Kam widths = chhota srcset. Homepage ke 208 images ka srcset hi ~250 KB HTML tha (8 + 7 widths each).
    // Posters 140–252 px ke hain (2x screen pe ~500), backdrops full width.
    deviceSizes: [640, 828, 1080, 1280, 1920],
    imageSizes: [96, 160, 256, 384],
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      // Apna R2 media bucket (src/lib/media.ts)
      new URL("https://media.l4packs.com/**"),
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
