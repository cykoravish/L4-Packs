import { revalidateTag } from "next/cache";
import { addRequest, myRequestState, REQUESTS_TAG, setVote } from "@/db/queries/requests";
import { ActionError, getActor } from "@/lib/guard";
import { isActive } from "@/lib/permissions";
import { json, maintenanceBlock, readJson, sameOrigin } from "@/lib/site-api";

/**
 * /request page (Phase 6): GET = member ke +1 aur apni requests, POST { action: "add" | "vote" }.
 * Request bhejna aur vote karna dono ke liye Discord login (ek member ek vote).
 */
export async function GET() {
  const actor = await getActor();
  return json(actor ? await myRequestState(actor.id) : { voted: [], mine: [] });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ ok: false, message: "Open this from l4packs.com." }, 403);
  const paused = await maintenanceBlock();
  if (paused) return paused;
  const actor = await getActor();
  if (!actor) return json({ ok: false, code: "login", message: "Log in with Discord to request or vote." }, 401);
  if (!isActive(actor)) return json({ ok: false, code: "suspended", message: "Your account is suspended right now." }, 403);
  const body = await readJson(req);
  try {
    if (body.action === "add") {
      const r = await addRequest(actor, body);
      // Queue ka cache: agli visit pe nayi request dikhe (stale-while-revalidate)
      revalidateTag(REQUESTS_TAG, "max");
      return json({ ok: true, ...r });
    }
    if (body.action === "vote") return json({ ok: true, votes: await setVote(actor, body.id, body.on === true) });
    return json({ ok: false, message: "Unknown request." }, 400);
  } catch (e) {
    if (e instanceof ActionError) return json({ ok: false, message: e.message }, e.status);
    console.error("[requests]", e);
    return json({ ok: false, message: "Something went wrong. Try again in a moment." }, 500);
  }
}
