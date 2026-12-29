// Discord REST API, bot ke token se (Discord D1). worker.ts aur Next dono isse use karte hain: next / server-only import nahi.
// Token: secret DISCORD_BOT_TOKEN (client ki app "L4Packs" ka bot, 21 Dec). App id = DISCORD_CLIENT_ID.

export const DISCORD_API = "https://discord.com/api/v10";

export type DiscordEnv = { DISCORD_BOT_TOKEN?: string; DISCORD_CLIENT_ID?: string; DISCORD_PUBLIC_KEY?: string; BETTER_AUTH_URL?: string; DISCORD_LOCAL_OK?: string };

/** Discord ne mana kiya. `code`: Discord ka apna error number (jaise 50013 = permission nahi) */
export class DiscordError extends Error {
  constructor(
    readonly status: number,
    readonly code: number | null,
    message: string,
  ) {
    super(message);
    this.name = "DiscordError";
  }
}

/**
 * Local site ke paas bhi asli bot token hota hai, aur live DB ki copy mein asli server ki ids. 29 Dec ko aise hi test packs
 * client ke server pe post ho gaye. Isliye localhost se bot kuch nahi likhta, jab tak .dev.vars mein DISCORD_LOCAL_OK=1 na ho
 * (sirf test server ke saath).
 */
const localBlocked = (env: DiscordEnv) => /\/\/(localhost|127\.|\[::1\])/.test(env.BETTER_AUTH_URL ?? "") && env.DISCORD_LOCAL_OK !== "1";
export const botReady = (env: DiscordEnv) => Boolean(env.DISCORD_BOT_TOKEN && env.DISCORD_CLIENT_ID) && !localBlocked(env);

/**
 * Ek API call. 429 (rate limit) pe Discord jitna kahe utna ruk ke dobara, 3 baar tak (har baar max 5 s).
 * `reason`: Discord ke apne audit log mein dikhta hai (server ka owner dekh sake bot ne kya kiya).
 */
export async function discordApi<T = unknown>(env: DiscordEnv, method: string, path: string, body?: unknown, reason?: string): Promise<T> {
  if (!env.DISCORD_BOT_TOKEN) throw new DiscordError(0, null, "The DISCORD_BOT_TOKEN secret is missing.");
  if (method !== "GET" && localBlocked(env)) throw new DiscordError(0, null, "The bot doesn't post from a local site.");
  const headers: Record<string, string> = { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`, "User-Agent": "DiscordBot (https://l4packs.com, 1.0)" };
  if (body !== undefined) headers["content-type"] = "application/json";
  if (reason) headers["X-Audit-Log-Reason"] = encodeURIComponent(reason);

  for (let attempt = 0; ; attempt++) {
    const res = await fetch(DISCORD_API + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    if (res.status === 429 && attempt < 3) {
      const wait = Number((await res.json().catch(() => ({})) as { retry_after?: number }).retry_after ?? 1);
      await new Promise((r) => setTimeout(r, Math.min(5, Math.max(0.2, wait)) * 1000));
      continue;
    }
    // Is route ki requests khatam: agli call se pehle khud ruko (429 + retry = ek extra call, Workers Free pe 50 ki had)
    if (res.headers.get("x-ratelimit-remaining") === "0") {
      const after = Number(res.headers.get("x-ratelimit-reset-after") ?? 0);
      if (after > 0) await new Promise((r) => setTimeout(r, Math.min(5, after) * 1000));
    }
    if (res.status === 204) return undefined as T;
    const data = (await res.json().catch(() => null)) as (T & { code?: number; message?: string }) | null;
    if (!res.ok) throw new DiscordError(res.status, data?.code ?? null, data?.message ?? `HTTP ${res.status}`);
    return data as T;
  }
}

// ---------- Permissions (bits) ----------
// Discord ke permission bits bade number hain (2^40 tak), isliye BigInt, API ko string jaati hai.
/** tsconfig ES2017 hai: 1n jaise BigInt literal nahi chalte */
const bit = (n: number) => BigInt(1) << BigInt(n);
export const ZERO = BigInt(0);

export const P = {
  CREATE_INVITE: bit(0),
  KICK_MEMBERS: bit(1),
  BAN_MEMBERS: bit(2),
  ADMINISTRATOR: bit(3),
  MANAGE_CHANNELS: bit(4),
  MANAGE_GUILD: bit(5),
  ADD_REACTIONS: bit(6),
  VIEW_AUDIT_LOG: bit(7),
  VIEW_CHANNEL: bit(10),
  SEND_MESSAGES: bit(11),
  MANAGE_MESSAGES: bit(13),
  EMBED_LINKS: bit(14),
  ATTACH_FILES: bit(15),
  READ_HISTORY: bit(16),
  MENTION_EVERYONE: bit(17),
  USE_COMMANDS: bit(31),
  MANAGE_ROLES: bit(28),
  MANAGE_THREADS: bit(34),
  CREATE_PUBLIC_THREADS: bit(35),
  CREATE_PRIVATE_THREADS: bit(36),
  SEND_IN_THREADS: bit(38),
  MOVE_MEMBERS: bit(24),
  MANAGE_EXPRESSIONS: bit(30),
  MODERATE_MEMBERS: bit(40),
  CREATE_EXPRESSIONS: bit(43),
} as const;

export const bits = (...p: bigint[]) => p.reduce((a, b) => a | b, ZERO);

/**
 * Bot ko server mein jo chahiye: roles dena (sync), channels + tickets banana, AutoMod + onboarding (Manage Server),
 * messages / embeds / threads, aur staff commands (kick, ban, timeout, audit log). Administrator jaan-boojh ke nahi.
 * 23 Dec: invite (#our-ad), emoji (software logos), Move members (Join to Create voice, Batch B).
 */
export const BOT_PERMISSIONS = bits(
  P.CREATE_INVITE,
  P.MANAGE_EXPRESSIONS,
  P.CREATE_EXPRESSIONS,
  P.MOVE_MEMBERS,
  P.MANAGE_CHANNELS,
  P.MANAGE_GUILD,
  P.VIEW_CHANNEL,
  P.SEND_MESSAGES,
  P.ADD_REACTIONS,
  P.MANAGE_MESSAGES,
  P.EMBED_LINKS,
  P.ATTACH_FILES,
  P.READ_HISTORY,
  P.MENTION_EVERYONE,
  P.MANAGE_ROLES,
  P.MANAGE_THREADS,
  P.CREATE_PUBLIC_THREADS,
  P.CREATE_PRIVATE_THREADS,
  P.SEND_IN_THREADS,
  P.KICK_MEMBERS,
  P.BAN_MEMBERS,
  P.MODERATE_MEMBERS,
  P.VIEW_AUDIT_LOG,
);

/**
 * Is server mein bot ki apni permissions (uska integration role). Discord bot ko sirf wahi dene deta hai jo uske paas hai,
 * isliye role / @everyone badalne se pehle isse mask karo. Administrator = sab.
 */
export function botPermissions(roles: DRole[], clientId: string | undefined) {
  const p = BigInt(roles.find((r) => r.tags?.bot_id === clientId)?.permissions ?? "0");
  return (p & P.ADMINISTRATOR) !== ZERO ? ~ZERO : p;
}

/** Bot ko kisi server mein add karne ka link (sirf team: app private hai) */
export const botInviteUrl = (clientId: string, guildId?: string) =>
  `https://discord.com/oauth2/authorize?client_id=${clientId}&scope=bot+applications.commands&permissions=${BOT_PERMISSIONS}&integration_type=0${guildId ? `&guild_id=${guildId}&disable_guild_select=true` : ""}`;

// ---------- Types (sirf jo hum use karte hain) ----------
export type DGuild = {
  id: string;
  name: string;
  icon: string | null;
  owner_id?: string;
  features?: string[];
  approximate_member_count?: number;
  system_channel_id?: string | null;
  rules_channel_id?: string | null;
  public_updates_channel_id?: string | null;
  safety_alerts_channel_id?: string | null;
  verification_level?: number;
};
export type DRole = { id: string; name: string; position: number; managed: boolean; color: number; mentionable: boolean; permissions?: string; tags?: { bot_id?: string; premium_subscriber?: null } };
export type DTag = { id: string; name: string; moderated: boolean; emoji_id: string | null; emoji_name: string | null };
export type DChannel = {
  id: string;
  guild_id?: string;
  name: string;
  type: number;
  parent_id: string | null;
  position: number;
  topic?: string | null;
  available_tags?: DTag[];
  rate_limit_per_user?: number;
  permission_overwrites?: { id: string; type: 0 | 1; allow: string; deny: string }[];
};
export type DAutoModRule = { id: string; name: string; trigger_type: number; enabled: boolean };
export type DMessage = { id: string; content: string; timestamp: string; author: { id: string; username: string; global_name?: string | null; bot?: boolean }; embeds?: { title?: string; description?: string }[]; attachments?: { filename: string; url: string }[] };

export const CHANNEL_TEXT = 0;
export const CHANNEL_VOICE = 2;
export const CHANNEL_CATEGORY = 4;
export const CHANNEL_FORUM = 15;
