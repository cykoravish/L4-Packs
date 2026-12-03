import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";

// D1 database (wrangler.jsonc ka "DB" binding). Purane pg `pool` ki jagah yahi.
// - Cloudflare pe: Worker ka env.DB
// - `next dev` / `next build` mein: wrangler ka local D1 (.wrangler/state), next.config.ts ke
//   initOpenNextCloudflareForDev() ki wajah se
// async mode isliye ki build ke time (static pages) bhi kaam kare.
export async function getDb() {
  const { env } = await getCloudflareContext({ async: true });
  return env.DB;
}

// Values hamesha bind() se jaati hain (?1, ?2 …), SQL string ke andar kabhi nahi (SQL injection).
// Multi-step writes ke liye: db.batch([...]) — D1 mein BEGIN/COMMIT nahi chalta, batch hi transaction hai.
