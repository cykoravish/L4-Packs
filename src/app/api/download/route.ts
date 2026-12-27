import { kitDownload, redeemPass, startKitPass, startPass } from "@/db/queries/downloads";
import { getActor } from "@/lib/guard";
import { isActive } from "@/lib/permissions";
import { ipHash, json, maintenanceBlock, readJson, sameOrigin } from "@/lib/site-api";

/**
 * Download page aur kit buttons yahan aate hain (Phase 5):
 * - "pass": download page khula, login + limit check, gateway ka start time likha pass
 * - "redeem": countdown ke baad, pass → ginti → file / ZIP / Mega link
 * - "kit": music / SFX / voice line / picture (gateway nahi)
 * Asli rules db/queries/downloads.ts mein.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ ok: false, code: "forbidden", message: "Open the download from l4packs.com." }, 403);
  // Saath mein: har D1 call Singapore tak ka chakkar hai (Delhi se ~50 ms, door ke colo se 150+)
  const [paused, actor] = await Promise.all([maintenanceBlock(), getActor()]);
  if (paused) return paused;
  if (!actor) return json({ ok: false, code: "login", message: "Log in with Discord to download." }, 401);
  if (!isActive(actor)) return json({ ok: false, code: "suspended", message: "Your account is suspended, so downloads are off for now." }, 403);

  const body = await readJson(req);
  try {
    if (body.action === "pass" && body.kit !== undefined) return json(await startKitPass(actor, body.kit));
    if (body.action === "pass") return json(await startPass(actor, Number(body.pack), body.clips));
    if (body.action === "redeem") return json(await redeemPass(actor, body.pass, await ipHash(req)));
    if (body.action === "kit") return json(await kitDownload(actor, body.id, await ipHash(req)));
    return json({ ok: false, code: "invalid", message: "Unknown request." }, 400);
  } catch (e) {
    console.error("[download]", e);
    return json({ ok: false, code: "failed", message: "Something went wrong. Try again in a moment." }, 500);
  }
}
