// Server ka setup (D1): roles + channels banana, AutoMod rules, ping picker, slash commands register karna.
// Admin → Discord ke buttons inhe chalate hain (db/queries/discord.ts owner check karta hai). Next import nahi.
// Workers Free: ek request mein max 50 bahar ki calls. Poora setup ~25 calls, AutoMod ~6.

import { bits, ZERO, CHANNEL_CATEGORY, CHANNEL_TEXT, discordApi, P, type DAutoModRule, type DChannel, type DGuild, type DiscordEnv, type DRole } from "./api";
import { blueprintChannels, blueprintRoles, type Access, type ChannelKey, type RoleKey } from "./blueprint";
import { commandList } from "./commands";
import { categoryRoleNames } from "./roles";
import type { DiscordSettings } from "./settings";

type Overwrite = { id: string; type: 0 | 1; allow: string; deny: string };

const BOT_IN_CHANNEL = bits(P.VIEW_CHANNEL, P.SEND_MESSAGES, P.EMBED_LINKS, P.ATTACH_FILES, P.READ_HISTORY, P.MENTION_EVERYONE, P.MANAGE_CHANNELS, P.MANAGE_MESSAGES);

/** Channel ki permissions. @everyone ki id = server ki id, bot = member overwrite (type 1) app id se */
function overwrites(access: Access, guildId: string, botId: string, roles: Partial<Record<RoleKey, string>>): Overwrite[] {
  const ow = (id: string | undefined, type: 0 | 1, allow: bigint, deny = ZERO) => (id ? [{ id, type, allow: String(allow), deny: String(deny) }] : []);
  const bot = ow(botId, 1, BOT_IN_CHANNEL);
  if (access === "public") return [];
  if (access === "readonly")
    return [
      ...ow(guildId, 0, bits(P.VIEW_CHANNEL, P.READ_HISTORY), bits(P.SEND_MESSAGES, P.CREATE_PUBLIC_THREADS, P.CREATE_PRIVATE_THREADS, P.SEND_IN_THREADS)),
      ...ow(roles.staff, 0, bits(P.SEND_MESSAGES)),
      ...bot,
    ];
  const see = bits(P.VIEW_CHANNEL, P.SEND_MESSAGES, P.READ_HISTORY, P.EMBED_LINKS, P.ATTACH_FILES);
  return [...ow(guildId, 0, ZERO, bits(P.VIEW_CHANNEL)), ...ow(roles.staff, 0, see), ...(access === "creators" ? ow(roles.creator, 0, see) : []), ...bot];
}

export const listBotGuilds = (env: DiscordEnv) => discordApi<DGuild[]>(env, "GET", "/users/@me/guilds");
export const getGuild = (env: DiscordEnv, id: string) => discordApi<DGuild>(env, "GET", `/guilds/${id}?with_counts=true`);
export const getRoles = (env: DiscordEnv, id: string) => discordApi<DRole[]>(env, "GET", `/guilds/${id}/roles`);
export const getChannels = (env: DiscordEnv, id: string) => discordApi<DChannel[]>(env, "GET", `/guilds/${id}/channels`);

export type SetupResult = { roles: DiscordSettings["roles"]; channels: DiscordSettings["channels"]; created: string[]; found: string[] };

/**
 * Jo nahi hai woh banao. Pehle se bana (saved id, ya same naam + same type) chhod dete hain, uski permissions bhi
 * nahi chhoote: owner ne Discord mein kuch badla ho toh woh rehta hai.
 */
export async function setupServer(env: DiscordEnv & { DISCORD_CLIENT_ID: string }, guildId: string, saved: Pick<DiscordSettings, "roles" | "channels">): Promise<SetupResult> {
  const [roles, channels] = await Promise.all([getRoles(env, guildId), getChannels(env, guildId)]);
  const created: string[] = [];
  const found: string[] = [];
  const reason = "L4Packs: server setup from the admin panel";

  const roleIds: SetupResult["roles"] = {};
  for (const r of blueprintRoles) {
    const have = roles.find((x) => x.id === saved.roles[r.key]) ?? roles.find((x) => !x.managed && x.name.toLowerCase() === r.name.toLowerCase());
    if (have) {
      roleIds[r.key] = have.id;
      found.push(`@${have.name}`);
      continue;
    }
    const made = await discordApi<DRole>(env, "POST", `/guilds/${guildId}/roles`, { name: r.name, color: r.color, hoist: r.hoist, mentionable: false, permissions: "0" }, reason);
    roleIds[r.key] = made.id;
    created.push(`@${r.name}`);
  }

  const channelIds: SetupResult["channels"] = {};
  // Categories pehle (blueprint mein woh apne channels se pehle hain)
  for (const c of blueprintChannels) {
    const type = c.category ? CHANNEL_CATEGORY : CHANNEL_TEXT;
    const have =
      channels.find((x) => x.id === saved.channels[c.key] && x.type === type) ??
      channels.find((x) => x.type === type && x.name.toLowerCase() === c.name.toLowerCase() && (c.category || !c.parent || x.parent_id === channelIds[c.parent]));
    if (have) {
      channelIds[c.key] = have.id;
      found.push(c.category ? have.name : `#${have.name}`);
      continue;
    }
    const made = await discordApi<DChannel>(
      env,
      "POST",
      `/guilds/${guildId}/channels`,
      {
        name: c.name,
        type,
        ...(c.topic && { topic: c.topic }),
        ...(c.parent && channelIds[c.parent] && { parent_id: channelIds[c.parent] }),
        permission_overwrites: overwrites(c.access, guildId, env.DISCORD_CLIENT_ID, roleIds),
      },
      reason,
    );
    channelIds[c.key] = made.id;
    created.push(c.category ? c.name : `#${c.name}`);
  }
  return { roles: roleIds, channels: channelIds, created, found };
}

/**
 * Category creator roles (D2): "Anime creator", "Movies creator"… Website pe jis category ki upload permission hai, wahi role.
 * Jo hai (saved id ya same naam) use rakho, baaki banao: 1 + max 10 calls.
 */
export async function setupCategoryRoles(env: DiscordEnv, guildId: string, saved: Record<string, string>) {
  const roles = await getRoles(env, guildId);
  const ids: Record<string, string> = {};
  const created: string[] = [];
  for (const c of categoryRoleNames) {
    const have = roles.find((x) => x.id === saved[c.id]) ?? roles.find((x) => !x.managed && x.name.toLowerCase() === c.name.toLowerCase());
    if (have) {
      ids[c.id] = have.id;
      continue;
    }
    const made = await discordApi<DRole>(env, "POST", `/guilds/${guildId}/roles`, { name: c.name, color: 0, hoist: false, mentionable: false, permissions: "0" }, "L4Packs: category creator roles");
    ids[c.id] = made.id;
    created.push(`@${c.name}`);
  }
  return { ids, created };
}

// ---------- AutoMod (Discord ka apna, bot ke bina bhi chalta hai) ----------
const AUTOMOD = {
  spam: "L4: Block spam",
  mentions: "L4: Mass mentions",
  words: "L4: Slurs and sexual content",
  invites: "L4: Other server invites",
} as const;

/** 4 rules: jo naam se pehle hai use chhodo. Alert #staff-log mein. Server ka owner Discord mein inhe badal sakta hai. */
export async function setupAutoMod(env: DiscordEnv, guildId: string, alertChannel: string | undefined, exempt: string[]): Promise<{ created: string[]; found: string[] }> {
  const rules = await discordApi<DAutoModRule[]>(env, "GET", `/guilds/${guildId}/auto-moderation/rules`);
  const actions = (custom: string) => [
    { type: 1, metadata: { custom_message: custom } },
    ...(alertChannel ? [{ type: 2, metadata: { channel_id: alertChannel } }] : []),
  ];
  const wanted = [
    { name: AUTOMOD.spam, trigger_type: 3, actions: actions("This looked like spam, so it wasn't sent.") },
    { name: AUTOMOD.mentions, trigger_type: 5, trigger_metadata: { mention_total_limit: 6, mention_raid_protection_enabled: true }, actions: actions("Too many mentions in one message.") },
    { name: AUTOMOD.words, trigger_type: 4, trigger_metadata: { presets: [2, 3] }, actions: actions("That message breaks the server rules.") },
    {
      name: AUTOMOD.invites,
      trigger_type: 1,
      trigger_metadata: { regex_patterns: ["(discord\\.gg|discord(app)?\\.com/invite)/[a-z0-9-]+"] },
      actions: actions("Invites to other servers aren't allowed here."),
    },
  ];
  const created: string[] = [];
  const found: string[] = [];
  for (const w of wanted) {
    if (rules.some((r) => r.name === w.name)) {
      found.push(w.name);
      continue;
    }
    await discordApi(env, "POST", `/guilds/${guildId}/auto-moderation/rules`, { ...w, event_type: 1, enabled: true, exempt_roles: exempt }, "L4Packs: AutoMod setup");
    created.push(w.name);
  }
  return { created, found };
}

// ---------- Ping picker (#welcome) ----------
export function pingPickerMessage() {
  return {
    embeds: [
      {
        title: "Pick your pings",
        description:
          "Choose what you want to be pinged for. Press a button again to turn it off.\n\n🎬 **New titles**: every new anime, movie, series or game on l4packs.com\n📣 **Site news**: updates and big announcements\n\n🔗 **Get my roles**: log in on l4packs.com with this Discord account first, then press it to get your Member / Creator roles.",
        color: 0xc3ef2e,
      },
    ],
    components: [
      {
        type: 1,
        components: [
          { type: 2, style: 2, custom_id: "ping:drops", label: "New titles", emoji: { name: "🎬" } },
          { type: 2, style: 2, custom_id: "ping:updates", label: "Site news", emoji: { name: "📣" } },
          { type: 2, style: 1, custom_id: "roles:sync", label: "Get my roles", emoji: { name: "🔗" } },
          { type: 2, style: 5, url: "https://l4packs.com", label: "Open L4Packs" },
        ],
      },
    ],
    allowed_mentions: { parse: [] },
  };
}

/** Bot ka panel message: naya bhejo, ya pehle wala edit karo (dobara dabane pe duplicate nahi) */
export async function postPanel(env: DiscordEnv, channelId: string, existing: DiscordSettings["pingMessage"], body: unknown) {
  if (existing?.channelId === channelId) {
    try {
      await discordApi(env, "PATCH", `/channels/${channelId}/messages/${existing.messageId}`, body);
      return { channelId, messageId: existing.messageId, updated: true };
    } catch {
      // Message delete ho gaya: naya bhejo
    }
  }
  const msg = await discordApi<{ id: string }>(env, "POST", `/channels/${channelId}/messages`, body);
  return { channelId, messageId: msg.id, updated: false };
}

export const postPingPicker = (env: DiscordEnv, channelId: string, existing: DiscordSettings["pingMessage"]) => postPanel(env, channelId, existing, pingPickerMessage());

// ---------- Slash commands ----------
/** Saare global commands ek saath (PUT = jo list mein nahi woh hat jaata hai) */
export const registerCommands = (env: DiscordEnv & { DISCORD_CLIENT_ID: string }) =>
  discordApi<{ name: string }[]>(env, "PUT", `/applications/${env.DISCORD_CLIENT_ID}/commands`, commandList);

/** Admin page ke liye: blueprint ki har cheez server mein hai ya nahi */
export async function serverStatus(env: DiscordEnv, guildId: string, saved: DiscordSettings) {
  const [guild, roles, channels] = await Promise.all([getGuild(env, guildId), getRoles(env, guildId), getChannels(env, guildId)]);
  const botRole = roles.find((r) => r.tags?.bot_id === (env as { DISCORD_CLIENT_ID?: string }).DISCORD_CLIENT_ID);
  // Discord ka kram: position, barabar ho toh purana (chhoti id) upar. Bot sirf apne se neeche wale roles de sakta hai
  const belowBot = (r: DRole) => !botRole || r.position < botRole.position || (r.position === botRole.position && BigInt(r.id) > BigInt(botRole.id));
  return {
    guild,
    botRolePosition: botRole?.position ?? 0,
    roles: blueprintRoles.map((r) => {
      const have = roles.find((x) => x.id === saved.roles[r.key]);
      return { key: r.key, name: have?.name ?? r.name, text: r.text, exists: Boolean(have), belowBot: have ? belowBot(have) : true };
    }),
    categoryRoles: categoryRoleNames.map((c) => {
      const have = roles.find((x) => x.id === saved.categoryRoles[c.id]);
      return { id: c.id, name: have?.name ?? c.name, exists: Boolean(have), belowBot: have ? belowBot(have) : true };
    }),
    channels: blueprintChannels.map((c) => {
      const have = channels.find((x) => x.id === saved.channels[c.key]);
      return { key: c.key as ChannelKey, name: have?.name ?? c.name, category: c.category, text: c.text, exists: Boolean(have) };
    }),
  };
}
