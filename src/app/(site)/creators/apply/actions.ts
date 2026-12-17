"use server";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { myApplication, submitApplication } from "@/db/queries/applications";
import { applicationKinds, applicationPaces, type ApplicationInput, type ApplyResult, type MyApplication } from "@/lib/application-rules";
import { ActionError, getActor, requireUser } from "@/lib/guard";
import { packPermissions } from "@/lib/permissions";

/** Apply page static hai, isliye banda ka haal browser login ke baad yahan se maangta hai. Guest = null. */
export async function getMyApplication(): Promise<MyApplication | null> {
  const actor = await getActor();
  return actor ? myApplication(actor) : null;
}

export async function sendApplication(input: ApplicationInput): Promise<ApplyResult> {
  try {
    const actor = await requireUser();
    const saved = await submitApplication(actor, input);
    const { env, ctx } = await getCloudflareContext({ async: true });
    ctx.waitUntil(notify(env, actor.name, saved));
    return { ok: true };
  } catch (e) {
    if (e instanceof ActionError) return { ok: false, message: e.message };
    console.error("[apply]", e);
    return { ok: false, message: "Your application didn't go through. Try again in a minute." };
  }
}

/** Client ke Gmail pe chhoti si khabar. Asli list admin panel mein hai, email fail ho toh bhi kuch nahi bigadta. */
async function notify(env: CloudflareEnv, name: string, a: Awaited<ReturnType<typeof submitApplication>>) {
  try {
    const cats = a.categories.map((c) => packPermissions[`upload.pack.${c}` as keyof typeof packPermissions]).join(", ");
    await env.EMAIL.send({
      to: "l4packs.admin@gmail.com",
      from: { name: "L4Packs website", email: "noreply@l4packs.com" },
      subject: `New creator application: ${name}`,
      text: [
        `${name} applied as a creator.`,
        `Makes: ${applicationKinds[a.kind].label}${cats ? ` (${cats})` : ""}`,
        `Uploads: ${applicationPaces[a.pace]}`,
        `Sample: ${a.sample}`,
        "",
        "Approve or reject it at https://l4packs.com/admin/applications",
      ].join("\n"),
    });
  } catch (e) {
    console.error("[apply] email", (e as Error).message);
  }
}
