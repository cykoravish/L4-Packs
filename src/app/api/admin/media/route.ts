import { getCloudflareContext } from "@opennextjs/cloudflare";
import { ActionError, requirePermission } from "@/lib/guard";
import { MEDIA_FILES } from "@/lib/media";

/**
 * Poster / character photo upload. Browser ne sizes pehle hi bana di hain (lib/image-tools.ts): yahan sirf check
 * karke public `MEDIA` bucket mein. Jawab: { src: "/media/img/<id>" }, yahi DB mein jaata hai (lib/media.ts).
 */
const MAX = 3 * 1024 * 1024; // ek size ki file itni badi kabhi nahi banti

/** Asli type pehle bytes se (naam / header pe bharosa nahi). Safari WebP nahi bana sakta, woh JPEG bhejta hai. */
function imageType(b: Uint8Array) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  const text = (from: number) => String.fromCharCode(...b.subarray(from, from + 4));
  return text(0) === "RIFF" && text(8) === "WEBP" ? "image/webp" : null;
}

const bad = (message: string) => Response.json({ message }, { status: 400 });

export async function POST(req: Request) {
  try {
    await requirePermission("content.manage");
  } catch (e) {
    if (e instanceof ActionError) return Response.json({ message: e.message }, { status: e.status });
    throw e;
  }
  if (Number(req.headers.get("content-length") ?? 0) > MAX * MEDIA_FILES.length) return bad("That image is too large.");
  const form = await req.formData().catch(() => null);
  if (!form) return bad("The upload failed. Try again.");

  const files: { name: string; bytes: Uint8Array<ArrayBuffer>; type: string }[] = [];
  for (const name of MEDIA_FILES) {
    const f = form.get(name);
    if (!(f instanceof File) || f.size > MAX) return bad("That image couldn't be used.");
    const bytes = new Uint8Array(await f.arrayBuffer());
    const type = imageType(bytes);
    if (!type) return bad("That image couldn't be used.");
    files.push({ name, bytes, type });
  }

  const { env } = await getCloudflareContext({ async: true });
  const key = `img/${crypto.randomUUID()}`;
  await Promise.all(
    files.map((f) =>
      env.MEDIA.put(`${key}/${f.name}`, f.bytes, {
        // Naam kabhi nahi badalta (nayi image = naya id), toh browser / CDN saal bhar rakh sakte hain
        httpMetadata: { contentType: f.type, cacheControl: "public, max-age=31536000, immutable" },
      }),
    ),
  );
  return Response.json({ src: `/media/${key}` });
}
