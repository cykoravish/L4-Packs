import { recordPromoEvents, type PromoEvent } from "@/db/queries/promos";
import { readJson, sameOrigin } from "@/lib/site-api";

// Bots + bina browser wale requests gine nahi jaate (api/view jaisa)
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|discord|whatsapp|telegram|headless|lighthouse|curl|wget|python|node-fetch/i;

/** Sponsor ke views + clicks (components/site/promo-track.tsx). Jawab hamesha 204: browser ko kuch nahi chahiye */
export async function POST(req: Request) {
  const ua = req.headers.get("user-agent") ?? "";
  if (!sameOrigin(req) || !ua || BOT.test(ua)) return new Response(null, { status: 204 });
  const body = await readJson(req);
  const events = (Array.isArray(body.events) ? body.events : []).filter(
    (e): e is PromoEvent =>
      !!e && typeof e === "object" && (e.k === "site" || e.k === "gateway") && Number.isInteger(e.id) && e.id > 0 && (e.e === "view" || e.e === "click"),
  );
  try {
    await recordPromoEvents(events);
  } catch (e) {
    console.error("[promo]", e);
  }
  return new Response(null, { status: 204 });
}
