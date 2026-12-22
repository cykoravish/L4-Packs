import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { updateTag } from "next/cache";
import { discordAfterAction, forwardStaffLog } from "@/db/queries/discord";
import { CATALOG_TAG } from "@/db/queries/site";
import { ActionError, requireFresh, requireUser, type Actor } from "./guard";

/** Admin ke har server action ka jawab. `value`: jab page ko kuch wapas chahiye (jaise naye source ka slug) */
export type ActionResult<T = undefined> = { ok: true; message: string; value?: T } | { ok: false; code: string; message: string };

/**
 * Har admin server action isi se chalta hai. Inhe koi bhi seedha call kar sakta hai, isliye login yahin
 * check hota hai; kaun kya kar sakta hai woh `job` ke andar wali query check karti hai.
 * `fresh`: sensitive kaam (roles, ban) jinke liye 30 min se purana login nahi chalta.
 */
export async function runAction<T = undefined>(
  tag: string,
  { fresh }: { fresh: boolean },
  job: (actor: Actor) => Promise<string | { message: string; value: T }>,
): Promise<ActionResult<T>> {
  try {
    const actor = await requireUser();
    if (fresh) requireFresh(actor);
    const done = await job(actor);
    // Public site ka cache turant purana (Phase 4): approve, edit, hide, homepage picks… sab agli visit pe dikhe.
    // Har action pe, kyunki kaunsa action site badalta hai yeh yaad rakhna galti ka rasta hai; sasta hai.
    updateTag(CATALOG_TAG);
    // Discord (chalu ho toh): #staff-log, roles ki queue, naye titles, request forum. Jawab ke baad, action ko rokta nahi.
    // Discord ke apne bade kaam (setup, panels, ticket band) khud 15-35 calls lete hain: unke baad sirf staff log
    // (Workers Free: ek request mein 50 calls), baaki agle cron (10 min) mein.
    try {
      const { ctx } = await getCloudflareContext({ async: true });
      const heavy = tag === "discord" || tag === "tickets";
      ctx.waitUntil((heavy ? forwardStaffLog() : discordAfterAction()).catch((e) => console.error("[discord] after action", e)));
    } catch {}
    return typeof done === "string" ? { ok: true, message: done } : { ok: true, ...done };
  } catch (e) {
    if (e instanceof ActionError) return { ok: false, code: e.code, message: e.message };
    // Andar ki galti (SQL wagairah) browser ko nahi batate, log mein jaati hai
    console.error(`[admin/${tag}]`, e);
    return { ok: false, code: "failed", message: "Something went wrong and nothing was saved. Try again." };
  }
}
