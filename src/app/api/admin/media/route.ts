import { getCloudflareContext } from "@opennextjs/cloudflare";
import { ActionError, requireUser } from "@/lib/guard";
import { MEDIA_FILES } from "@/lib/media";
import { can, canAddTitles } from "@/lib/permissions";
import { sameOrigin } from "@/lib/site-api";

/**
 * Poster / character photo / thumbnail / picture preview upload. Browser ne sizes pehle hi bana di hain (lib/image-tools.ts): yahan sirf check
 * karke public `MEDIA` bucket mein. Jawab: { src: "/media/img/<id>" }, yahi DB mein jaata hai (lib/media.ts).
 * `clip` files: separate clips ke chhote thumbnails, kai ek saath. Jawab: { srcs: [...] } usi order mein.
 */
const MAX = 3 * 1024 * 1024; // ek size ki file itni badi kabhi nahi banti
const MAX_CLIP = 200 * 1024;
const MAX_CLIPS = 20;
// Naam kabhi nahi badalta (nayi image = naya id), toh browser / CDN saal bhar rakh sakte hain
const meta = (contentType: string) => ({ httpMetadata: { contentType, cacheControl: "public, max-age=31536000, immutable" } });

/** Asli type pehle bytes se (naam / header pe bharosa nahi). Safari WebP nahi bana sakta, woh JPEG bhejta hai. */
function imageType(b: Uint8Array) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  const text = (from: number) => String.fromCharCode(...b.subarray(from, from + 4));
  return text(0) === "RIFF" && text(8) === "WEBP" ? "image/webp" : null;
}

const bad = (message: string) => Response.json({ message }, { status: 400 });

export async function POST(req: Request) {
  if (!sameOrigin(req)) return Response.json({ message: "Open this from l4packs.com." }, { status: 403 });
  try {
    const actor = await requireUser();
    const ok = canAddTitles(actor) || (["upload.tutorial", "upload.music", "upload.overlay"] as const).some((p) => can(actor, p)); // music ka cover, overlay ka preview bhi
    if (!ok) throw new ActionError("forbidden", "You don't have permission to do this.");
  } catch (e) {
    if (e instanceof ActionError) return Response.json({ message: e.message }, { status: e.status });
    throw e;
  }
  if (Number(req.headers.get("content-length") ?? 0) > MAX * MEDIA_FILES.length) return bad("That image is too large.");
  const form = await req.formData().catch(() => null);
  if (!form) return bad("The upload failed. Try again.");

  const { env } = await getCloudflareContext({ async: true });
  const clips = form.getAll("clip");
  if (clips.length) {
    if (clips.length > MAX_CLIPS) return bad("Too many images at once.");
    const ready: { key: string; bytes: Uint8Array<ArrayBuffer>; type: string }[] = [];
    for (const f of clips) {
      if (!(f instanceof File) || f.size > MAX_CLIP) return bad("A clip image couldn't be used.");
      const bytes = new Uint8Array(await f.arrayBuffer());
      const type = imageType(bytes);
      if (!type) return bad("A clip image couldn't be used.");
      ready.push({ key: `clip/${crypto.randomUUID()}.webp`, bytes, type });
    }
    await Promise.all(ready.map((f) => env.MEDIA.put(f.key, f.bytes, meta(f.type))));
    return Response.json({ srcs: ready.map((f) => `/media/${f.key}`) });
  }

  const files: { name: string; bytes: Uint8Array<ArrayBuffer>; type: string }[] = [];
  for (const name of MEDIA_FILES) {
    const f = form.get(name);
    if (!(f instanceof File) || f.size > MAX) return bad("That image couldn't be used.");
    const bytes = new Uint8Array(await f.arrayBuffer());
    const type = imageType(bytes);
    if (!type) return bad("That image couldn't be used.");
    files.push({ name, bytes, type });
  }

  const key = `img/${crypto.randomUUID()}`;
  await Promise.all(
    files.map((f) => env.MEDIA.put(`${key}/${f.name}`, f.bytes, meta(f.type))),
  );
  return Response.json({ src: `/media/${key}` });
}
