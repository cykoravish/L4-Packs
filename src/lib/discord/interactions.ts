// Discord ka darwaza: POST /api/discord/interactions (worker.ts seedha yahan bhejta hai, Next ke bina = tez + kam CPU).
// Developer Portal → General Information → "Interactions Endpoint URL" = https://l4packs.com/api/discord/interactions
// Discord 3 second mein jawab maangta hai. Har request ka signature pehle check (verify.ts).
// Layout 3 (client, 22 Dec): members ke liye sirf buttons / dropdowns / forms. Slash commands sirf staff ke (mod.ts).

import { type DiscordEnv } from "./api";
import { claimTicket, closeTicketAsk, closeTicketConfirmed, submitTicket, ticketTopicPicked } from "./tickets";
import { readDiscordSettings, syncIfAway } from "./sync";
import { applyCommand, moderatorApplyButton, requestFormButton, stopDms, submitApply, submitModeratorApply, submitRequest, voteButton, type Interaction } from "./forms";
import { submitSuggestion, suggestButton, suggestionVote } from "./suggestions";
import { musicSearch, openHit, packSearch, searchModal, type Message } from "./search";
import { handleAnnounceForm, handleStaffButton, handleStaffCommand, type StaffInteraction } from "./mod";

export const INTERACTIONS_PATH = "/api/discord/interactions";

type Env = DiscordEnv & { DB: D1Database; FILES?: R2Bucket; EMAIL?: { send(m: unknown): Promise<unknown> } };

const json = (body: unknown, status = 200) => Response.json(body, { status });
/** Sirf dabane wale ko dikhe (flags 64 = ephemeral) */
const privateReply = (content: string, extra: Record<string, unknown> = {}) => json({ type: 4, data: { content, flags: 64, allowed_mentions: { parse: [] }, ...extra } });
/** Search ke jawab sirf use dikhte hain (channel saaf rahe, client: "keep the public experience clean") */
const privateMessage = (m: Message) => json({ type: 4, data: { allowed_mentions: { parse: [] }, ...m, flags: 64 } });
/** Usi message ko badlo (Prev / Next) */
const updateMessage = (m: Message) => json({ type: 7, data: { allowed_mentions: { parse: [] }, ...m } });

/** Modal ki ek text value */
const modalText = (it: Interaction, id: string) => {
  for (const part of it.data?.components ?? []) for (const f of part.component ? [part.component] : (part.components ?? [])) if (f.custom_id === id) return f.value ?? "";
  return "";
};

/** Search: button → form, form → results, Prev / Next, dropdown → card */
async function search(env: Env, it: Interaction): Promise<Response | null> {
  const id = it.data?.custom_id ?? "";
  if (id === "sr:open") return json(searchModal("packs"));
  if (id === "mu:open") return json(searchModal("music"));
  if (id === "sr:noop" || id === "mu:noop") return json({ type: 6 });
  if (id === "sr:q") return privateMessage(await packSearch(env.DB, modalText(it, "q")));
  if (id === "mu:q") return privateMessage(await musicSearch(env.DB, modalText(it, "q")));
  const page = id.match(/^(sr|mu):p:(\d{1,3}):([\s\S]*)$/);
  if (page) {
    const m = page[1] === "sr" ? await packSearch(env.DB, page[3], Number(page[2])) : await musicSearch(env.DB, page[3], Number(page[2]));
    // "l4 <naam>" ka jawab sabko dikhta hai: koi aur use badle nahi, page dabane wale ko apni private copy
    return (it.message?.flags ?? 0) & 64 ? updateMessage(m) : privateMessage(m);
  }
  if (id === "sr:pick" || id === "mu:pick") {
    const card = await openHit(env.DB, it.data?.values?.[0] ?? "");
    return card ? privateMessage(card) : privateReply("That isn't on L4Packs anymore.");
  }
  return null;
}

export async function handleInteraction(req: Request, env: Env, verify: (req: Request, key: string) => Promise<string | null>, ctx: Pick<ExecutionContext, "waitUntil">) {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (!env.DISCORD_PUBLIC_KEY) return new Response("Not configured", { status: 503 });
  const body = await verify(req, env.DISCORD_PUBLIC_KEY);
  if (body === null) return new Response("Bad signature", { status: 401 });

  let it: Interaction;
  try {
    it = JSON.parse(body) as Interaction;
  } catch {
    return new Response("Bad request", { status: 400 });
  }

  // 1 = PING: Discord endpoint URL save karte waqt check karta hai
  if (it.type === 1) return json({ type: 1 });
  // 4 = autocomplete: ab kisi command mein nahi
  if (it.type === 4) return json({ type: 8, data: { choices: [] } });

  // Member ne kuch dabaya aur hum use "server mein nahi" maan rahe the (khud join kiya): ab uske roles
  if ((it.type === 3 || it.type === 5) && it.member?.user.id) ctx.waitUntil(syncIfAway(env, it.member.user.id).catch((e) => console.error("[discord] sync on click", e)));

  // 2 = slash command (sirf staff ke)
  if (it.type === 2) return guarded("command", () => handleStaffCommand(env, it as StaffInteraction, ctx));

  if (it.type === 3) {
    const id = it.data?.custom_id ?? "";
    const found = await guardedOrNull("search", () => search(env, it));
    if (found) return found;
    const vote = id.match(/^req:vote:(\d{1,9})$/);
    if (vote) return guarded("vote", () => voteButton(env, it, Number(vote[1]), ctx));
    if (id.startsWith("req:form:")) return guarded("request form", () => requestFormButton(env.DB, id.slice(9), it));
    if (id === "app:open") return guarded("apply", () => applyCommand(env.DB, it));
    if (id === "app:mod") return guarded("moderator apply", () => moderatorApplyButton(env.DB, it));
    if (id === "sg:open") return guarded("suggest", () => suggestButton(env, it));
    const sv = id.match(/^sg:v:(\d{1,9}):(1|-1)$/);
    if (sv) return guarded("suggestion vote", () => suggestionVote(env, it, Number(sv[1]), sv[2] === "1" ? 1 : -1));
    if (id === "dm:off") return guarded("dm off", () => stopDms(env.DB, it));
    if (id.startsWith("mod:")) return guarded("staff button", () => handleStaffButton(env, it as StaffInteraction, ctx));
    if (id === "tk:open") return guarded("ticket topic", async () => ticketTopicPicked(env, await readDiscordSettings(env.DB), it));
    const tk = id.match(/^tk:(claim|close|closeyes):(\d{1,9})$/);
    if (tk)
      return guarded("ticket", async () => {
        const s = await readDiscordSettings(env.DB);
        const n = Number(tk[2]);
        return tk[1] === "claim" ? claimTicket(env, s, it, n) : tk[1] === "close" ? closeTicketAsk(env, s, it, n) : closeTicketConfirmed(env, s, it, n, ctx);
      });
    // Layout 2 ke purane buttons (ping picker, "Get my roles")
    return privateReply("This button doesn't work anymore. Pings are picked in Channels & Roles, and roles update by themselves.");
  }

  // 5 = pop-up form bheja
  if (it.type === 5) {
    const id = it.data?.custom_id ?? "";
    const found = await guardedOrNull("search", () => search(env, it));
    if (found) return found;
    if (id === "req:add" || id === "req:add:p") return guarded("request", () => submitRequest(env, it));
    if (id.startsWith("tk:add:")) return guarded("ticket", async () => submitTicket(env, await readDiscordSettings(env.DB), it, ctx));
    if (id === "app:add") return guarded("application", () => submitApply(env, it, ctx));
    if (id === "app:mod:add") return guarded("moderator application", () => submitModeratorApply(env, it, ctx));
    if (id === "sg:add") return guarded("suggestion", () => submitSuggestion(env, it));
    if (id.startsWith("mod:announce:")) return guarded("announce", () => handleAnnounceForm(env, it as StaffInteraction));
    return privateReply("This form doesn't work anymore.");
  }

  return privateReply("Not supported.");
}

/** Bot ka koi bhi kaam fail ho toh member ko saaf jawab, log mein asli wajah */
async function guarded(what: string, fn: () => Promise<Response>) {
  try {
    return await fn();
  } catch (e) {
    console.error("[discord]", what, e);
    return privateReply("Something went wrong on our side. Try again in a minute, or use l4packs.com.");
  }
}

async function guardedOrNull(what: string, fn: () => Promise<Response | null>) {
  try {
    return await fn();
  } catch (e) {
    console.error("[discord]", what, e);
    return privateReply("Search isn't working right now. Try again in a minute, or use l4packs.com.");
  }
}
