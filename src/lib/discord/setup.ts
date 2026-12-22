// Server ka setup: roles + channels banana (layout 2), #requests forum ke tags, AutoMod, slash commands register.
// Admin → Discord ke buttons inhe chalate hain (db/queries/discord.ts owner check karta hai). Next import nahi.
// Workers Free: ek request mein max 50 bahar ki calls. Khaali server pe setup ~32 calls, upgrade ~25.

import { bits, ZERO, CHANNEL_CATEGORY, CHANNEL_FORUM, CHANNEL_TEXT, discordApi, P, type DAutoModRule, type DChannel, type DGuild, type DiscordEnv, type DRole, type DTag } from "./api";
import {
  bareName,
  blueprintChannels,
  blueprintRoles,
  categoryTag,
  kindTags,
  LAYOUT,
  priorityTag,
  statusTags,
  type Access,
  type ChannelKey,
  type ChannelKind,
  type ForumTag,
  type RoleKey,
} from "./blueprint";
import { commandList } from "./commands";
import { categoryRoleNames } from "./roles";
import type { DiscordSettings, MessageRef } from "./settings";

type Overwrite = { id: string; type: 0 | 1; allow: string; deny: string };

const BOT_IN_CHANNEL = bits(
  P.VIEW_CHANNEL,
  P.SEND_MESSAGES,
  P.EMBED_LINKS,
  P.ATTACH_FILES,
  P.READ_HISTORY,
  P.MENTION_EVERYONE,
  P.MANAGE_CHANNELS,
  P.MANAGE_MESSAGES,
  P.MANAGE_THREADS,
  P.SEND_IN_THREADS,
);
const typeOf: Record<ChannelKind, number> = { category: CHANNEL_CATEGORY, text: CHANNEL_TEXT, forum: CHANNEL_FORUM };
const NO_CHAT = bits(P.SEND_MESSAGES, P.CREATE_PUBLIC_THREADS, P.CREATE_PRIVATE_THREADS, P.SEND_IN_THREADS);

/** Channel ki permissions. @everyone ki id = server ki id, bot = member overwrite (type 1) app id se */
export function overwrites(access: Access, guildId: string, botId: string, roles: Partial<Record<RoleKey, string>>): Overwrite[] {
  const ow = (id: string | undefined, type: 0 | 1, allow: bigint, deny = ZERO) => (id ? [{ id, type, allow: String(allow), deny: String(deny) }] : []);
  const bot = ow(botId, 1, BOT_IN_CHANNEL);
  const staffWrite = ow(roles.staff, 0, bits(P.SEND_MESSAGES, P.SEND_IN_THREADS, P.MANAGE_THREADS));
  if (access === "public") return [];
  if (access === "readonly") return [...ow(guildId, 0, bits(P.VIEW_CHANNEL, P.READ_HISTORY), NO_CHAT), ...staffWrite, ...bot];
  // Sirf slash commands: chat band, par commands chalte hain (Discord "Use Application Commands" dekhta hai)
  if (access === "commands") return [...ow(guildId, 0, bits(P.VIEW_CHANNEL, P.READ_HISTORY, P.USE_COMMANDS), NO_CHAT), ...staffWrite, ...bot];
  // Forum: naya post (= SEND_MESSAGES) sirf bot / staff, reply sab (SEND_IN_THREADS)
  if (access === "forum")
    return [
      ...ow(guildId, 0, bits(P.VIEW_CHANNEL, P.READ_HISTORY, P.SEND_IN_THREADS, P.ADD_REACTIONS), bits(P.SEND_MESSAGES, P.CREATE_PUBLIC_THREADS, P.CREATE_PRIVATE_THREADS)),
      ...staffWrite,
      ...bot,
    ];
  const see = bits(P.VIEW_CHANNEL, P.SEND_MESSAGES, P.READ_HISTORY, P.EMBED_LINKS, P.ATTACH_FILES, P.SEND_IN_THREADS);
  return [...ow(guildId, 0, ZERO, bits(P.VIEW_CHANNEL)), ...ow(roles.staff, 0, see), ...(access === "creators" ? ow(roles.creator, 0, see) : []), ...bot];
}

export const listBotGuilds = (env: DiscordEnv) => discordApi<DGuild[]>(env, "GET", "/users/@me/guilds");
export const getGuild = (env: DiscordEnv, id: string) => discordApi<DGuild>(env, "GET", `/guilds/${id}?with_counts=true`);
export const getRoles = (env: DiscordEnv, id: string) => discordApi<DRole[]>(env, "GET", `/guilds/${id}/roles`);
export const getChannels = (env: DiscordEnv, id: string) => discordApi<DChannel[]>(env, "GET", `/guilds/${id}/channels`);

/* ---------------- #requests forum ke tags ---------------- */

/** Kaunse tags chahiye: 4 status + 2 type + Priority + categories (Discord ki had 20) */
export function wantedTags(categories: { id: string; label: string }[]): ForumTag[] {
  const fixed = [...Object.values(statusTags), ...Object.values(kindTags), priorityTag];
  return [...fixed, ...categories.slice(0, 20 - fixed.length).map((c) => categoryTag(c.id, c.label))];
}

/**
 * Forum ke tags pakke karo: jo naam se pehle hai woh rakho (owner ne emoji badla ho toh bhi), baaki jodo.
 * Owner ke apne tags bhi rehte hain (jab tak 20 ki had na ho). Jawab: tag key → id.
 */
export async function ensureForumTags(env: DiscordEnv, forum: DChannel, categories: { id: string; label: string }[]) {
  const wanted = wantedTags(categories);
  const have = forum.available_tags ?? [];
  const byName = (n: string) => have.find((t) => t.name.toLowerCase() === n.toLowerCase());
  const missing = wanted.filter((w) => !byName(w.name));
  let tags: DTag[] = have;
  if (missing.length) {
    const list = [
      ...have.map((t) => ({ id: t.id, name: t.name, moderated: t.moderated, emoji_id: t.emoji_id, emoji_name: t.emoji_name })),
      ...missing.map((w) => ({ name: w.name, moderated: w.moderated, ...(w.emoji && { emoji_name: w.emoji }) })),
    ].slice(0, 20);
    const saved = await discordApi<DChannel>(env, "PATCH", `/channels/${forum.id}`, { available_tags: list }, "L4Packs: request forum tags");
    tags = saved.available_tags ?? [];
  }
  const ids: Record<string, string> = {};
  for (const w of wanted) {
    const t = tags.find((x) => x.name.toLowerCase() === w.name.toLowerCase());
    if (t) ids[w.key] = t.id;
  }
  return ids;
}

/* ---------------- Server setup ---------------- */

export type SetupResult = {
  roles: DiscordSettings["roles"];
  channels: DiscordSettings["channels"];
  forumTags: Record<string, string>;
  created: string[];
  updated: string[];
  /** Purane layout ke channel jo ab kaam ke nahi (owner Discord mein khud delete kare) */
  leftovers: string[];
};

const label = (kind: ChannelKind, name: string) => (kind === "category" ? name : `#${name}`);

/**
 * Jo nahi hai woh banao. Pehle se bana (saved id, ya same naam + same type) rakho, uski permissions nahi chhedte.
 * Layout purana ho (saved.layout < LAYOUT): naam, topic aur category ek baar naye wale, aur poora order theek.
 */
export async function setupServer(
  env: DiscordEnv & { DISCORD_CLIENT_ID: string },
  guildId: string,
  saved: Pick<DiscordSettings, "roles" | "channels" | "layout">,
  categories: { id: string; label: string }[],
): Promise<SetupResult> {
  const [roles, channels] = await Promise.all([getRoles(env, guildId), getChannels(env, guildId)]);
  const created: string[] = [];
  const updated: string[] = [];
  const leftovers: string[] = [];
  const reason = "L4Packs: server setup from the admin panel";
  const upgrade = saved.layout < LAYOUT;

  const roleIds: SetupResult["roles"] = {};
  for (const r of blueprintRoles) {
    const have = roles.find((x) => x.id === saved.roles[r.key]) ?? roles.find((x) => !x.managed && x.name.toLowerCase() === r.name.toLowerCase());
    if (have) {
      roleIds[r.key] = have.id;
      continue;
    }
    const made = await discordApi<DRole>(env, "POST", `/guilds/${guildId}/roles`, { name: r.name, color: r.color, hoist: r.hoist, mentionable: false, permissions: "0" }, reason);
    roleIds[r.key] = made.id;
    created.push(`@${r.name}`);
  }

  const channelIds: SetupResult["channels"] = {};
  const used = new Set<string>();
  let forum: DChannel | null = null;
  // Categories pehle (blueprint mein woh apne channels se pehle hain)
  for (const c of blueprintChannels) {
    const type = typeOf[c.kind];
    const parentId = c.parent ? channelIds[c.parent] : undefined;
    const savedOne = channels.find((x) => x.id === saved.channels[c.key]);
    // Saved channel ka type badal gaya (D4 ka text #requests → ab forum): purana chhod do, naya banao
    if (savedOne && savedOne.type !== type) leftovers.push(label(savedOne.type === CHANNEL_CATEGORY ? "category" : "text", savedOne.name));
    const have =
      (savedOne?.type === type ? savedOne : undefined) ??
      channels.find((x) => !used.has(x.id) && x.id !== savedOne?.id && x.type === type && bareName(x.name) === bareName(c.name) && (c.kind === "category" || !c.parent || x.parent_id === parentId));
    if (have) {
      used.add(have.id);
      channelIds[c.key] = have.id;
      if (c.kind === "forum") forum = have;
      if (upgrade) {
        const patch: Record<string, unknown> = {};
        if (have.name !== c.name) patch.name = c.name;
        if (c.kind !== "category" && c.topic && have.topic !== c.topic) patch.topic = c.topic;
        if (c.kind !== "category" && parentId && have.parent_id !== parentId) patch.parent_id = parentId;
        if (Object.keys(patch).length) {
          await discordApi(env, "PATCH", `/channels/${have.id}`, patch, reason);
          updated.push(label(c.kind, c.name));
        }
      }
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
        ...(parentId && { parent_id: parentId }),
        permission_overwrites: overwrites(c.access, guildId, env.DISCORD_CLIENT_ID, roleIds),
        // Forum: list view, nayi activity upar, tags ke saath
        ...(c.kind === "forum" && {
          default_forum_layout: 1,
          default_sort_order: 0,
          available_tags: wantedTags(categories).map((t) => ({ name: t.name, moderated: t.moderated, ...(t.emoji && { emoji_name: t.emoji }) })),
        }),
      },
      reason,
    );
    used.add(made.id);
    channelIds[c.key] = made.id;
    if (c.kind === "forum") forum = made;
    created.push(label(c.kind, c.name));
  }

  const forumTags = forum ? await ensureForumTags(env, forum, categories) : {};

  // Order: blueprint jaisa (ek call). Sirf upgrade ya kuch naya bana ho tab, warna owner ka apna order rehta hai
  if (upgrade || created.length) {
    const counters = new Map<string, number>();
    const positions = blueprintChannels
      .filter((c) => channelIds[c.key])
      .map((c) => {
        const group = c.parent ?? "_top";
        const n = counters.get(group) ?? 0;
        counters.set(group, n + 1);
        // parent_id yahan nahi: Discord ek call mein sirf ek channel ki category badalne deta hai (upar har channel pe ho chuki)
        return { id: channelIds[c.key]!, position: n };
      });
    await discordApi(env, "PATCH", `/guilds/${guildId}/channels`, positions, reason);
  }
  return { roles: roleIds, channels: channelIds, forumTags, created, updated, leftovers };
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

/** Bot ka panel message: naya bhejo, ya pehle wala edit karo (dobara dabane pe duplicate nahi) */
export async function postPanel(env: DiscordEnv, channelId: string, existing: MessageRef | undefined | null, body: unknown) {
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
      const have = channels.find((x) => x.id === saved.channels[c.key] && x.type === typeOf[c.kind]);
      return { key: c.key as ChannelKey, name: have?.name ?? c.name, kind: c.kind, parent: c.parent, text: c.text, exists: Boolean(have) };
    }),
  };
}
