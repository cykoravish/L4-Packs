import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getSiteSettingsFresh } from "@/db/queries/site-settings";

/** Public site ke JSON routes (download, saved, meter) ke chhote helpers */

export const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "private, no-store" } });

/**
 * Doosri site se chupke se POST (user ke cookies ke saath) na ho: browser apna Origin bhejta hai, woh hamara hi ho.
 * Origin na ho (purane browser / same-origin GET) toh Sec-Fetch-Site dekho.
 */
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (origin) return origin === new URL(req.url).origin;
  const site = req.headers.get("sec-fetch-site");
  return site === null || site === "same-origin";
}

/** IP khud save nahi karte, sirf secret ke saath bana hash (shared network rule ke liye) */
export async function ipHash(req: Request) {
  const { env } = await getCloudflareContext({ async: true });
  const ip = req.headers.get("cf-connecting-ip") ?? "local";
  const secret = (env as { BETTER_AUTH_SECRET?: string }).BETTER_AUTH_SECRET ?? "";
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${secret}:download:${ip}`));
  return Array.from(new Uint8Array(bytes).slice(0, 12), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Maintenance mode (admin → Settings) mein downloads, requests, reports band: jawab yahi. Seedha D1 (ek chhoti query):
 * site-config.ts yahan import karne se har API route ke chunk mein 100+ KB judta tha (Worker ki had 3 MB)
 */
export async function maintenanceBlock() {
  const { maintenance } = await getSiteSettingsFresh();
  return maintenance.on ? json({ ok: false, code: "maintenance", message: "L4Packs is under maintenance. Try again in a few minutes." }, 503) : null;
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const v = JSON.parse(await req.text());
    return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
