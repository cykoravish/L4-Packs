import { getDb } from "@/db/d1";
import { requestDelete } from "@/lib/account-delete";
import { ActionError, getActor } from "@/lib/guard";
import { json, sameOrigin } from "@/lib/site-api";

/** Account → Settings → Delete account: 7 din baad delete, abhi har jagah se logout (lib/account-delete.ts) */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ ok: false, message: "Open this from l4packs.com." }, 403);
  const actor = await getActor();
  if (!actor) return json({ ok: false, message: "Log in first." }, 401);
  try {
    await requestDelete(await getDb(), actor.id);
    return json({ ok: true });
  } catch (e) {
    if (e instanceof ActionError) return json({ ok: false, message: e.message }, e.status);
    console.error("[account] delete", e);
    return json({ ok: false, message: "That didn't work. Try again in a moment." }, 500);
  }
}
