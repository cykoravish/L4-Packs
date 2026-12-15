import { getCloudflareContext } from "@opennextjs/cloudflare";
import { handlePart } from "@/lib/upload-core";

/** Sirf local (`next dev` / `next start`). Cloudflare pe worker.ts yeh requests Next tak aane hi nahi deta. */
async function handle(req: Request) {
  const { env } = await getCloudflareContext({ async: true });
  return handlePart(req, env, req.method === "PUT" ? await req.arrayBuffer() : null);
}
export { handle as POST, handle as PUT };
