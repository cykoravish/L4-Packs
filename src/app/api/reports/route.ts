import { getCloudflareContext } from "@opennextjs/cloudflare";
import { addCopyrightNotice, addProblemReport, type NoticeSaved } from "@/db/queries/reports";
import { ActionError, getActor } from "@/lib/guard";
import { isActive } from "@/lib/permissions";
import { ipHash, json, maintenanceBlock, readJson, sameOrigin } from "@/lib/site-api";

/**
 * POST { kind: "problem" } = pack page ka "Report a problem", { kind: "copyright" } = /dmca ka notice.
 * Login zaroori nahi (rights holder ka account nahi hota). Spam: chhupa field `company` + per IP limit (queries/reports.ts).
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ ok: false, message: "Open this from l4packs.com." }, 403);
  const paused = await maintenanceBlock();
  if (paused) return paused;
  const body = await readJson(req);
  // Bot ko bhi "ok": use pata na chale ki pakda gaya
  if (body.company) return json({ ok: true });
  try {
    const actor = await getActor();
    // Suspended member guest ki tarah (report ka haq hai, bas naam nahi judta)
    const member = actor && isActive(actor) ? actor : null;
    const sender = await ipHash(req);
    if (body.kind === "problem") return json({ ok: true, ...(await addProblemReport(member, sender, body)) });
    if (body.kind === "copyright") {
      const saved = await addCopyrightNotice(member, sender, body);
      const { env, ctx } = await getCloudflareContext({ async: true });
      ctx.waitUntil(notify(env, saved));
      return json({ ok: true });
    }
    return json({ ok: false, message: "Unknown request." }, 400);
  } catch (e) {
    if (e instanceof ActionError) return json({ ok: false, message: e.message }, e.status);
    console.error("[reports]", e);
    return json({ ok: false, message: "Your report didn't go through. Try again in a moment." }, 500);
  }
}

/** Copyright notice turant client ke Gmail pe (legal: jaldi action chahiye). Reply seedha bhejne wale ko. */
async function notify(env: CloudflareEnv, n: NoticeSaved) {
  try {
    await env.EMAIL.send({
      to: "l4packs.admin@gmail.com",
      from: { name: "L4Packs website", email: "noreply@l4packs.com" },
      replyTo: { name: n.name, email: n.email },
      subject: `Copyright notice: ${n.work}`,
      text: [
        `Work: ${n.work}`,
        `Links:\n${n.links}`,
        n.details && `Details:\n${n.details}`,
        `---\n${n.name}, ${n.email}\nSent from the DMCA form on l4packs.com. It is also in the admin panel under Reports.`,
      ]
        .filter(Boolean)
        .join("\n\n"),
    });
  } catch (e) {
    // Notice admin panel mein hai hi
    console.error("[reports] email", (e as Error).message);
  }
}
