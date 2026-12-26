// OpenNext ki config: Next app Cloudflare pe kaise chalegi.
// - incrementalCache: bane hue pages R2 (l4packs-cache) mein. Build wale pages deploy pe upload hote hain,
//   baaki (jaise /pack/*) pehli visit pe render hoke wahin save ho jaate hain → agli baar Worker render nahi karta.
//   withRegionalCache = upar se Cloudflare ka free Cache API, taaki har request pe R2 read na ho.
//   shouldLazilyUpdateOnCacheHit band: warna har hit pe bhi R2 se poora page padh ke dobara likhta (2 extra calls + CPU).
//   Purana page phir bhi nahi atakta: tag ki check har hit pe hoti hai.
// - tagCache: revalidateTag() ka record D1 mein (`revalidations` table, deploy pe khud banti hai).
// - queue: ISR page purana ho toh Worker khud ko (WORKER_SELF_REFERENCE) call karke background mein naya banata hai.
import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
import { withRegionalCache } from "@opennextjs/cloudflare/overrides/incremental-cache/regional-cache";
import d1NextTagCache from "@opennextjs/cloudflare/overrides/tag-cache/d1-next-tag-cache";
import memoryQueue from "@opennextjs/cloudflare/overrides/queue/memory-queue";

export default defineCloudflareConfig({
  incrementalCache: withRegionalCache(r2IncrementalCache, { mode: "long-lived", shouldLazilyUpdateOnCacheHit: false }),
  tagCache: d1NextTagCache,
  queue: memoryQueue,
  enableCacheInterception: true,
});
