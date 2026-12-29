import { getCloudflareContext } from "@opennextjs/cloudflare";
import { ActionError, requireUser } from "@/lib/guard";
import { canUploadAnyPack } from "@/lib/permissions";
import { sameOrigin } from "@/lib/site-api";

/**
 * Pack / clip ka chhota silent preview (lib/preview-maker.ts browser mein banata hai) → public `MEDIA` bucket.
 * Jawab: { src: "/media/preview/<id>.mp4" }, yahi DB mein jaata hai.
 */
const MAX = 8 * 1024 * 1024;

/** Asli type pehle bytes se: MP4 mein "ftyp" 4 bytes baad, WebM = EBML header */
function videoType(b: Uint8Array) {
  if (String.fromCharCode(...b.subarray(4, 8)) === "ftyp") return { ext: "mp4", type: "video/mp4" };
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return { ext: "webm", type: "video/webm" };
  return null;
}

const bad = (message: string, status = 400) => Response.json({ message }, { status });

export async function POST(req: Request) {
  if (!sameOrigin(req)) return bad("Open this from l4packs.com.", 403);
  try {
    if (!canUploadAnyPack(await requireUser())) throw new ActionError("forbidden", "You don't have permission to do this.");
  } catch (e) {
    if (e instanceof ActionError) return bad(e.message, e.status);
    throw e;
  }
  if (Number(req.headers.get("content-length") ?? 0) > MAX) return bad("That preview is too large.");
  const bytes = new Uint8Array(await req.arrayBuffer());
  const kind = bytes.length <= MAX ? videoType(bytes) : null;
  if (!kind) return bad("That preview couldn't be used.");
  const { env } = await getCloudflareContext({ async: true });
  const key = `preview/${crypto.randomUUID()}.${kind.ext}`;
  await env.MEDIA.put(key, bytes, { httpMetadata: { contentType: kind.type, cacheControl: "public, max-age=31536000, immutable" } });
  return Response.json({ src: `/media/${key}` });
}
