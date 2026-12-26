import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { revalidateTag, updateTag } from "next/cache";
import { discordAfterAction, forwardStaffLog } from "@/db/queries/discord";
import { ActionError, requireFresh, requireUser, type Actor } from "./guard";
import { CATALOG_TAG } from "./site-cache";

/** Admin ke har server action ka jawab. `value`: jab page ko kuch wapas chahiye (jaise naye source ka slug) */
export type ActionResult<T = undefined> = { ok: true; message: string; value?: T } | { ok: false; code: string; message: string };

/** Action se public site pe kya badla (matlab runAction ke upar) */
export type Touches = "site" | "site-now" | "admin" | "read";

/**
 * Har admin server action isi se chalta hai. Inhe koi bhi seedha call kar sakta hai, isliye login yahin
 * check hota hai; kaun kya kar sakta hai woh `job` ke andar wali query check karti hai.
 * `fresh`: sensitive kaam (roles, ban) jinke liye 30 min se purana login nahi chalta.
 * `touches`: is action se public site pe kya badalta hai. Default "site" = safe (bhool jao toh bhi site purani na rahe):
 * - "site": saare public pages purane. Agla visitor purana page turant pata hai, naya peeche banta hai.
 * - "site-now": purana page ek baar bhi nahi (maintenance mode). Mehnga: har page visitor ke saamne banta hai.
 * - "admin": public site pe kuch nahi badla (messages, reports, Discord…).
 * - "read": sirf padha (form ki search, duplicate check): Discord wale kaam bhi nahi.
 * Pehle har action "site-now" tha: search ke har letter pe poori site dobara banti thi → Error 1102 (26 Dec).
 * Admin page khud ko router.refresh() se taaza karta hai (confirm-dialog.tsx, forms).
 */
export async function runAction<T = undefined>(
  tag: string,
  { fresh, touches = "site" }: { fresh: boolean; touches?: Touches },
  job: (actor: Actor) => Promise<string | { message: string; value: T }>,
): Promise<ActionResult<T>> {
  try {
    const actor = await requireUser();
    if (fresh) requireFresh(actor);
    const done = await job(actor);
    if (touches === "site") revalidateTag(CATALOG_TAG, "max");
    if (touches === "site-now") updateTag(CATALOG_TAG);
    // Discord (chalu ho toh): #staff-log, roles ki queue, naye titles, request forum. Jawab ke baad, action ko rokta nahi.
    // Discord ke apne bade kaam (setup, panels, ticket band) khud 15-35 calls lete hain: unke baad sirf staff log
    // (Workers Free: ek request mein 50 calls), baaki agle cron (10 min) mein.
    if (touches !== "read") {
      try {
        const { ctx } = await getCloudflareContext({ async: true });
        const heavy = tag === "discord" || tag === "tickets";
        ctx.waitUntil((heavy ? forwardStaffLog() : discordAfterAction()).catch((e) => console.error("[discord] after action", e)));
      } catch {}
    }
    return typeof done === "string" ? { ok: true, message: done } : { ok: true, ...done };
  } catch (e) {
    if (e instanceof ActionError) return { ok: false, code: e.code, message: e.message };
    // Andar ki galti (SQL wagairah) browser ko nahi batate, log mein jaati hai
    console.error(`[admin/${tag}]`, e);
    return { ok: false, code: "failed", message: "Something went wrong and nothing was saved. Try again." };
  }
}
