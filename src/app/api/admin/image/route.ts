import { ActionError, requireUser } from "@/lib/guard";
import { can, canAddTitles } from "@/lib/permissions";

/**
 * Bahar ki poster image browser tak: wahan uski chhoti sizes banti hain (lib/image-tools.ts). Seedha browser se
 * nahi, kyunki dusri site ki image canvas pe padhna allowed nahi hota. Sirf inhi hosts ki image, warna koi
 * humare server se kisi bhi site ko request karwa leta.
 */
const HOSTS = ["image.tmdb.org", "s4.anilist.co", "shared.akamai.steamstatic.com", "i.ytimg.com"];
const MAX = 15 * 1024 * 1024;

export async function GET(req: Request) {
  try {
    const actor = await requireUser();
    if (!canAddTitles(actor) && !can(actor, "upload.tutorial")) throw new ActionError("forbidden", "You don't have permission to do this.");
  } catch (e) {
    if (e instanceof ActionError) return Response.json({ message: e.message }, { status: e.status });
    throw e;
  }
  let url: URL;
  try {
    url = new URL(new URL(req.url).searchParams.get("url") ?? "");
  } catch {
    return new Response("Bad url", { status: 400 });
  }
  if (url.protocol !== "https:" || url.port || !HOSTS.includes(url.hostname)) return new Response("Host not allowed", { status: 400 });

  // manual: allowed host kisi aur jagah bhej de toh wahan na jaayein (3xx = not ok)
  const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(15_000) }).catch(() => null);
  const type = res?.headers.get("content-type") ?? "";
  if (!res?.ok || !/^image\/(jpeg|png|webp)/.test(type)) return new Response("Image not found", { status: 404 });
  if (Number(res.headers.get("content-length") ?? 0) > MAX) return new Response("Image too large", { status: 413 });
  return new Response(res.body, {
    headers: { "content-type": type, "cache-control": "private, max-age=3600", "x-content-type-options": "nosniff" },
  });
}
