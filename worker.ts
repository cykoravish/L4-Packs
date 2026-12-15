// Cloudflare Worker ka darwaza (wrangler.jsonc "main"). Sab kuch Next ko jaata hai, do cheezein chhod ke:
// 1. File ke tukde: Next unhe poora memory mein bharta (Worker ke paas 128 MB hai), yahan seedha R2 mein behte hain.
// 2. Roz ka cleanup (cron): Next ke paas `scheduled` hota hi nahi.
// `next dev` / `next start` mein yeh file nahi chalti, wahan app/api/upload/part/route.ts wahi kaam karta hai.
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore: OpenNext build ke baad hi banti hai
import next from "./.open-next/worker.js";
import { cleanupUploads, handlePart } from "./src/lib/upload-core";
import { PART_PATH } from "./src/lib/upload-rules";

const app = next as Required<Pick<ExportedHandler<CloudflareEnv>, "fetch">>;

export default {
  fetch(req, env, ctx) {
    if (new URL(req.url).pathname === PART_PATH) return handlePart(req, env, req.body);
    return app.fetch(req, env, ctx);
  },
  async scheduled(_event, env) {
    const n = await cleanupUploads(env);
    if (n) console.log(`[upload] cleaned up ${n}`);
  },
} satisfies ExportedHandler<CloudflareEnv>;
