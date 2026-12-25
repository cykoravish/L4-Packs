import { getDb } from "@/db/d1";
import { askTeamJoin, teamInvite } from "@/db/queries/team";
import { dmsOn, setDms } from "@/lib/discord/notify";
import { getActor } from "@/lib/guard";
import { json, readJson, sameOrigin } from "@/lib/site-api";

/**
 * Account → Settings (D4): Discord bot ke DM (request / application ka status) on / off.
 * GET = abhi kya hai, POST { dms: boolean }. Wahi setting DM ka "Stop these DMs" button badalta hai.
 * POST { team: true } = "Join the team server" (marzi): uske turant baad Discord login jodta hai.
 */
export async function GET() {
  const actor = await getActor();
  if (!actor) return json({ ok: false }, 401);
  const [dms, team] = await Promise.all([dmsOn(await getDb(), actor.id), teamInvite(actor)]);
  return json({ ok: true, dms, team });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ ok: false, message: "Open this from l4packs.com." }, 403);
  const actor = await getActor();
  if (!actor) return json({ ok: false, message: "Log in first." }, 401);
  const body = await readJson(req);
  if (body.team === true) {
    const ok = await askTeamJoin(actor.id);
    return ok ? json({ ok: true }) : json({ ok: false, message: "The team server is for approved creators and staff." }, 403);
  }
  if (typeof body.dms !== "boolean") return json({ ok: false, message: "Unknown request." }, 400);
  await setDms(await getDb(), actor.id, body.dms);
  return json({ ok: true, dms: body.dms });
}
