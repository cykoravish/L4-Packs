"use server";

import { headers } from "next/headers";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { addMessage } from "@/db/queries/messages";
import { ActionError } from "@/lib/guard";
import { messageTopics, type MessageInput, type MessageResult } from "@/lib/message-rules";

/** Contact aur Advertise page ke forms. Login nahi chahiye, isliye spam ki rok: chhupa field + per IP limit. */
export async function sendMessage(input: MessageInput): Promise<MessageResult> {
  // Bot ko bhi "ok": use pata na chale ki pakda gaya
  if (input?.company) return { ok: true };
  try {
    const [{ env, ctx }, h] = await Promise.all([getCloudflareContext({ async: true }), headers()]);
    const saved = await addMessage(input, await hash(h.get("cf-connecting-ip") ?? "local", env));
    ctx.waitUntil(notify(env, saved));
    return { ok: true };
  } catch (e) {
    if (e instanceof ActionError) return { ok: false, message: e.message };
    console.error("[contact]", e);
    return { ok: false, message: "Your message didn't go through. Try again, or email us instead." };
  }
}

/** Client ke Gmail pe (Email Routing ka verified address, isliye free). Reply seedha bhejne wale ko jaata hai. */
async function notify(env: CloudflareEnv, m: MessageInput) {
  try {
    await env.EMAIL.send({
      to: "l4packs.admin@gmail.com",
      from: { name: "L4Packs website", email: "noreply@l4packs.com" },
      replyTo: { name: m.name, email: m.email },
      subject: `${messageTopics[m.topic]}: ${m.name}`,
      text: `${m.message}\n\n---\n${m.name}, ${m.email}\nSent from the form on l4packs.com. Reply to this email to answer them.`,
    });
  } catch (e) {
    // Message admin panel mein hai hi, isliye bhejne wale ko error nahi
    console.error("[contact] email", (e as Error).message);
  }
}

/** IP khud save nahi karte, sirf secret ke saath bana hash */
async function hash(ip: string, env: CloudflareEnv) {
  const secret = (env as { BETTER_AUTH_SECRET?: string }).BETTER_AUTH_SECRET ?? "";
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${secret}:contact:${ip}`));
  return Array.from(new Uint8Array(bytes).slice(0, 12), (b) => b.toString(16).padStart(2, "0")).join("");
}
