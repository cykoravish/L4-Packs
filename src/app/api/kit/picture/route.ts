import { getCloudflareContext } from "@opennextjs/cloudflare";
import { handleKitPicture } from "@/lib/upload-core";

/** Sirf local (`next dev` / `next start`). Cloudflare pe worker.ts khud jawab deta hai. */
export async function GET(req: Request) {
  const { env } = await getCloudflareContext({ async: true });
  return handleKitPicture(req, env);
}
