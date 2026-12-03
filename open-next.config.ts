// OpenNext ki config: Next app Cloudflare pe kaise chalegi.
// Incremental cache = build ke time bane pages (static / SSG) kahan se serve hon.
// Abhi: static assets cache (free, R2 nahi chahiye). Bane-banaye pages seedha assets se aate hain,
// Worker unhe dobara render nahi karta → kam CPU (free plan mein 10 ms / request).
// Kami: read-only hai, toh ISR (`revalidate`) pages deploy ke baad refresh nahi hote.
// R2 access milne ke baad: r2IncrementalCache + d1NextTagCache (ISR + revalidateTag sab chalega).
import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  enableCacheInterception: true,
});
