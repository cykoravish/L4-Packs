import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * Local aur staging ka media: inke R2 buckets ka public domain nahi hai, isliye admin se upload hui images yahan se
 * aati hain. Live pe images seedha media.l4packs.com (CDN) se jaati hain, yeh route use nahi hota.
 */
export async function GET(_: Request, { params }: RouteContext<"/media/[...key]">) {
  const key = (await params).key.join("/");
  if (!/^(img\/[\w-]+\/(\d+\.webp|og\.jpg)|clip\/[\w-]+\.webp|preview\/[\w-]+\.(mp4|webm))$/.test(key)) return new Response("Not found", { status: 404 });
  const { env } = await getCloudflareContext({ async: true });
  const file = await env.MEDIA.get(key);
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(await file.arrayBuffer(), {
    headers: {
      "content-type": file.httpMetadata?.contentType ?? "image/webp",
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
    },
  });
}
