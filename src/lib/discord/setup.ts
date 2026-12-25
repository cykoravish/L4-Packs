// Server ka setup: roles + channels banana (layout 3), forum tags, onboarding, AutoMod (spam trap ke saath), purani cheezein
// hatana, bot ki photo, slash commands register. Admin → Discord ke buttons inhe chalate hain (db/queries/discord.ts owner
// check karta hai). Next import nahi.
// Workers Free: ek request mein max 50 bahar ki calls. Layout 2 → 3 ka upgrade ~55 calls ka hai, isliye `Budget`:
// had aane se pehle ruk jaata hai, jo bana woh save, admin page "Continue setup" dikhata hai (agla dabaana wahin se).

import { bits, botPermissions, BOT_PERMISSIONS, ZERO, CHANNEL_CATEGORY, CHANNEL_FORUM, CHANNEL_TEXT, CHANNEL_VOICE, discordApi, P, type DAutoModRule, type DChannel, type DGuild, type DiscordEnv, type DRole, type DTag } from "./api";
import {
  accessChanged,
  bareName,
  blueprintChannels,
  blueprintRoles,
  categoryTag,
  kindTags,
  LAYOUT,
  pingRoleKeys,
  renamedChannels,
  retiredChannels,
  softwareEmoji,
  softwareRoleKeys,
  statusTags,
  type Access,
  type ChannelKey,
  type ChannelKind,
  type ForumTag,
  type RoleKey,
} from "./blueprint";
import { commandList } from "./commands";
import { invalid } from "../action-error";
import { SITE } from "./links";
import { staffRoleIds, type DiscordSettings, type MessageRef } from "./settings";

export type Overwrite = { id: string; type: 0 | 1; allow: string; deny: string };

/** Discord pe pehle se wahi permissions? (order se farak nahi) */
export const sameOverwrites = (a: Overwrite[] = [], b: Overwrite[]) => {
  const key = (o: Overwrite) => `${o.id}:${o.type}:${o.allow}:${o.deny}`;
  const x = a.map(key).sort().join("|"), y = b.map(key).sort().join("|");
  return x === y;
};

/** Ek setup run mein itni calls tak (50 ki had, 429 ke retry ke liye jagah chhod ke) */
const CALLS = 42;

/** Calls gin ke Discord API. Had aate hi `OutOfCalls` (setup jitna hua utna save karta hai) */
export class OutOfCalls extends Error {}
export class Budget {
  used = 0;
  constructor(
    private env: DiscordEnv,
    private max = CALLS,
  ) {}
  get left() {
    return this.max - this.used;
  }
  call<T = unknown>(method: string, path: string, body?: unknown, reason?: string) {
    if (this.used >= this.max) throw new OutOfCalls("Discord call budget used up");
    this.used++;
    return discordApi<T>(this.env, method, path, body, reason);
  }
}

export const BOT_IN_CHANNEL = bits(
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
const typeOf: Record<ChannelKind, number> = { category: CHANNEL_CATEGORY, text: CHANNEL_TEXT, forum: CHANNEL_FORUM, voice: CHANNEL_VOICE };
export const NO_CHAT = bits(P.SEND_MESSAGES, P.CREATE_PUBLIC_THREADS, P.CREATE_PRIVATE_THREADS, P.SEND_IN_THREADS);
const NO_THREADS = bits(P.CREATE_PUBLIC_THREADS, P.CREATE_PRIVATE_THREADS);

/**
 * Moderator role ki Discord permissions (bot ke paas bhi yahi hain, isliye de sakta hai). Send messages role pe bhi:
 * /lockdown @everyone se likhna chheenta hai, staff phir bhi likh sake.
 */
export const MOD_PERMISSIONS = bits(P.KICK_MEMBERS, P.BAN_MEMBERS, P.MODERATE_MEMBERS, P.MANAGE_MESSAGES, P.MANAGE_THREADS, P.VIEW_AUDIT_LOG, P.SEND_MESSAGES, P.SEND_IN_THREADS);

/**
 * Channel ki permissions. @everyone ki id = server ki id, bot = member overwrite (type 1) app id se.
 * @everyone ko likhne ki "allow" kabhi nahi (sirf deny): warna /lockdown (role se likhna band) us channel pe kaam na kare.
 */
export function overwrites(access: Access, guildId: string, botId: string, staff: string[]): Overwrite[] {
  const ow = (id: string | undefined, type: 0 | 1, allow: bigint, deny = ZERO) => (id ? [{ id, type, allow: String(allow), deny: String(deny) }] : []);
  const bot = ow(botId, 1, BOT_IN_CHANNEL);
  const staffWrite = staff.flatMap((id) => ow(id, 0, bits(P.SEND_MESSAGES, P.SEND_IN_THREADS, P.MANAGE_THREADS)));
  if (access === "public" || access === "trap") return bot;
  if (access === "search") return [...ow(guildId, 0, ZERO, NO_THREADS), ...bot];
  if (access === "readonly") return [...ow(guildId, 0, bits(P.VIEW_CHANNEL, P.READ_HISTORY), NO_CHAT), ...staffWrite, ...bot];
  // Forum: naya post (= SEND_MESSAGES) sirf bot / staff, reply sab (SEND_IN_THREADS, server ki aam permission se)
  if (access === "forum") return [...ow(guildId, 0, ZERO, bits(P.SEND_MESSAGES, P.CREATE_PUBLIC_THREADS, P.CREATE_PRIVATE_THREADS)), ...staffWrite, ...bot];
  const see = bits(P.VIEW_CHANNEL, P.SEND_MESSAGES, P.READ_HISTORY, P.EMBED_LINKS, P.ATTACH_FILES, P.SEND_IN_THREADS);
  return [...ow(guildId, 0, ZERO, bits(P.VIEW_CHANNEL)), ...staff.flatMap((id) => ow(id, 0, see)), ...bot];
}

export const listBotGuilds = (env: DiscordEnv) => discordApi<DGuild[]>(env, "GET", "/users/@me/guilds");
export const getGuild = (env: DiscordEnv, id: string) => discordApi<DGuild>(env, "GET", `/guilds/${id}?with_counts=true`);
export const getRoles = (env: DiscordEnv, id: string) => discordApi<DRole[]>(env, "GET", `/guilds/${id}/roles`);
export const getChannels = (env: DiscordEnv, id: string) => discordApi<DChannel[]>(env, "GET", `/guilds/${id}/channels`);
export const isCommunity = (g: Pick<DGuild, "features">) => Boolean(g.features?.includes("COMMUNITY"));

/* ---------------- Request forums ke tags ---------------- */

/** Kaunse tags chahiye: 4 status + 2 type + categories (Discord ki had 20) */
export function wantedTags(categories: { id: string; label: string }[]): ForumTag[] {
  const fixed = [...Object.values(statusTags), ...Object.values(kindTags)];
  return [...fixed, ...categories.slice(0, 20 - fixed.length).map((c) => categoryTag(c.id, c.label))];
}

/**
 * Forum ke tags pakke karo: jo naam se pehle hai woh rakho, baaki jodo. `plain`: hamare tags ke emoji hata do (layout 3).
 * Owner ke apne tags bhi rehte hain (jab tak 20 ki had na ho). Jawab: tag key → id.
 */
async function ensureForumTags(b: Budget, forum: DChannel, categories: { id: string; label: string }[], plain: boolean) {
  const wanted = wantedTags(categories);
  const have = forum.available_tags ?? [];
  const ours = (t: DTag) => wanted.some((w) => w.name.toLowerCase() === t.name.toLowerCase());
  const missing = wanted.filter((w) => !have.some((t) => t.name.toLowerCase() === w.name.toLowerCase()));
  const withEmoji = plain && have.some((t) => ours(t) && (t.emoji_name || t.emoji_id));
  let tags: DTag[] = have;
  if (missing.length || withEmoji) {
    const list = [
      ...have.map((t) => ({ id: t.id, name: t.name, moderated: t.moderated, ...(plain && ours(t) ? { emoji_id: null, emoji_name: null } : { emoji_id: t.emoji_id, emoji_name: t.emoji_name }) })),
      ...missing.map((w) => ({ name: w.name, moderated: w.moderated })),
    ].slice(0, 20);
    const saved = await b.call<DChannel>("PATCH", `/channels/${forum.id}`, { available_tags: list }, "L4Packs: request forum tags");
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
  priorityTags: Record<string, string>;
  created: string[];
  updated: string[];
  /** Layout 2 ke channel jo ab public server pe nahi (admin "Remove old channels" se hatate hain) */
  leftovers: string[];
  /** Jin channels ka type badla (text #suggestions → forum): purane ki id, "Remove old channels" inhe bhi hatata hai */
  orphans: string[];
  /** false = calls khatam, dobara dabao (jo bana woh `roles` / `channels` mein hai) */
  done: boolean;
};

const label = (kind: ChannelKind, name: string) => (kind === "category" ? name : kind === "voice" ? `${name} (voice)` : `#${name}`);
const kindOf = (c: Pick<DChannel, "type">): ChannelKind => (c.type === CHANNEL_CATEGORY ? "category" : c.type === CHANNEL_VOICE ? "voice" : c.type === CHANNEL_FORUM ? "forum" : "text");

/**
 * Moderator ki permissions, par sirf woh jo bot ke paas khud hain (Discord us se zyada dene nahi deta, 50013).
 * Purane invite wala bot: pehle kam milegi, bot ko nayi permissions milne ke baad "Check again" baaki de deta hai.
 */
const modPermissions = (roles: DRole[], clientId: string) => MOD_PERMISSIONS & botPermissions(roles, clientId);

/**
 * Jo nahi hai woh banao. Pehle se bana (saved id, ya same naam + same type) rakho.
 * Layout purana ho (saved.layout < LAYOUT): naam, topic, category, permissions aur slowmode ek baar naye wale, poora order theek.
 */
export async function setupServer(
  env: DiscordEnv & { DISCORD_CLIENT_ID: string },
  guildId: string,
  saved: Pick<DiscordSettings, "roles" | "channels" | "layout" | "forumTags" | "priorityTags">,
  categories: { id: string; label: string }[],
): Promise<SetupResult> {
  const b = new Budget(env);
  const [guild, roles, channels] = await Promise.all([b.call<DGuild>("GET", `/guilds/${guildId}`), b.call<DRole[]>("GET", `/guilds/${guildId}/roles`), b.call<DChannel[]>("GET", `/guilds/${guildId}/channels`)]);
  const out: SetupResult = { roles: { ...saved.roles }, channels: { ...saved.channels }, forumTags: saved.forumTags, priorityTags: saved.priorityTags, created: [], updated: [], leftovers: [], orphans: [], done: false };
  const reason = "L4Packs: server setup from the admin panel";
  const upgrade = saved.layout < LAYOUT;
  const modPerms = modPermissions(roles, env.DISCORD_CLIENT_ID);
  const botRole = roles.find((x) => x.tags?.bot_id === env.DISCORD_CLIENT_ID);
  // Discord ka kram: position, barabar ho toh chhoti id upar. Bot sirf apne se neeche wale roles badal / hila sakta hai
  const belowBot = (r: DRole) => !botRole || r.position < botRole.position || (r.position === botRole.position && BigInt(r.id) > BigInt(botRole.id));
  // Manual roles (Owner, Server Manager, Administrator) bot kabhi nahi chhoota: owner unhe bot ke upar rakhta hai
  const manual = new Set(blueprintRoles.filter((r) => r.kind === "manual").map((r) => r.key));

  try {
    /* ----- Roles ----- */
    let rolesCreated = false;
    for (const r of blueprintRoles) {
      const have = roles.find((x) => x.id === saved.roles[r.key]) ?? roles.find((x) => !x.managed && x.name.toLowerCase() === r.name.toLowerCase());
      if (have) {
        out.roles[r.key] = have.id;
        if (manual.has(r.key) || !belowBot(have)) continue;
        // Upgrade: layout 2 ka role naye naam pe (Staff → Moderator, Drops ping → New Scenepacks…), Moderator ko permissions
        // (Moderator ki permissions har baar check: bot ko baad mein nayi permissions mili hon toh yahin poori)
        if ((upgrade && have.name !== r.name) || (r.key === "moderator" && BigInt(have.permissions ?? "0") !== modPerms)) {
          await b.call("PATCH", `/guilds/${guildId}/roles/${have.id}`, { name: r.name, color: r.color, hoist: r.hoist, ...(r.key === "moderator" && { permissions: String(modPerms) }) }, reason);
          out.updated.push(`@${r.name}`);
        }
        continue;
      }
      const made = await b.call<DRole>("POST", `/guilds/${guildId}/roles`, { name: r.name, color: r.color, hoist: r.hoist, mentionable: false, permissions: String(r.key === "moderator" ? modPerms : ZERO) }, reason);
      out.roles[r.key] = made.id;
      out.created.push(`@${r.name}`);
      rolesCreated = true;
    }
    // Roles ka kram: client ki list jaisa, bot ke role ke theek neeche (bot apne se upar wale nahi hila sakta)
    // Manual roles aur bot se upar wale roles list mein nahi (unhe hilane pe Discord 50013 deta, poora setup rukta)
    if ((upgrade || rolesCreated) && botRole) {
      const movable = (key: RoleKey) => {
        const id = out.roles[key];
        if (!id || manual.has(key)) return false;
        const have = roles.find((x) => x.id === id);
        return !have || belowBot(have); // naya bana = bot ke neeche
      };
      const ours = blueprintRoles.filter((r) => movable(r.key)).map((r) => out.roles[r.key]!);
      if (ours.length)
        await b.call(
          "PATCH",
          `/guilds/${guildId}/roles`,
          ours.map((id, i) => ({ id, position: Math.max(1, botRole.position - 1 - i) })),
          reason,
        );
    }

    /* ----- Channels ----- */
    const staff = staffRoleIds({ roles: out.roles });
    const used = new Set<string>();
    const forums: Partial<Record<ChannelKey, DChannel>> = {};
    let channelsCreated = false;
    for (const c of blueprintChannels) {
      const type = typeOf[c.kind];
      const parentId = c.parent ? out.channels[c.parent] : undefined;
      const savedOne = channels.find((x) => x.id === saved.channels[c.key]);
      // Saved channel ka type badal gaya (layout 1 ka text #requests → forum): purana chhod do, naya banao
      if (savedOne && savedOne.type !== type) {
        out.leftovers.push(label(kindOf(savedOne), savedOne.name));
        out.orphans.push(savedOne.id);
      }
      const sameName = (x: DChannel) => [bareName(c.name), renamedChannels[c.key]].includes(bareName(x.name));
      const have =
        (savedOne?.type === type ? savedOne : undefined) ??
        channels.find((x) => !used.has(x.id) && x.id !== savedOne?.id && x.type === type && sameName(x) && (c.kind === "category" || !c.parent || x.parent_id === parentId));
      const perms = overwrites(c.access, guildId, env.DISCORD_CLIENT_ID, staff);
      if (have) {
        used.add(have.id);
        out.channels[c.key] = have.id;
        if (c.kind === "forum") forums[c.key] = have;
        if (upgrade) {
          // Sirf jo alag hai (pichhle adhoore run mein theek ho chuka channel dobara call nahi khata)
          const patch: Record<string, unknown> = {};
          if (!sameOverwrites(have.permission_overwrites, perms)) patch.permission_overwrites = perms;
          if (have.name !== c.name) patch.name = c.name;
          if (c.kind !== "category" && c.topic && have.topic !== c.topic) patch.topic = c.topic;
          if (c.kind !== "category" && parentId && have.parent_id !== parentId) patch.parent_id = parentId;
          if (c.kind === "text" && (have.rate_limit_per_user ?? 0) !== (c.slowmode ?? 0)) patch.rate_limit_per_user = c.slowmode ?? 0;
          if (Object.keys(patch).length) {
            await b.call("PATCH", `/channels/${have.id}`, patch, reason);
            out.updated.push(label(c.kind, c.name));
          }
        } else if (accessChanged.includes(c.key) && !sameOverwrites(have.permission_overwrites, perms)) {
          await b.call("PATCH", `/channels/${have.id}`, { permission_overwrites: perms, topic: c.topic, rate_limit_per_user: c.slowmode ?? 0 }, reason);
          out.updated.push(label(c.kind, c.name));
        }
        continue;
      }
      const made = await b.call<DChannel>(
        "POST",
        `/guilds/${guildId}/channels`,
        {
          name: c.name,
          type,
          ...(c.topic && { topic: c.topic }),
          ...(parentId && { parent_id: parentId }),
          ...(c.slowmode && { rate_limit_per_user: c.slowmode }),
          permission_overwrites: perms,
          // Forum: list view, nayi activity upar, tags ke saath
          ...(c.kind === "forum" && {
            default_forum_layout: 1,
            default_sort_order: 0,
            // Request forums ke tags; #suggestions ke koi tag nahi
            ...((c.key === "requests" || c.key === "priorityRequests") && { available_tags: wantedTags(categories).map((t) => ({ name: t.name, moderated: t.moderated })) }),
          }),
        },
        reason,
      );
      used.add(made.id);
      out.channels[c.key] = made.id;
      if (c.kind === "forum") forums[c.key] = made;
      out.created.push(label(c.kind, c.name));
      channelsCreated = true;
    }

    if (forums.requests) out.forumTags = await ensureForumTags(b, forums.requests, categories, upgrade);
    if (forums.priorityRequests) out.priorityTags = await ensureForumTags(b, forums.priorityRequests, categories, upgrade);

    // Order: blueprint jaisa (ek call). Sirf upgrade ya kuch naya bana ho tab, warna owner ka apna order rehta hai
    if (upgrade || channelsCreated) {
      const counters = new Map<string, number>();
      const positions = blueprintChannels
        .filter((c) => out.channels[c.key])
        .map((c) => {
          const group = c.parent ?? "_top";
          const n = counters.get(group) ?? 0;
          counters.set(group, n + 1);
          // parent_id yahan nahi: Discord ek call mein sirf ek channel ki category badalne deta hai (upar har channel pe ho chuki)
          return { id: out.channels[c.key]!, position: n };
        });
      await b.call("PATCH", `/guilds/${guildId}/channels`, positions, reason);
    }

    // Server ki apni settings: welcome message #welcome mein (Discord ka apna "X joined"), Community ho toh rules + updates + safety
    const g: Record<string, unknown> = {};
    if (out.channels.welcome && guild.system_channel_id !== out.channels.welcome) g.system_channel_id = out.channels.welcome;
    if (isCommunity(guild)) {
      if (out.channels.rules && guild.rules_channel_id !== out.channels.rules) g.rules_channel_id = out.channels.rules;
      if (out.channels.staffLog && guild.public_updates_channel_id !== out.channels.staffLog) g.public_updates_channel_id = out.channels.staffLog;
      if (out.channels.staffLog && guild.safety_alerts_channel_id !== out.channels.staffLog) g.safety_alerts_channel_id = out.channels.staffLog;
    }
    if (Object.keys(g).length) await b.call("PATCH", `/guilds/${guildId}`, g, reason);

    for (const key of retiredChannels) {
      const old = channels.find((x) => x.id === saved.channels[key]);
      if (old) out.leftovers.push(label(kindOf(old), old.name));
    }
    out.done = true;
  } catch (e) {
    if (!(e instanceof OutOfCalls)) throw e;
  }
  return out;
}

/* ---------------- Onboarding (Discord ka apna, Community chahiye) ---------------- */

/** Prompt / option ki nayi id (Discord apni deta hai, par request mein koi snowflake jaisa number chahiye) */
const tempId = (i: number) => String((BigInt(Date.now() - 1420070400000) << BigInt(22)) + BigInt(i));

/** Discord ko image data URL chahiye (emoji, server icon, bot avatar) */
async function imageData(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Image download failed (${res.status}): ${url}`);
  const type = res.headers.get("content-type")?.split(";")[0] || "image/png";
  const bytes = new Uint8Array(await res.arrayBuffer());
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${type};base64,${btoa(bin)}`;
}

type DEmoji = { id: string; name: string };

/**
 * Software logos server ke custom emoji (onboarding options mein dikhte hain). Jo naam se pehle hai woh rehta hai.
 * Bot ko "Create Expressions" chahiye (23 Dec ke re-invite se). Jawab: role key → emoji.
 */
export async function ensureSoftwareEmojis(env: DiscordEnv, guildId: string) {
  const have = await discordApi<DEmoji[]>(env, "GET", `/guilds/${guildId}/emojis`);
  const out: Partial<Record<RoleKey, DEmoji>> = {};
  for (const [key, name] of Object.entries(softwareEmoji) as [RoleKey, string][]) {
    let e = have.find((x) => x.name === name);
    if (!e) e = await discordApi<DEmoji>(env, "POST", `/guilds/${guildId}/emojis`, { name, image: await imageData(`${SITE}/discord/emoji/${name}.png`) }, "L4Packs: software logos for onboarding");
    out[key] = e;
  }
  return out;
}

/**
 * Do sawaal (client, 23 Dec): editing software (logo ke saath, aur "I don't edit") + pings (New Scenepacks, New Audios,
 * Announcements, Events). Koi zaroori nahi. Default channels = sab public channels (Discord: kam se kam 7, 5 likhne wale).
 */
export async function setupOnboarding(env: DiscordEnv, guildId: string, s: Pick<DiscordSettings, "roles" | "channels">) {
  const guild = await getGuild(env, guildId);
  if (!isCommunity(guild)) return { ok: false as const, reason: "community" as const };
  const role = (k: RoleKey) => s.roles[k];
  const missing = [...softwareRoleKeys, ...pingRoleKeys].filter((k) => !role(k));
  if (missing.length) return { ok: false as const, reason: "roles" as const };
  const emojis = await ensureSoftwareEmojis(env, guildId).catch((e) => {
    // Emoji na ban sake (purana invite): logo ke bina hi onboarding, admin page re-invite ka kehta hai
    console.error("[discord] onboarding emojis", e);
    return {} as Partial<Record<RoleKey, DEmoji>>;
  });
  const name = (k: RoleKey) => blueprintRoles.find((r) => r.key === k)!.name;
  let n = 0;
  const option = (k: RoleKey, description: string) => ({
    id: tempId(n++),
    title: name(k),
    description,
    role_ids: [role(k)],
    channel_ids: [],
    // PUT mein emoji object nahi chalta, Discord emoji_id / emoji_name maangta hai (warna chupchaap hata deta hai)
    ...(emojis[k] && { emoji_id: emojis[k]!.id, emoji_name: emojis[k]!.name, emoji_animated: false }),
  });
  const defaults = blueprintChannels.filter((c) => c.kind !== "category" && c.access !== "staff" && s.channels[c.key]).map((c) => s.channels[c.key]!);
  // "I don't edit": koi role nahi (client: faltu roles nahi). Discord ko option mein kuch chahiye, toh #general
  const noEdit = s.channels.general ? [{ id: tempId(n++), title: "I don't edit", description: "Just here for the community", role_ids: [], channel_ids: [s.channels.general] }] : [];
  await discordApi(
    env,
    "PUT",
    `/guilds/${guildId}/onboarding`,
    {
      enabled: true,
      mode: 0,
      default_channel_ids: defaults,
      prompts: [
        {
          id: tempId(n++),
          type: 0,
          title: "Which editing software do you use?",
          single_select: false,
          required: false,
          in_onboarding: true,
          options: [...softwareRoleKeys.map((k) => option(k, k === "otherSoftware" ? "Something else" : "")), ...noEdit],
        },
        {
          id: tempId(n++),
          type: 0,
          title: "Which pings do you want?",
          single_select: false,
          required: false,
          in_onboarding: true,
          options: [
            option("pingSources", "Every new scenepack title on L4Packs"),
            option("pingAudios", "New music on L4Packs"),
            option("pingAnnouncements", "Important website news"),
            option("pingEvents", "Competitions and giveaways"),
          ],
        },
      ],
    },
    "L4Packs: onboarding from the admin panel",
  );
  return { ok: true as const, logos: Object.keys(emojis).length };
}

export const getOnboarding = (env: DiscordEnv, guildId: string) => discordApi<{ enabled: boolean; prompts: unknown[] }>(env, "GET", `/guilds/${guildId}/onboarding`);

/* ---------------- AutoMod + spam trap ---------------- */
const AUTOMOD = {
  spam: "L4: Block spam",
  mentions: "L4: Mass mentions",
  words: "L4: Slurs and sexual content",
  invites: "L4: Other server invites",
  scams: "L4: Scam and malicious links",
  trap: "L4: Spam bot trap",
} as const;

/** Trap mein likhne wale ka timeout (ban nahi: client, "safeguards against accidentally banning genuine members") */
export const TRAP_TIMEOUT_HOURS = 12;

/** Nitro / Steam scam domains, IP grabbers (Discord ka regex = Rust, har pattern 260 tak) */
const SCAM_PATTERNS = [
  "d[il1]s?c[o0]r?d[a-z0-9-]*\\.(gift|gifts|com-[a-z]+|ru|cc|click|xyz|link)",
  "(dlscord|disc0rd|discorcl|dicsord|discrod|discordnitro|discord-nitro|discordgift)\\.",
  "(steamcommun[il1]ty|steamcomnunity|stearncommunity|steamcommunlty)\\.",
  "(grabify|iplogger|blasze|2no\\.co|yip\\.su|ps3cfw)\\.",
  "free\\s*(discord\\s*)?nitro",
];

/** Trap ke alawa har channel (aur category) AutoMod ke trap rule se chhoot: Discord ek rule pe 50 tak deta hai */
function trapExemptions(channels: DChannel[], trapId: string | undefined, trapCat: string | undefined) {
  const others = channels.filter((c) => c.id !== trapId && c.id !== trapCat);
  // Category ki chhoot uske saare channels pe lagti hai (tickets bhi, naye channels bhi). Isliye pehle categories, phir
  // sirf woh channels jo kisi chhooti category mein nahi (bina category, ya trap ki category mein trap ke alawa)
  const cats = others.filter((c) => c.type === CHANNEL_CATEGORY);
  const covered = new Set(cats.map((c) => c.id));
  const loose = others.filter((c) => c.type !== CHANNEL_CATEGORY && !(c.parent_id && covered.has(c.parent_id)));
  return [...cats, ...loose].slice(0, 50).map((c) => c.id);
}

/**
 * AutoMod rules: jo naam se pehle hai use chhodo (trap ki chhoot ki list hamesha taaza). Alert #mod-log mein.
 * Saath mein server ki suraksha: verification Medium (account 5 min purana), explicit content filter sab pe.
 */
export async function setupAutoMod(env: DiscordEnv, guildId: string, s: Pick<DiscordSettings, "roles" | "channels">) {
  const b = new Budget(env, 20);
  const [rules, channels, roles] = await Promise.all([
    b.call<DAutoModRule[]>("GET", `/guilds/${guildId}/auto-moderation/rules`),
    b.call<DChannel[]>("GET", `/guilds/${guildId}/channels`),
    b.call<DRole[]>("GET", `/guilds/${guildId}/roles`),
  ]);
  // Timeout wale rules (trap, scam links, mentions) ko bot ke paas "Timeout members" chahiye, warna Discord 50013
  if ((botPermissions(roles, env.DISCORD_CLIENT_ID) & P.MODERATE_MEMBERS) === ZERO)
    throw invalid("The bot can't time out members yet. Use \"Update the bot's permissions\" at the top of this page first, then try again.");
  const alert = s.channels.staffLog;
  const exempt = staffRoleIds(s);
  const actions = (custom: string, timeout = 0) => [
    { type: 1, metadata: { custom_message: custom } },
    ...(timeout ? [{ type: 3, metadata: { duration_seconds: timeout } }] : []),
    ...(alert ? [{ type: 2, metadata: { channel_id: alert } }] : []),
  ];
  const trapExempt = trapExemptions(channels, s.channels.trap, s.channels.antiSpamCat);
  const wanted = [
    { name: AUTOMOD.spam, trigger_type: 3, actions: actions("This looked like spam, so it wasn't sent.") },
    { name: AUTOMOD.mentions, trigger_type: 5, trigger_metadata: { mention_total_limit: 6, mention_raid_protection_enabled: true }, actions: actions("Too many mentions in one message.", 600) },
    { name: AUTOMOD.words, trigger_type: 4, trigger_metadata: { presets: [2, 3] }, actions: actions("That message breaks the server rules.") },
    {
      name: AUTOMOD.invites,
      trigger_type: 1,
      trigger_metadata: { regex_patterns: ["(discord\\.gg|discord(app)?\\.com/invite)/[a-z0-9-]+"] },
      actions: actions("Invites to other servers aren't allowed here."),
    },
    { name: AUTOMOD.scams, trigger_type: 1, trigger_metadata: { regex_patterns: SCAM_PATTERNS }, actions: actions("That link looks like a scam, so it wasn't sent.", 3600) },
    ...(s.channels.trap
      ? [
          {
            name: AUTOMOD.trap,
            trigger_type: 1,
            trigger_metadata: { regex_patterns: [".+"] },
            exempt_channels: trapExempt,
            actions: actions(`You posted in the spam-bot trap, so you are timed out for ${TRAP_TIMEOUT_HOURS} hours. Real member? A moderator can remove it.`, TRAP_TIMEOUT_HOURS * 3600),
          },
        ]
      : []),
  ];
  const created: string[] = [];
  const found: string[] = [];
  for (const w of wanted) {
    const have = rules.find((r) => r.name === w.name);
    if (have) {
      found.push(w.name);
      // Trap: naye channels bhi chhoot mein (owner ne baad mein channel banaya ho)
      if (w.name === AUTOMOD.trap) await b.call("PATCH", `/guilds/${guildId}/auto-moderation/rules/${have.id}`, { exempt_channels: trapExempt, exempt_roles: exempt }, "L4Packs: spam trap channels");
      continue;
    }
    await b.call("POST", `/guilds/${guildId}/auto-moderation/rules`, { ...w, event_type: 1, enabled: true, exempt_roles: exempt }, "L4Packs: AutoMod setup");
    created.push(w.name);
  }
  // Verification Medium (2) + explicit content filter sabke liye (2)
  await b.call("PATCH", `/guilds/${guildId}`, { verification_level: 2, explicit_content_filter: 2 }, "L4Packs: protection setup");
  return { created, found };
}

/**
 * Trap rule ki chhoot ki list taaza (ghante mein ek baar cron + har naye ticket pe): naya channel trap ki tarah na pakda jaaye.
 * 2-3 calls. Rule ya trap nahi = kuch nahi.
 */
export async function refreshTrapExemptions(env: DiscordEnv, guildId: string, s: Pick<DiscordSettings, "channels">) {
  if (!s.channels.trap) return false;
  const [rules, channels] = await Promise.all([
    discordApi<(DAutoModRule & { exempt_channels?: string[] })[]>(env, "GET", `/guilds/${guildId}/auto-moderation/rules`),
    discordApi<DChannel[]>(env, "GET", `/guilds/${guildId}/channels`),
  ]);
  const rule = rules.find((r) => r.name === AUTOMOD.trap);
  if (!rule) return false;
  const next = trapExemptions(channels, s.channels.trap, s.channels.antiSpamCat);
  const now = rule.exempt_channels ?? [];
  if (next.length === now.length && next.every((id) => now.includes(id))) return false;
  await discordApi(env, "PATCH", `/guilds/${guildId}/auto-moderation/rules/${rule.id}`, { exempt_channels: next }, "L4Packs: spam trap channels");
  return true;
}

/* ---------------- Purani cheezein hatana ---------------- */

/**
 * Layout 2 ke channel (kit-search, creators, upload-guide, staff-chat) aur "Anime creator"… roles public server se hatao.
 * Sirf hamare banaye (saved ids). Team server pe ye naye banenge.
 */
export async function removeOldItems(env: DiscordEnv, guildId: string, s: Pick<DiscordSettings, "channels" | "categoryRoles" | "orphanChannels">) {
  const b = new Budget(env, 40);
  const [channels, roles] = await Promise.all([b.call<DChannel[]>("GET", `/guilds/${guildId}/channels`), b.call<DRole[]>("GET", `/guilds/${guildId}/roles`)]);
  const removed: string[] = [];
  const reason = "L4Packs: old layout cleanup";
  try {
    // Pehle channels, phir unki category (khaali ho chuki ho)
    const order = [...retiredChannels].sort((a, b2) => Number(a.endsWith("Cat")) - Number(b2.endsWith("Cat")));
    const ids = [...s.orphanChannels, ...order.map((k) => s.channels[k])];
    for (const id of ids) {
      const ch = channels.find((x) => x.id === id);
      if (!ch) continue;
      await b.call("DELETE", `/channels/${ch.id}`, undefined, reason);
      removed.push(label(kindOf(ch), ch.name));
    }
    for (const id of Object.values(s.categoryRoles)) {
      const r = roles.find((x) => x.id === id);
      if (!r) continue;
      await b.call("DELETE", `/guilds/${guildId}/roles/${r.id}`, undefined, reason);
      removed.push(`@${r.name}`);
    }
  } catch (e) {
    if (!(e instanceof OutOfCalls)) throw e;
  }
  return removed;
}

/** Bot ki photo = L4 logo (client 23 Dec: naya logo, lime) */
export async function setBotAvatar(env: DiscordEnv) {
  await discordApi(env, "PATCH", "/users/@me", { avatar: await imageData(`${SITE}/discord/l4-logo.png`) });
}

/** Public server ki photo = L4 logo (client 23 Dec). Bot ko Manage Server chahiye (pehle se hai) */
export async function setServerIcon(env: DiscordEnv, guildId: string) {
  await discordApi(env, "PATCH", `/guilds/${guildId}`, { icon: await imageData(`${SITE}/discord/l4-logo.png`) }, "L4Packs: server icon from the admin panel");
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
/** Saare global commands ek saath (PUT = jo list mein nahi woh hat jaata hai: purane public commands yahin hatte hain) */
export const registerCommands = (env: DiscordEnv & { DISCORD_CLIENT_ID: string }) =>
  discordApi<{ name: string }[]>(env, "PUT", `/applications/${env.DISCORD_CLIENT_ID}/commands`, commandList);

/** Admin page ke liye: blueprint ki har cheez server mein hai ya nahi + onboarding / AutoMod ki halat */
export async function serverStatus(env: DiscordEnv, guildId: string, saved: DiscordSettings) {
  const [guild, roles, channels, automod] = await Promise.all([
    getGuild(env, guildId),
    getRoles(env, guildId),
    getChannels(env, guildId),
    discordApi<DAutoModRule[]>(env, "GET", `/guilds/${guildId}/auto-moderation/rules`).catch(() => [] as DAutoModRule[]),
  ]);
  const community = isCommunity(guild);
  const onboarding = community ? await getOnboarding(env, guildId).catch(() => null) : null;
  const botRole = roles.find((r) => r.tags?.bot_id === (env as { DISCORD_CLIENT_ID?: string }).DISCORD_CLIENT_ID);
  // Discord ka kram: position, barabar ho toh purana (chhoti id) upar. Bot sirf apne se neeche wale roles de sakta hai
  const belowBot = (r: DRole) => !botRole || r.position < botRole.position || (r.position === botRole.position && BigInt(r.id) > BigInt(botRole.id));
  // Layout 3 ke staff commands ko naye permissions chahiye (kick, ban, timeout): purane invite wale bot ke paas nahi
  const botPerms = BigInt(botRole?.permissions ?? "0");
  const missingPermissions = botRole && (botPerms & P.ADMINISTRATOR) === ZERO && (botPerms & BOT_PERMISSIONS) !== BOT_PERMISSIONS;
  return {
    guild,
    community,
    missingPermissions: Boolean(missingPermissions),
    onboarding: Boolean(onboarding?.enabled && onboarding.prompts.length),
    automod: Object.values(AUTOMOD).map((name) => ({ name, exists: automod.some((r) => r.name === name) })),
    roles: blueprintRoles.map((r) => {
      const have = roles.find((x) => x.id === saved.roles[r.key]);
      return { key: r.key, kind: r.kind, name: have?.name ?? r.name, text: r.text, exists: Boolean(have), belowBot: have ? belowBot(have) : true };
    }),
    channels: blueprintChannels.map((c) => {
      const have = channels.find((x) => x.id === saved.channels[c.key] && x.type === typeOf[c.kind]);
      return { key: c.key as ChannelKey, name: have?.name ?? c.name, kind: c.kind, parent: c.parent, text: c.text, exists: Boolean(have) };
    }),
    oldItems: [
      ...[...saved.orphanChannels, ...retiredChannels.map((k) => saved.channels[k])].map((id) => channels.find((x) => x.id === id)).filter((x): x is DChannel => Boolean(x)).map((x) => label(kindOf(x), x.name)),
      ...Object.values(saved.categoryRoles).map((id) => roles.find((x) => x.id === id)).filter((x): x is DRole => Boolean(x)).map((x) => `@${x.name}`),
    ],
  };
}
