import { getQuick, saveQuick } from "@/db/queries/quick-edit";
import { runAction } from "@/lib/admin-action";
import type { QuickData } from "@/lib/quick-edit";
import { json, readJson, sameOrigin } from "@/lib/site-api";

/** Title / pack page ka "Edit" dialog (site/quick-edit-dialog.tsx). Kaun kya badal sakta hai: db/queries/quick-edit.ts */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  return json(await runAction<QuickData>("quick-edit/read", { fresh: false, touches: "read" }, async (actor) => ({ message: "", value: await getQuick(actor, q.get("kind"), q.get("key")) })));
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ ok: false, message: "Open this from l4packs.com." }, 403);
  const body = await readJson(req);
  return json(await runAction("quick-edit", { fresh: false }, (actor) => saveQuick(actor, body)));
}
