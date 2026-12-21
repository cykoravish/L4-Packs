// Discord ka darwaza: POST /api/discord/interactions (worker.ts seedha yahan bhejta hai, Next ke bina = tez + kam CPU).
// Developer Portal → General Information → "Interactions Endpoint URL" = https://l4packs.com/api/discord/interactions
// Discord 3 second mein jawab maangta hai. Har request ka signature pehle check (verify.ts).

import { discordApi, DiscordError, type DiscordEnv } from "./api";
import { pingPickerMessage } from "./setup";
import { isPingRole, parseDiscordSettings, type PingRole } from "./settings";

export const INTERACTIONS_PATH = "/api/discord/interactions";

type Env = DiscordEnv & { DB: D1Database };

type Interaction = {
  type: 1 | 2 | 3 | 4 | 5;
  guild_id?: string;
  member?: { user: { id: string; username: string }; roles: string[] };
  data?: { name?: string; custom_id?: string };
};

const json = (body: unknown, status = 200) => Response.json(body, { status });
/** Sirf dabane wale ko dikhe (flags 64 = ephemeral) */
const privateReply = (content: string, extra: Record<string, unknown> = {}) => json({ type: 4, data: { content, flags: 64, allowed_mentions: { parse: [] }, ...extra } });

async function readSettings(db: D1Database) {
  const row = await db.prepare("SELECT value FROM settings WHERE key = 'discord'").first<{ value: string }>();
  try {
    return parseDiscordSettings(row ? JSON.parse(row.value) : null);
  } catch {
    return parseDiscordSettings(null);
  }
}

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
  const s = await readSettings(env.DB);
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

export async function handleInteraction(req: Request, env: Env, verify: (req: Request, key: string) => Promise<string | null>) {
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
    return privateReply("This button doesn't work anymore.");
  }

  return privateReply("Not supported.");
}
