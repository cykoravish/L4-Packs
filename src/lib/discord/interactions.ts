// Discord ka darwaza: POST /api/discord/interactions (worker.ts seedha yahan bhejta hai, Next ke bina = tez + kam CPU).
// Developer Portal → General Information → "Interactions Endpoint URL" = https://l4packs.com/api/discord/interactions
// Discord 3 second mein jawab maangta hai. Har request ka signature pehle check (verify.ts).

import { discordApi, DiscordError, type DiscordEnv } from "./api";
import { pingPickerMessage } from "./panels";
import { claimTicket, closeTicketAsk, closeTicketConfirmed, submitTicket, ticketTopicPicked } from "./tickets";
import { brand } from "./brand";
import { isPingRole, type PingRole } from "./settings";
import { readDiscordSettings, syncNow } from "./sync";
import type { WantedKey } from "./roles";
import { categoryRoleNames } from "./roles";
import { kitCommands } from "./commands";
import { applyCommand, requestCommand, requestFormButton, requestSuggestions, stopDms, submitApply, submitRequest, voteButton, type Interaction } from "./forms";
import { kitResult, kitSuggestions, newest, profile, searchResult, searchSuggestions, trending, type Message } from "./search";

export const INTERACTIONS_PATH = "/api/discord/interactions";

type Env = DiscordEnv & { DB: D1Database; FILES?: R2Bucket; EMAIL?: { send(m: unknown): Promise<unknown> } };

const json = (body: unknown, status = 200) => Response.json(body, { status });
/** Sirf dabane wale ko dikhe (flags 64 = ephemeral) */
const privateReply = (content: string, extra: Record<string, unknown> = {}) => json({ type: 4, data: { content, flags: 64, allowed_mentions: { parse: [] }, ...extra } });

const SITE = "https://l4packs.com";

function help() {
  return privateReply("", {
    embeds: [
      brand({
        title: "L4Packs bot",
        description: [
          "Free scenepacks and clip packs for video editors. Every download happens on the website.",
          "",
          "**/search**: scenepacks and clip packs by title or character",
          "**/music**, **/sfx**, **/voiceline**, **/pictures**, **/tutorials**: the creator kit",
          "**/trending**, **/new**: this week's top titles and the newest packs",
          "**/profile**: your free downloads left (only you see it)",
          "**/request**: ask for a pack, +1 other requests (you get a DM when it drops)",
          "**/apply**: apply to become an L4 creator",
          "**/pings**: choose which pings you get",
          "",
          "Need the team? Open a private ticket in the support channel.",
        ].join("\n"),
      }),
    ],
    components: [
      {
        type: 1,
        components: [
          { type: 2, style: 5, label: "Open L4Packs", url: SITE },
          { type: 2, style: 1, label: "Request a pack", custom_id: "req:form:t:" },
          { type: 2, style: 2, label: "Become a creator", custom_id: "app:open" },
        ],
      },
    ],
  });
}

/** Ping button: role hai toh hatao, nahi toh do */
async function togglePing(env: Env, it: Interaction, key: PingRole) {
  const s = await readDiscordSettings(env.DB);
  const roleId = s.roles[key];
  const member = it.member;
  if (!member || !it.guild_id || it.guild_id !== s.guildId || !roleId) return privateReply("This button isn't set up on this server yet.");
  const has = member.roles.includes(roleId);
  try {
    await discordApi(env, has ? "DELETE" : "PUT", `/guilds/${it.guild_id}/members/${member.user.id}/roles/${roleId}`, undefined, "L4Packs: ping picker");
  } catch (e) {
    console.error("[discord] ping role", e instanceof DiscordError ? `${e.status} ${e.code} ${e.message}` : e);
    return privateReply("Couldn't change your pings right now. Please tell a staff member.");
  }
  const what = key === "drops" ? "new titles" : "site news";
  return privateReply(has ? `Done. You won't be pinged for ${what} anymore.` : `Done. You'll be pinged for ${what}.`);
}

const roleLabel = (k: WantedKey) =>
  k.startsWith("cat:") ? (categoryRoleNames.find((c) => c.id === k.slice(4))?.name ?? k) : ({ member: "Member", creator: "Creator", staff: "Staff", premium: "Premium" } as Record<string, string>)[k];

/**
 * "Get my roles" (D2): Discord id → website account → roles abhi. Discord ko 3 s mein jawab chahiye aur roles mein 2 calls lagti hain,
 * isliye pehle "soch raha hoon" (type 5), phir wahi message edit.
 */
async function syncRoles(env: Env, it: Interaction, ctx: Pick<ExecutionContext, "waitUntil">) {
  const s = await readDiscordSettings(env.DB);
  const userId = it.member?.user.id;
  if (!userId || !it.guild_id || it.guild_id !== s.guildId) return privateReply("This button isn't set up on this server yet.");
  if (!s.roleSync) return privateReply("Roles from the website are turned off right now.");
  const acc = await env.DB.prepare("SELECT user_id AS id FROM accounts WHERE provider_id = 'discord' AND account_id = ?1").bind(userId).first<{ id: string }>();
  if (!acc)
    return privateReply("You don't have an L4Packs account yet. Log in on the website with this Discord account, then press the button again.", {
      components: [{ type: 1, components: [{ type: 2, style: 5, label: "Log in on L4Packs", url: `${SITE}/account` }] }],
    });

  const reply = (content: string) =>
    discordApi(env, "PATCH", `/webhooks/${it.application_id}/${it.token}/messages/@original`, { content, allowed_mentions: { parse: [] } }).catch((e) =>
      console.error("[discord] roles reply", e instanceof DiscordError ? `${e.status} ${e.message}` : e),
    );
  ctx.waitUntil(
    (async () => {
      try {
        const r = await syncNow(env, s, acc.id);
        if (r?.sync === "done") {
          const keys = JSON.parse(r.roles) as WantedKey[];
          await reply(keys.length ? `Done. Your roles: ${keys.map(roleLabel).join(", ")}.` : "Done. Your account has no roles here right now.");
        } else await reply("Couldn't update your roles right now. We'll try again automatically in a few minutes.");
      } catch (e) {
        console.error("[discord] roles button", e);
        await reply("Couldn't update your roles right now. We'll try again automatically in a few minutes.");
      }
    })(),
  );
  // 5 = jawab baad mein, flags 64 = sirf use dikhe
  return json({ type: 5, data: { flags: 64 } });
}

/** D3 ke commands. Jawab sabko dikhta hai (search result channel mein share ho), /profile sirf use */
async function runSearch(db: D1Database, name: string, query: unknown, userId: string | undefined) {
  const send = (m: Message) => json({ type: 4, data: { allowed_mentions: { parse: [] }, ...m } });
  try {
    if (name === "search") return send(await searchResult(db, query));
    if (kitCommands.some((k) => k.name === name)) return send(await kitResult(db, name, query));
    if (name === "trending") return send(await trending(db));
    if (name === "new") return send(await newest(db));
    if (name === "profile") return userId ? send(await profile(db, userId)) : privateReply("Use this inside the L4Packs server.");
  } catch (e) {
    console.error("[discord] command", name, e);
    return privateReply("Search isn't working right now. Try again in a minute, or use l4packs.com.");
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

  // 4 = type karte waqt suggestions (Discord ko 3 s mein chahiye, sirf ek D1 query)
  if (it.type === 4) {
    const name = it.data?.name ?? "";
    const typed = it.data?.options?.find((o) => o.focused)?.value;
    try {
      const choices =
        name === "search" ? await searchSuggestions(env.DB, typed) : name === "request" ? await requestSuggestions(env.DB, typed) : await kitSuggestions(env.DB, name, typed);
      return json({ type: 8, data: { choices } });
    } catch (e) {
      console.error("[discord] suggest", name, e);
      return json({ type: 8, data: { choices: [] } });
    }
  }

  if (it.type === 2) {
    const name = it.data?.name ?? "";
    const query = it.data?.options?.find((o) => o.name === "query")?.value;
    const search = await runSearch(env.DB, name, query, it.member?.user.id);
    if (search) return search;
    if (name === "request" || name === "apply") return guarded(name, () => (name === "request" ? requestCommand(env.DB, it) : applyCommand(env.DB, it)));
    if (it.data?.name === "help") return help();
    if (it.data?.name === "pings") return privateReply("", pingPickerMessage(await readDiscordSettings(env.DB)));
    return privateReply("This command isn't available yet.");
  }

  if (it.type === 3) {
    const id = it.data?.custom_id ?? "";
    const [kind, key] = id.split(":");
    if (kind === "ping" && key && isPingRole(key)) return togglePing(env, it, key);
    if (id === "roles:sync") return syncRoles(env, it, ctx);
    // D4: +1, request form, creator form, DM band
    const vote = id.match(/^req:vote:(\d{1,9})$/);
    if (vote) return guarded("vote", () => voteButton(env, it, Number(vote[1]), ctx));
    if (id.startsWith("req:form:")) return guarded("request form", () => requestFormButton(env.DB, id.slice(9)));
    if (id === "app:open") return guarded("apply", () => applyCommand(env.DB, it));
    if (id === "dm:off") return guarded("dm off", () => stopDms(env.DB, it));
    // D5: tickets
    if (id === "tk:open") return guarded("ticket topic", async () => ticketTopicPicked(env, await readDiscordSettings(env.DB), it));
    const tk = id.match(/^tk:(claim|close|closeyes):(\d{1,9})$/);
    if (tk)
      return guarded("ticket", async () => {
        const s = await readDiscordSettings(env.DB);
        const n = Number(tk[2]);
        return tk[1] === "claim" ? claimTicket(env, s, it, n) : tk[1] === "close" ? closeTicketAsk(env, s, it, n) : closeTicketConfirmed(env, s, it, n, ctx);
      });
    return privateReply("This button doesn't work anymore.");
  }

  // 5 = pop-up form bheja
  if (it.type === 5) {
    const id = it.data?.custom_id ?? "";
    if (id === "req:add") return guarded("request", () => submitRequest(env, it));
    if (id.startsWith("tk:add:")) return guarded("ticket", async () => submitTicket(env, await readDiscordSettings(env.DB), it, ctx));
    if (id === "app:add") return guarded("application", () => submitApply(env, it, ctx));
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
