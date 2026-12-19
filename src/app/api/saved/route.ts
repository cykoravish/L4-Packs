import { listSaved, setSaved } from "@/db/queries/downloads";
import { ActionError, getActor } from "@/lib/guard";
import { json, readJson, sameOrigin } from "@/lib/site-api";

/** Pack page ka dil: GET = saved pack ids, POST { pack, saved } = save / hatao */
export async function GET() {
  const actor = await getActor();
  return json({ ids: actor ? await listSaved(actor.id) : null });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ ok: false, message: "Not allowed." }, 403);
  const actor = await getActor();
  if (!actor) return json({ ok: false, code: "login", message: "Log in to save packs." }, 401);
  const body = await readJson(req);
  try {
    await setSaved(actor.id, body.pack, body.saved === true);
    return json({ ok: true });
  } catch (e) {
    if (e instanceof ActionError) return json({ ok: false, message: e.message }, e.status);
    console.error("[saved]", e);
    return json({ ok: false, message: "Couldn't save it. Try again." }, 500);
  }
}
