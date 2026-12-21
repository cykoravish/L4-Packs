"use server";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { myApplication, submitApplication } from "@/db/queries/applications";
import { applicationMail } from "@/lib/application-core";
import type { ApplicationInput, ApplyResult, MyApplication } from "@/lib/application-rules";
import { ActionError, getActor, requireUser } from "@/lib/guard";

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

/** Client ke Gmail pe chhoti si khabar. Email fail ho toh bhi kuch nahi bigadta (list admin panel mein hai). */
async function notify(env: CloudflareEnv, name: string, a: Awaited<ReturnType<typeof submitApplication>>) {
  try {
    await env.EMAIL.send(applicationMail(name, a));
  } catch (e) {
    console.error("[apply] email", (e as Error).message);
  }
}
