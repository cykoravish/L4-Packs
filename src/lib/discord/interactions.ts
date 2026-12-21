// Discord ka darwaza: POST /api/discord/interactions (worker.ts seedha yahan bhejta hai, Next ke bina = tez + kam CPU).
// Developer Portal → General Information → "Interactions Endpoint URL" = https://l4packs.com/api/discord/interactions
// Discord 3 second mein jawab maangta hai. Har request ka signature pehle check (verify.ts).

import { discordApi, DiscordError, type DiscordEnv } from "./api";
import { pingPickerMessage } from "./setup";
import { isPingRole, type PingRole } from "./settings";
import { readDiscordSettings, syncNow } from "./sync";
import type { WantedKey } from "./roles";
import { categoryRoleNames } from "./roles";

export const INTERACTIONS_PATH = "/api/discord/interactions";

type Env = DiscordEnv & { DB: D1Database };

type Interaction = {
  type: 1 | 2 | 3 | 4 | 5;
  application_id: string;
  token: string;
  guild_id?: string;
  member?: { user: { id: string; username: string }; roles: string[] };
  data?: { name?: string; custom_id?: string };
};

const json = (body: unknown, status = 200) => Response.json(body, { status });
/** Sirf dabane wale ko dikhe (flags 64 = ephemeral) */
const privateReply = (content: string, extra: Record<string, unknown> = {}) => json({ type: 4, data: { content, flags: 64, allowed_mentions: { parse: [] }, ...extra } });

const SITE = "https://l4packs.com";

function help() {
  return privateReply("", {
    embeds: [
      {
        title: "L4Packs bot",
        color: 0xc3ef2e,
        description: [
          "Free scenepacks and clip packs for video editors. Every download happens on the website.",
          "",
          "**/pings**: choose which pings you get",
          "More commands are coming: pack search, music, SFX, requests, creator applications and support tickets.",
        ].join("\n"),
      },
    ],
    components: [
      {
        type: 1,
        components: [
          { type: 2, style: 5, label: "Open L4Packs", url: SITE },
          { type: 2, style: 5, label: "Request a pack", url: `${SITE}/request` },
          { type: 2, style: 5, label: "Become a creator", url: `${SITE}/creators/apply` },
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

  if (it.type === 2) {
    if (it.data?.name === "help") return help();
    if (it.data?.name === "pings") return privateReply("", pingPickerMessage());
    return privateReply("This command isn't available yet.");
  }

  if (it.type === 3) {
    const id = it.data?.custom_id ?? "";
    const [kind, key] = id.split(":");
    if (kind === "ping" && key && isPingRole(key)) return togglePing(env, it, key);
    if (id === "roles:sync") return syncRoles(env, it, ctx);
    return privateReply("This button doesn't work anymore.");
  }

  return privateReply("Not supported.");
}
