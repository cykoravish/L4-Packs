import { getCloudflareContext } from "@opennextjs/cloudflare";
import { handleDownload } from "@/lib/download-core";

/** Sirf local (`next dev` / `next start`). Cloudflare pe worker.ts khud jawab deta hai (badi ZIP hisson mein). */
export async function GET(req: Request) {
  const { env } = await getCloudflareContext({ async: true });
  return handleDownload(req, env, null);
}
