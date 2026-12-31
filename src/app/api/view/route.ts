import { recordView } from "@/db/queries/stats";
import { sameOrigin } from "@/lib/site-api";

// Creator analytics ke views: browser pack page kholne pe (ya kit item chalane / kholne pe) ek baar beacon bhejta hai
// (components/site/view-beacon.ts: ek item ek din mein ek hi baar). Bots + bina browser wale requests gine nahi jaate.
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|discord|whatsapp|telegram|headless|lighthouse|curl|wget|python|node-fetch/i;

export async function POST(req: Request) {
  const ua = req.headers.get("user-agent") ?? "";
  if (!sameOrigin(req) || !ua || BOT.test(ua)) return new Response(null, { status: 204 });
  let body: unknown;
  try {
    body = JSON.parse(await req.text());
  } catch {
    return new Response(null, { status: 400 });
  }
  const { kind, id } = (body ?? {}) as { kind?: unknown; id?: unknown };
  if ((kind !== "pack" && kind !== "resource") || !Number.isInteger(id) || (id as number) <= 0) return new Response(null, { status: 400 });
  await recordView({ kind, id: id as number });
  return new Response(null, { status: 204 });
}
