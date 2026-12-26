import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";

// D1 database (wrangler.jsonc ka "DB" binding). Purane pg `pool` ki jagah yahi.
// - Cloudflare pe: Worker ka env.DB
// - `next dev` / `next build` mein: wrangler ka local D1 (.wrangler/state), next.config.ts ke
//   initOpenNextCloudflareForDev() ki wajah se
// - `npm run deploy` ke build mein: LIVE D1, sirf padhne ke liye (neeche)
// async mode isliye ki build ke time (static pages) bhi kaam kare.
export async function getDb() {
  if (process.env.L4_LIVE_BUILD) return liveBuildDb(process.env.L4_LIVE_BUILD);
  const { env } = await getCloudflareContext({ async: true });
  return env.DB;
}

/**
 * scripts/deploy.mjs ka build: public pages laptop pe live data se bante hain, taaki live Worker ko (Workers Free, 10 ms CPU)
 * unhe banana na pade. OpenNext build mein hamesha wrangler.jsonc hi kholta hai, isliye live wala proxy yahan khud.
 * Yeh sirf Node mein chalta hai (build process), Worker mein L4_LIVE_BUILD hota hi nahi. Package ka naam ("wrangler")
 * env se aata hai: yahan likha ho toh bundler poora wrangler Worker mein daal deta hai (23 MB, limit 3).
 */
let live: Promise<D1Database> | undefined;
function liveBuildDb(wrangler: string) {
  return (live ??= (async () => {
    const { getPlatformProxy } = (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ wrangler)) as typeof import("wrangler");
    const { env } = await getPlatformProxy<{ DB: D1Database }>({ configPath: "wrangler.build.jsonc", envFiles: [] });
    return env.DB;
  })());
}

// Values hamesha bind() se jaati hain (?1, ?2 …), SQL string ke andar kabhi nahi (SQL injection).
// Multi-step writes ke liye: db.batch([...]) — D1 mein BEGIN/COMMIT nahi chalta, batch hi transaction hai.
