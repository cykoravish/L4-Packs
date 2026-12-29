import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { ActionError, type Actor } from "@/lib/guard";
import { isOwner } from "@/lib/permissions";
import { botInviteUrl, botReady, discordApi, DiscordError, type DiscordEnv } from "@/lib/discord/api";
import { defaultDiscordSettings, GATEWAY_KEY, parseDiscordSettings, RULES_MAX, type DiscordSettings, type GatewayStatus, type MessageRef } from "@/lib/discord/settings";
import { LAYOUT } from "@/lib/discord/blueprint";
import { dmStats } from "@/lib/discord/notify";
import { forumStats } from "@/lib/discord/forum";
import { panelChannel, panelMessage, priorityGuide, requestGuide, retiredPanels, suggestGuide, type ChannelPanel, type ForumGuide } from "@/lib/discord/panels";
import { getGuild, listBotGuilds, postPanel, registerCommands, removeOldItems, serverStatus, setBotAvatar, setServerIcon, setupAutoMod, setupOnboarding, setupServer } from "@/lib/discord/setup";
import { announceNewPacks, processSyncQueue, runDiscordJobs, skipListedAudios, skipListedPacks } from "@/lib/discord/sync";
import { moveCursor, readTeam } from "@/lib/discord/team";
import { getDb } from "../d1";
import { auditAfterChange, lastAuditId, listAuditAfter } from "./audit";

// Admin → Discord (D1, owner only). Discord ka kaam lib/discord/*, yahan: settings (D1 `settings` key 'discord'),
// owner check, audit, aur Discord ke errors ko seedhi bhasha mein badalna.

type Env = CloudflareEnv & DiscordEnv;
const getEnv = async () => (await getCloudflareContext({ async: true })).env as Env;

export async function getDiscordSettings(): Promise<DiscordSettings> {
  const db = await getDb();
  const row = await db.prepare("SELECT value FROM settings WHERE key = 'discord'").first<{ value: string }>();
  try {
    return parseDiscordSettings(row ? JSON.parse(row.value) : null);
  } catch {
    return defaultDiscordSettings;
  }
}

/**
 * Settings likhna. `lockdown` hamesha DB wala rehta hai: /lockdown bot json_set se likhta hai, admin ka purana snapshot
 * (beech mein chalti lambi action, jaise "Continue setup") use mita ya wapas na laaye.
 */
const SAVE_SQL =
  "INSERT INTO settings (key, value) VALUES ('discord', ?1) ON CONFLICT (key) DO UPDATE SET value = json_set(excluded.value, '$.lockdown', json_extract(settings.value, '$.lockdown')), updated_at = CURRENT_TIMESTAMP";

/** Settings + audit ek batch mein. `note`: audit ki chhoti line */
async function save(actor: Actor, next: DiscordSettings, action: string, details: Record<string, unknown>) {
  const db = await getDb();
  await db.batch([
    db.prepare(SAVE_SQL).bind(JSON.stringify(next)),
    auditAfterChange(db, actor, { action, targetType: "discord", targetId: next.guildId ?? "none", targetLabel: next.guildName ?? "Discord", details }),
  ]);
}

const ownerOnly = (actor: Actor) => {
  if (!isOwner(actor)) throw new ActionError("forbidden", "Only the owner can change the Discord setup.");
};

/** Discord ke error → owner ke liye seedhi line (asli wajah log mein) */
export function discordFriendly(e: unknown): never {
  if (e instanceof ActionError) throw e;
  if (e instanceof DiscordError) {
    console.error("[discord]", e.status, e.code, e.message);
    if (e.code === 50013 || e.code === 50001)
      throw new ActionError("invalid", "The bot is missing a permission on this server. Make sure its role (L4Packs) is near the top of the role list, then try again.");
    if (e.status === 0) throw new ActionError("invalid", "The bot isn't connected (the DISCORD_BOT_TOKEN secret is missing).");
    if (e.status === 404) throw new ActionError("invalid", "Discord couldn't find that server, channel or message. The bot may have been removed.");
    throw new ActionError("invalid", `Discord said no: ${e.message}`);
  }
  throw e;
}

const friendly = discordFriendly;

async function setupEnv() {
  const env = await getEnv();
  if (!botReady(env)) throw new ActionError("invalid", "The bot isn't connected (the DISCORD_BOT_TOKEN secret is missing).");
  return env as Env & { DISCORD_CLIENT_ID: string };
}

async function needServer() {
  const s = await getDiscordSettings();
  if (!s.guildId) throw new ActionError("invalid", "Choose the server first.");
  return s;
}

// ---------- Page ----------
export type DiscordOverview = Awaited<ReturnType<typeof getDiscordOverview>>;

/**
 * Bot kin servers mein hai: Discord ka yeh route jaldi rate-limit karta hai, isliye 60 sec memory cache
 * (har Worker isolate mein apna). unstable_cache live pe refresh nahi hota tha: naya server dikhta hi nahi tha.
 */
const GUILD_TTL = 60_000;
let guildCache: { at: number; list: { id: string; name: string }[] } | null = null;
export async function guildList() {
  if (guildCache && Date.now() - guildCache.at < GUILD_TTL) return guildCache.list;
  const list = (await listBotGuilds(await getEnv())).map((g) => ({ id: g.id, name: g.name }));
  guildCache = { at: Date.now(), list };
  return list;
}

/** Spam guard ka live connection abhi kis haal mein (gateway.ts har 10 min `at` taaza karta hai) */
async function gatewayHealth(on: boolean): Promise<{ ok: boolean; text: string } | null> {
  if (!on) return null;
  const row = await (await getDb()).prepare("SELECT value FROM settings WHERE key = ?1").bind(GATEWAY_KEY).first<{ value: string }>();
  const g = row ? (JSON.parse(row.value) as GatewayStatus) : null;
  if (g?.state === "error") return { ok: false, text: g.error ?? "Discord closed the connection. The bot tries again every 10 minutes." };
  if (g?.state !== "on") return { ok: false, text: "Connecting to Discord. Refresh in a minute." };
  if (Date.now() - Date.parse(g.at) > 25 * 60_000) return { ok: false, text: "The live connection hasn't reported for a while. It reconnects by itself, check again in 10 minutes." };
  return { ok: true, text: "Live connection to Discord is working." };
}

export async function getDiscordOverview() {
  const env = await getEnv();
  const settings = await getDiscordSettings();
  const ready = botReady(env);
  const base = {
    ready,
    interactions: Boolean(env.DISCORD_PUBLIC_KEY),
    gateway: await gatewayHealth(settings.spamGuard || settings.voiceRooms || settings.textSearch),
    settings,
    invite: env.DISCORD_CLIENT_ID ? botInviteUrl(env.DISCORD_CLIENT_ID) : null,
    // Wahi server, naye permissions ke saath (Discord bot ka role update kar deta hai)
    reinvite: env.DISCORD_CLIENT_ID && settings.guildId ? botInviteUrl(env.DISCORD_CLIENT_ID, settings.guildId) : null,
  };
  if (!ready) return { ...base, guilds: [] as { id: string; name: string }[], status: null, error: null as string | null };
  // Dono alag: list na mile tab bhi chuna hua server dikhe
  const [guilds, status] = await Promise.all([
    guildList().catch((e) => (console.error("[discord] guilds", e), null)),
    settings.guildId ? serverStatus(env, settings.guildId, settings).catch((e) => e as Error) : null,
  ]);
  const gone = status instanceof DiscordError && (status.status === 403 || status.status === 404);
  if (status instanceof Error && !gone) console.error("[discord] status", status);
  const error = gone ? "The bot is no longer on the chosen server." : status instanceof Error || !guilds ? "Couldn't reach Discord. Refresh in a minute." : null;
  const team = (await readTeam(await getDb())).guildId;
  const list = guilds?.filter((g) => g.id !== team) ?? (settings.guildId ? [{ id: settings.guildId, name: settings.guildName ?? "Current server" }] : []);
  return { ...base, guilds: list, status: status instanceof Error ? null : status, error };
}

// ---------- Actions (owner) ----------
export async function chooseServer(actor: Actor, guildId: string) {
  ownerOnly(actor);
  const env = await setupEnv();
  if (!/^\d{15,22}$/.test(guildId)) throw new ActionError("invalid", "Choose a server.");
  if ((await readTeam(await getDb())).guildId === guildId) throw new ActionError("invalid", "That is the private team server. The public server has to be a different one.");
  // Ek server ki details (poori list wala route Discord jaldi rate-limit karta hai). Bot wahan nahi = 403 / 404
  const g = await getGuild(env, guildId).catch((e) => {
    if (e instanceof DiscordError && (e.status === 403 || e.status === 404)) throw new ActionError("invalid", "The bot isn't on that server. Add it first.");
    return friendly(e);
  });
  const now = await getDiscordSettings();
  // Naya server = purani ids us server ki nahi
  const next: DiscordSettings = now.guildId === g.id ? { ...now, guildName: g.name } : { ...defaultDiscordSettings, guildId: g.id, guildName: g.name, logCursor: await lastAuditId() };
  await save(actor, next, "discord.server", { note: g.name });
}

const listCategories = async () =>
  (await (await getDb()).prepare("SELECT id, label FROM categories ORDER BY sort_order, id").all<{ id: string; label: string }>()).results;

export async function runServerSetup(actor: Actor) {
  ownerOnly(actor);
  const env = await setupEnv();
  const s = await needServer();
  const r = await setupServer(env, s.guildId!, s, await listCategories()).catch(friendly);
  const note = [r.created.length && `Created ${r.created.join(", ")}`, r.updated.length && `Updated ${r.updated.join(", ")}`, !r.done && "More to do"].filter(Boolean).join(". ") || "Nothing new, all there";
  // Adhoora (calls khatam) = layout wahi, agla "Continue setup" baaki karega. Jo bana uski ids abhi save
  const orphanChannels = [...new Set([...s.orphanChannels, ...r.orphans])].filter((id) => !Object.values(r.channels).includes(id));
  await save(actor, { ...s, roles: r.roles, channels: r.channels, forumTags: r.forumTags, priorityTags: r.priorityTags, orphanChannels, layout: r.done ? LAYOUT : s.layout }, "discord.setup", { note: note.slice(0, 900) });
  return r;
}

export async function runAutoModSetup(actor: Actor) {
  ownerOnly(actor);
  const env = await setupEnv();
  const s = await needServer();
  if (s.layout < LAYOUT) throw new ActionError("invalid", "Finish setting up the server first, so the spam trap channel exists.");
  const r = await setupAutoMod(env, s.guildId!, s).catch(friendly);
  // Settings nahi badli, toh audit seedha (auditAfterChange changes() pe chalta hai)
  const db = await getDb();
  await db
    .prepare("INSERT INTO audit_log (actor_id, actor_name, action, target_type, target_id, target_label, details) VALUES (?1, ?2, 'discord.automod', 'discord', ?3, ?4, ?5)")
    .bind(actor.id, actor.name, s.guildId, s.guildName ?? "Discord", JSON.stringify({ note: r.created.length ? `Added: ${r.created.join(", ")}` : "All rules were already there" }))
    .run();
  return r;
}

/**
 * Guide post khula rehna chahiye: locked post ke buttons Discord aam members ke liye band kar deta hai (client, 24 Dec:
 * Suggest / Request sirf staff daba paa rahe the). Guide baaton se na bhare isliye 6 ghante ka slowmode.
 */
const GUIDE_OPEN = { archived: false, locked: false, auto_archive_duration: 10080, rate_limit_per_user: 21600 };

/** Forum ka pinned guide post: naya banao (+ pin) ya wahi edit */
async function postForumGuide(env: Env, forumId: string, existing: MessageRef | undefined, g: ForumGuide) {
  const body = { content: g.content, embeds: g.embeds, components: g.components, allowed_mentions: g.allowed_mentions };
  if (existing?.channelId) {
    try {
      // Band (archived) post edit nahi hota: pehle kholo
      await discordApi(env, "PATCH", `/channels/${existing.channelId}`, { ...GUIDE_OPEN, name: g.name });
      await discordApi(env, "PATCH", `/channels/${existing.channelId}/messages/${existing.messageId}`, body);
      return { ref: existing, updated: true };
    } catch (e) {
      if (!(e instanceof DiscordError && e.status === 404)) throw e;
    }
  }
  const thread = await discordApi<{ id: string }>(env, "POST", `/channels/${forumId}/threads`, { name: g.name, message: body });
  // flags 2 = forum mein sabse upar pinned
  await discordApi(env, "PATCH", `/channels/${thread.id}`, { ...GUIDE_OPEN, flags: 2 }).catch((e) => console.error("[discord] pin guide", e));
  return { ref: { channelId: thread.id, messageId: thread.id }, updated: false };
}

/**
 * Saare panels (welcome + ping picker, rules, pack / kit search, support, apply, upload guide, forum ka guide) ek saath.
 * Har panel 1 call (pehli baar guide 2). Jo channel nahi bana woh chhod do.
 */
export async function runPostPanels(actor: Actor) {
  ownerOnly(actor);
  const env = await setupEnv();
  const s = await needServer();
  if (s.layout < LAYOUT) throw new ActionError("invalid", "Finish setting up the server first, so the new channels exist.");
  const panels = { ...s.panels };
  const posted: string[] = [];
  const updated: string[] = [];
  // #our-ad ka permanent invite (#about pe; unique false = wahi purana code wapas milta hai, naya nahi banta)
  const inviteChannel = s.channels.about ?? s.channels.welcome;
  const invite =
    s.channels.ourAd && inviteChannel
      ? await discordApi<{ code: string }>(env, "POST", `/channels/${inviteChannel}/invites`, { max_age: 0, max_uses: 0, unique: false }, "L4Packs: invite for #our-ad")
          .then((x) => x.code)
          .catch((e) => (console.error("[discord] invite", e), null))
      : null;
  for (const key of Object.keys(panelChannel) as ChannelPanel[]) {
    const channel = s.channels[panelChannel[key]];
    if (!channel) continue;
    const r = await postPanel(env, channel, panels[key], panelMessage(key, s, invite)).catch(friendly);
    panels[key] = { channelId: r.channelId, messageId: r.messageId };
    (r.updated ? updated : posted).push(key);
  }
  if (s.channels.requests) {
    const r = await postForumGuide(env, s.channels.requests, panels.requestGuide, requestGuide(s)).catch(friendly);
    panels.requestGuide = r.ref;
    (r.updated ? updated : posted).push("requestGuide");
  }
  if (s.channels.priorityRequests) {
    const r = await postForumGuide(env, s.channels.priorityRequests, panels.priorityGuide, priorityGuide()).catch(friendly);
    panels.priorityGuide = r.ref;
    (r.updated ? updated : posted).push("priorityGuide");
  }
  if (s.channels.suggestions) {
    const r = await postForumGuide(env, s.channels.suggestions, panels.suggestGuide, suggestGuide()).catch(friendly);
    panels.suggestGuide = r.ref;
    (r.updated ? updated : posted).push("suggestGuide");
  }
  // Layout 2 ke panel (welcome + "Get my roles", kit search, upload guide): message delete, settings se bhi
  for (const key of retiredPanels) {
    const ref = panels[key];
    if (!ref) continue;
    await discordApi(env, "DELETE", `/channels/${ref.channelId}/messages/${ref.messageId}`).catch(() => undefined);
    delete panels[key];
  }
  await save(actor, { ...s, panels }, "discord.panels", { note: [posted.length && `Posted ${posted.length}`, updated.length && `Updated ${updated.length}`].filter(Boolean).join(", ") });
  return { posted: posted.length, updated: updated.length };
}

/** #rules ka text (owner). Panel pehle se hai toh wahi message turant badlo */
export async function saveRules(actor: Actor, text: string) {
  ownerOnly(actor);
  const s = await needServer();
  const rules = String(text ?? "").replace(/\r\n/g, "\n").trim().slice(0, RULES_MAX);
  const next = { ...s, rules };
  await save(actor, next, "discord.rules", { note: rules ? `${rules.split("\n").filter(Boolean).length} rules` : "Back to the default rules" });
  const ref = s.panels.rules;
  if (ref && botReady(await getEnv())) await postPanel(await getEnv(), ref.channelId, ref, panelMessage("rules", next)).catch(friendly);
}

export async function runRegisterCommands(actor: Actor) {
  ownerOnly(actor);
  const env = await setupEnv();
  const s = await getDiscordSettings();
  const list = await registerCommands(env).catch(friendly);
  const db = await getDb();
  await db
    .prepare("INSERT INTO audit_log (actor_id, actor_name, action, target_type, target_id, target_label, details) VALUES (?1, ?2, 'discord.commands', 'discord', ?3, ?4, ?5)")
    .bind(actor.id, actor.name, s.guildId ?? "none", s.guildName ?? "Discord", JSON.stringify({ note: list.map((c) => `/${c.name}`).join(", ") }))
    .run();
  return list;
}

export async function setStaffLog(actor: Actor, on: boolean) {
  ownerOnly(actor);
  const s = await needServer();
  if (on && !s.channels.staffLog) throw new ActionError("invalid", "Set up the channels first (#mod-log).");
  // Chalu karte waqt purana log nahi bhejte: sirf ab se aage ka
  const next = { ...s, staffLog: on, logCursor: on && !s.staffLog ? await lastAuditId() : s.logCursor };
  await save(actor, next, "discord.log", { on });
  if (on) await forwardStaffLog();
}

// ---------- #mod-log ----------
const SITE = "https://l4packs.com";
const PER_RUN = 10;

/**
 * Naye audit records #mod-log mein (runAction har admin action ke baad isse waitUntil mein chalata hai).
 * Cursor sirf aage badhta hai (json_set + "<"), do saath chalein toh bhi ek record do baar nahi jaata.
 */
export async function forwardStaffLog() {
  await publicLog();
  await teamActivityLog();
}

type LogItem = Awaited<ReturnType<typeof listAuditAfter>>[number];
const logMessage = (items: LogItem[]) => ({
  embeds: [
    {
      color: 0x2b2d31,
      description: items
        .map((i) => {
          const target = i.target ? (i.targetHref ? ` [${i.target}](${SITE}${i.targetHref})` : ` ${i.target}`) : "";
          return `**${i.actor}** ${i.text}${target}${i.note ? `\n-# ${i.note.slice(0, 200)}` : ""}`;
        })
        .join("\n")
        .slice(0, 4000),
      footer: { text: "L4Packs admin panel" },
      timestamp: items[items.length - 1].at,
    },
  ],
  allowed_mentions: { parse: [] },
});

/** Team server ka #activity-logs (sirf management dekhti hai): wahi audit log, apna cursor */
async function teamActivityLog() {
  const env = await getEnv();
  const db = await getDb();
  const t = await readTeam(db);
  const channel = t.channels["activity-logs"];
  if (!t.posts || !channel || !botReady(env)) return;
  const items = await listAuditAfter(t.auditCursor, PER_RUN);
  if (!items.length || !(await moveCursor(db, "auditCursor", t.auditCursor, items[items.length - 1].id))) return;
  await discordApi(env, "POST", `/channels/${channel}/messages`, logMessage(items)).catch((e) => console.error("[discord] activity log", e instanceof DiscordError ? `${e.status} ${e.message}` : e));
}

async function publicLog() {
  const env = await getEnv();
  const s = await getDiscordSettings();
  if (!s.staffLog || !s.channels.staffLog || !botReady(env)) return;
  const items = await listAuditAfter(s.logCursor, PER_RUN);
  if (!items.length) return;
  const last = items[items.length - 1].id;
  const db = await getDb();
  const moved = await db
    .prepare("UPDATE settings SET value = json_set(value, '$.logCursor', ?1) WHERE key = 'discord' AND COALESCE(json_extract(value, '$.logCursor'), 0) < ?1 AND COALESCE(json_extract(value, '$.logCursor'), 0) = ?2")
    .bind(last, s.logCursor)
    .run();
  if (!moved.meta.changes) return; // koi aur bhej raha hai
  await discordApi(env, "POST", `/channels/${s.channels.staffLog}/messages`, logMessage(items)).catch((e) => console.error("[discord] staff log", e instanceof DiscordError ? `${e.status} ${e.message}` : e));
}


// ---------- D2: members, roles, announcements ----------

/** runAction ke baad (waitUntil): #mod-log + roles ki queue + DMs + naye titles + forum. Action ki apni calls ke saath 50 ki had mein (~30) */
export async function discordAfterAction() {
  await forwardStaffLog();
  await runDiscordJobs(await getEnv(), { members: 4, dms: 4, forum: 2 });
}

/** Login kiye hue sab (Discord account wale) queue mein: role sync chalu karte waqt + "Sync everyone" */
const queueEveryone = (db: D1Database) =>
  db.prepare(
    `INSERT INTO discord_members (user_id) SELECT DISTINCT user_id FROM accounts WHERE provider_id = 'discord'
     ON CONFLICT (user_id) DO UPDATE SET sync = 'pending', attempts = 0, error = NULL, next_try = CURRENT_TIMESTAMP, claim = NULL, updated_at = CURRENT_TIMESTAMP`,
  );

export type DiscordSwitch = "autoJoin" | "roleSync" | "announce" | "announceAudio" | "dms" | "forum" | "tickets" | "spamGuard" | "voiceRooms" | "textSearch";
const switchNames: Record<DiscordSwitch, string> = {
  autoJoin: "joining on login",
  roleSync: "roles from the website",
  announce: "new pack posts",
  announceAudio: "new music posts",
  dms: "DMs about requests and applications",
  forum: "request forum posts",
  tickets: "support tickets",
  spamGuard: "the repeated message spam guard",
  voiceRooms: "Join to Create voice rooms",
  textSearch: "typing l4 to search",
};

export async function setDiscordSwitch(actor: Actor, key: DiscordSwitch, on: boolean) {
  ownerOnly(actor);
  if (!(key in switchNames)) throw new ActionError("invalid", "Unknown setting.");
  const s = await needServer();
  if (on && key === "announce" && !s.channels.newSources) throw new ActionError("invalid", "Set up the channels first (#new-scenepacks).");
  if (on && key === "announceAudio" && !s.channels.newAudios) throw new ActionError("invalid", "Set up the channels first (#new-audios).");
  if (on && (key === "roleSync" || key === "autoJoin") && !s.roles.member) throw new ActionError("invalid", "Set up the roles first.");
  if (on && key === "forum" && (!s.channels.requests || s.layout < LAYOUT)) throw new ActionError("invalid", "Set up the server first (the requests forum).");
  if (on && key === "voiceRooms" && !s.channels.voiceCreate) throw new ActionError("invalid", "Press the setup button in Channels and roles first (it adds the Join to Create channel).");
  if (on && key === "textSearch" && !s.channels.packSearch) throw new ActionError("invalid", "Set up the channels first (#pack-search).");
  if (on && key === "tickets" && (!s.channels.tickets || !s.channels.support)) throw new ActionError("invalid", "Set up the server first (#support and Tickets).");
  if (s[key] === on) return;
  const env = await getEnv();
  const db = await getDb();
  const next = { ...s, [key]: on };
  await db.batch([
    db.prepare(SAVE_SQL).bind(JSON.stringify(next)),
    auditAfterChange(db, actor, { action: "discord.switch", targetType: "discord", targetId: s.guildId!, targetLabel: s.guildName ?? "Discord", details: { what: switchNames[key], on } }),
    // Chalu karte waqt: jo packs pehle se site pe hain woh post nahi honge (warna saare purane ek saath)
    ...(on && key === "announce" ? [skipListedPacks(db)] : []),
    ...(on && key === "announceAudio" ? [skipListedAudios(db)] : []),
    // Chalu karte waqt: sabke roles ek baar (har 10 min ~15 member, ya "Sync everyone")
    ...(on && key === "roleSync" ? [queueEveryone(db)] : []),
  ]);
  // Live connection abhi jodo / band karo (warna agla cron, 10 min tak). next dev mein Durable Object nahi chalta
  if (key === "spamGuard" || key === "voiceRooms" || key === "textSearch") await env.DISCORD_GATEWAY?.getByName("main").ensure().catch((e: unknown) => console.error("[discord] gateway", e));
  // Ticket panel ka dropdown sirf tickets chalu hone pe: panel pehle se ho toh turant badlo
  if (key === "tickets" && s.panels.support && botReady(env)) await postPanel(env, s.panels.support.channelId, s.panels.support, panelMessage("support", next)).catch((e) => console.error("[discord] support panel", e));
  // #pack-search ka panel batata hai "l4 likho": switch ke saath uska text bhi badlo
  if (key === "textSearch" && s.panels.packSearch && botReady(env)) await postPanel(env, s.panels.packSearch.channelId, s.panels.packSearch, panelMessage("packSearch", next)).catch((e) => console.error("[discord] search panel", e));
}

/** Sab members dobara queue mein + pehle 10 abhi. Baaki har 10 min cron */
export async function syncEveryone(actor: Actor) {
  ownerOnly(actor);
  const s = await needServer();
  if (!s.roleSync) throw new ActionError("invalid", "Turn on roles from the website first.");
  const db = await getDb();
  const [queued] = await db.batch([
    queueEveryone(db),
    db
      .prepare("INSERT INTO audit_log (actor_id, actor_name, action, target_type, target_id, target_label, details) VALUES (?1, ?2, 'discord.sync', 'discord', ?3, ?4, ?5)")
      .bind(actor.id, actor.name, s.guildId, s.guildName ?? "Discord", JSON.stringify({ note: "Everyone" })),
  ]);
  const env = await getEnv();
  const r = await processSyncQueue(env, s, { limit: 10 });
  return { queued: queued.meta.changes, ...r };
}

/** 'failed' wale (5 baar fail) dobara */
export async function retryFailedMembers(actor: Actor) {
  ownerOnly(actor);
  const s = await needServer();
  if (!s.roleSync) throw new ActionError("invalid", "Turn on roles from the website first.");
  const db = await getDb();
  const [moved] = await db.batch([
    db.prepare("UPDATE discord_members SET sync = 'pending', attempts = 0, error = NULL, next_try = CURRENT_TIMESTAMP, claim = NULL, updated_at = CURRENT_TIMESTAMP WHERE sync = 'failed'"),
    db
      .prepare("INSERT INTO audit_log (actor_id, actor_name, action, target_type, target_id, target_label, details) VALUES (?1, ?2, 'discord.sync', 'discord', ?3, ?4, ?5)")
      .bind(actor.id, actor.name, s.guildId, s.guildName ?? "Discord", JSON.stringify({ note: "Retried failed" })),
  ]);
  const r = await processSyncQueue(await getEnv(), s, { limit: 10 });
  return { retried: moved.meta.changes, ...r };
}

/** Layout 2 ke channel (kit-search, creators, upload-guide, staff-chat) + "Anime creator"… roles public server se hatao */
export async function runRemoveOld(actor: Actor) {
  ownerOnly(actor);
  const env = await setupEnv();
  const s = await needServer();
  if (s.layout < LAYOUT) throw new ActionError("invalid", "Finish setting up the server first.");
  const removed = await removeOldItems(env, s.guildId!, s).catch(friendly);
  await audit(actor, s, "discord.cleanup", removed.length ? `Removed ${removed.join(", ")}` : "Nothing left to remove");
  return removed;
}

/** Discord ka onboarding: software + pings ke sawaal, default channels (Community chahiye) */
export async function runOnboarding(actor: Actor) {
  ownerOnly(actor);
  const env = await setupEnv();
  const s = await needServer();
  if (s.layout < LAYOUT) throw new ActionError("invalid", "Finish setting up the server first.");
  const r = await setupOnboarding(env, s.guildId!, s).catch(friendly);
  if (!r.ok && r.reason === "community")
    throw new ActionError("invalid", "Turn on Community first: in Discord open Server Settings → Enable Community, pick #rules for rules and #mod-log for updates. Then press this again.");
  if (!r.ok) throw new ActionError("invalid", "Some onboarding roles are missing. Press Set up the server again.");
  await audit(actor, s, "discord.onboarding", "Software and ping questions set");
}

/** Bot ki photo + server ki photo = naya L4 logo (client, 23 Dec) */
export async function runBotAvatar(actor: Actor) {
  ownerOnly(actor);
  const env = await setupEnv();
  const s = await getDiscordSettings();
  await setBotAvatar(env).catch((e) => {
    if (e instanceof DiscordError && e.code === 50035) throw new ActionError("invalid", "Discord only lets a bot change its picture a few times an hour. Try again later.");
    return friendly(e);
  });
  if (s.guildId) await setServerIcon(env, s.guildId).catch(friendly);
  await audit(actor, s, "discord.avatar", s.guildId ? "L4 logo (bot + server icon)" : "L4 logo (bot)");
}

/** Settings badle bina audit (seedha insert: auditAfterChange changes() pe chalta hai) */
async function audit(actor: Actor, s: DiscordSettings, action: string, note: string) {
  const db = await getDb();
  await db
    .prepare("INSERT INTO audit_log (actor_id, actor_name, action, target_type, target_id, target_label, details) VALUES (?1, ?2, ?3, 'discord', ?4, ?5, ?6)")
    .bind(actor.id, actor.name, action, s.guildId ?? "none", s.guildName ?? "Discord", JSON.stringify({ note: note.slice(0, 900) }))
    .run();
}

/** Fail hua pack post: dobara (abhi) */
export async function retryAnnouncement(actor: Actor, packId: number) {
  ownerOnly(actor);
  const s = await needServer();
  if (!s.announce) throw new ActionError("invalid", "Turn on new pack posts first.");
  const db = await getDb();
  const [row] = await db.batch([
    db
      .prepare("UPDATE discord_pack_posts SET status = 'failed', attempts = 0, updated_at = datetime('now', '-11 minutes') WHERE pack_id = ?1 AND status IN ('failed', 'posting')")
      .bind(packId),
    db
      .prepare("INSERT INTO audit_log (actor_id, actor_name, action, target_type, target_id, target_label, details) SELECT ?1, ?2, 'discord.announce', 'discord', ?3, ?4, json_object('note', s.title) FROM packs p JOIN sources s ON s.id = p.source_id WHERE p.id = ?5 AND changes() > 0")
      .bind(actor.id, actor.name, s.guildId, s.guildName ?? "Discord", packId),
  ]);
  if (!row.meta.changes) throw new ActionError("invalid", "That post isn't waiting for a retry.");
  await announceNewPacks(await getEnv(), s, 3, true);
}

export type MemberStats = Awaited<ReturnType<typeof getMemberSync>>;

/** Admin page: kitne members kis halat mein, fail wale, aakhri title posts */
export async function getMemberSync() {
  const db = await getDb();
  const [counts, failed, posts, linked] = await db.batch([
    db.prepare("SELECT sync, count(*) AS n, count(joined_at) AS joined FROM discord_members GROUP BY sync"),
    db.prepare(
      `SELECT m.user_id AS id, u.name, m.error, m.updated_at AS at FROM discord_members m JOIN users u ON u.id = m.user_id
       WHERE m.sync = 'failed' OR (m.sync = 'pending' AND m.attempts > 0) ORDER BY m.updated_at DESC LIMIT 10`,
    ),
    db.prepare(
      `SELECT a.pack_id AS id, s.title || ': ' || coalesce(p.title, c.name, p.quality) AS title, s.slug, a.status, a.error, a.attempts, a.updated_at AS at
       FROM discord_pack_posts a JOIN packs p ON p.id = a.pack_id JOIN sources s ON s.id = p.source_id LEFT JOIN characters c ON c.id = p.character_id
       WHERE a.status <> 'skipped' ORDER BY a.updated_at DESC LIMIT 8`,
    ),
    db.prepare("SELECT count(DISTINCT user_id) AS n FROM accounts WHERE provider_id = 'discord'"),
  ]);
  const by = Object.fromEntries((counts.results as { sync: string; n: number }[]).map((r) => [r.sync, r.n]));
  return {
    linked: (linked.results[0] as { n: number } | undefined)?.n ?? 0,
    done: by.done ?? 0,
    pending: by.pending ?? 0,
    failed: by.failed ?? 0,
    away: by.away ?? 0,
    joined: (counts.results as { joined: number }[]).reduce((a, r) => a + r.joined, 0),
    problems: failed.results as { id: string; name: string; error: string | null; at: string }[],
    posts: posts.results as { id: number; title: string; slug: string; status: "posting" | "posted" | "failed"; error: string | null; attempts: number; at: string }[],
    dms: await dmStats(db),
    forum: await forumStats(db),
    tickets: await db.prepare("SELECT count(*) FILTER (WHERE status = 'open') AS open, count(*) FILTER (WHERE created_at > datetime('now', '-7 days')) AS week FROM tickets").first<{ open: number; week: number }>(),
    cases: (
      await db
        .prepare("SELECT id, action, target_name AS target, moderator, reason, created_at AS at FROM mod_cases WHERE status = 'done' ORDER BY id DESC LIMIT 8")
        .all<{ id: number; action: string; target: string; moderator: string; reason: string; at: string }>()
    ).results,
  };
}
