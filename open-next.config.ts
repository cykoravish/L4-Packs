// OpenNext ki config: Next app Cloudflare pe kaise chalegi.
// Abhi sabse simple: koi incremental cache nahi. R2 access milne ke baad
// yahan r2IncrementalCache lagayenge (ISR pages R2 mein save honge).
import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig({});
