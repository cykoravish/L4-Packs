import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { unstable_cache } from "next/cache";
import { ActionError, type Actor } from "@/lib/guard";
import { isOwner } from "@/lib/permissions";
import { botInviteUrl, botReady, discordApi, DiscordError, type DiscordEnv } from "@/lib/discord/api";
import { defaultDiscordSettings, parseDiscordSettings, type DiscordSettings } from "@/lib/discord/settings";
import { getGuild, listBotGuilds, postPingPicker, registerCommands, serverStatus, setupAutoMod, setupServer } from "@/lib/discord/setup";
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

/** Settings + audit ek batch mein. `note`: audit ki chhoti line */
async function save(actor: Actor, next: DiscordSettings, action: string, details: Record<string, unknown>) {
  const db = await getDb();
  await db.batch([
    db.prepare("INSERT INTO settings (key, value) VALUES ('discord', ?1) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP").bind(JSON.stringify(next)),
    auditAfterChange(db, actor, { action, targetType: "discord", targetId: next.guildId ?? "none", targetLabel: next.guildName ?? "Discord", details }),
  ]);
}

const ownerOnly = (actor: Actor) => {
  if (!isOwner(actor)) throw new ActionError("forbidden", "Only the owner can change the Discord setup.");
};

/** Discord ke error → owner ke liye seedhi line (asli wajah log mein) */
function friendly(e: unknown): never {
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
 * Bot kin servers mein hai: Discord ka yeh route jaldi rate-limit karta hai, isliye 2 min cache.
 * Naya server add kiya toh list 2 min mein dikhti hai.
 */
const guildList = unstable_cache(
  async () => (await listBotGuilds(await getEnv())).map((g) => ({ id: g.id, name: g.name })),
  ["discord-guilds-v1"],
  { revalidate: 120, tags: ["discord-guilds"] },
);

export async function getDiscordOverview() {
  const env = await getEnv();
  const settings = await getDiscordSettings();
  const ready = botReady(env);
  const base = { ready, interactions: Boolean(env.DISCORD_PUBLIC_KEY), settings, invite: env.DISCORD_CLIENT_ID ? botInviteUrl(env.DISCORD_CLIENT_ID) : null };
  if (!ready) return { ...base, guilds: [] as { id: string; name: string }[], status: null, error: null as string | null };
  // Dono alag: list na mile tab bhi chuna hua server dikhe
  const [guilds, status] = await Promise.all([
    guildList().catch((e) => (console.error("[discord] guilds", e), null)),
    settings.guildId ? serverStatus(env, settings.guildId, settings).catch((e) => e as Error) : null,
  ]);
  const gone = status instanceof DiscordError && (status.status === 403 || status.status === 404);
  if (status instanceof Error && !gone) console.error("[discord] status", status);
  const error = gone ? "The bot is no longer on the chosen server." : status instanceof Error || !guilds ? "Couldn't reach Discord. Refresh in a minute." : null;
  const list = guilds ?? (settings.guildId ? [{ id: settings.guildId, name: settings.guildName ?? "Current server" }] : []);
  return { ...base, guilds: list, status: status instanceof Error ? null : status, error };
}

// ---------- Actions (owner) ----------
export async function chooseServer(actor: Actor, guildId: string) {
  ownerOnly(actor);
  const env = await setupEnv();
  if (!/^\d{15,22}$/.test(guildId)) throw new ActionError("invalid", "Choose a server.");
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

export async function runServerSetup(actor: Actor) {
  ownerOnly(actor);
  const env = await setupEnv();
  const s = await needServer();
  const r = await setupServer(env, s.guildId!, s).catch(friendly);
  await save(actor, { ...s, roles: r.roles, channels: r.channels }, "discord.setup", { note: r.created.length ? `Created ${r.created.length}: ${r.created.join(", ")}` : "Nothing new, all there" });
  return r;
}

export async function runAutoModSetup(actor: Actor) {
  ownerOnly(actor);
  const env = await setupEnv();
  const s = await needServer();
  const exempt = [s.roles.staff].filter((x): x is string => Boolean(x));
  const r = await setupAutoMod(env, s.guildId!, s.channels.staffLog, exempt).catch(friendly);
  // Settings nahi badli, toh audit seedha (auditAfterChange changes() pe chalta hai)
  const db = await getDb();
  await db
    .prepare("INSERT INTO audit_log (actor_id, actor_name, action, target_type, target_id, target_label, details) VALUES (?1, ?2, 'discord.automod', 'discord', ?3, ?4, ?5)")
    .bind(actor.id, actor.name, s.guildId, s.guildName ?? "Discord", JSON.stringify({ note: r.created.length ? `Added: ${r.created.join(", ")}` : "All rules were already there" }))
    .run();
  return r;
}

export async function runPingPicker(actor: Actor) {
  ownerOnly(actor);
  const env = await setupEnv();
  const s = await needServer();
  if (!s.channels.welcome || !s.roles.drops || !s.roles.updates) throw new ActionError("invalid", "Set up the channels and roles first.");
  const msg = await postPingPicker(env, s.channels.welcome, s.pingMessage).catch(friendly);
  await save(actor, { ...s, pingMessage: { channelId: msg.channelId, messageId: msg.messageId } }, "discord.pings", { note: msg.updated ? "Updated the message" : "Posted in #welcome" });
  return msg;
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
  if (on && !s.channels.staffLog) throw new ActionError("invalid", "Set up the channels first (#staff-log).");
  // Chalu karte waqt purana log nahi bhejte: sirf ab se aage ka
  const next = { ...s, staffLog: on, logCursor: on && !s.staffLog ? await lastAuditId() : s.logCursor };
  await save(actor, next, "discord.log", { on });
  if (on) await forwardStaffLog();
}

// ---------- #staff-log ----------
const SITE = "https://l4packs.com";
const PER_RUN = 10;

/**
 * Naye audit records #staff-log mein (runAction har admin action ke baad isse waitUntil mein chalata hai).
 * Cursor sirf aage badhta hai (json_set + "<"), do saath chalein toh bhi ek record do baar nahi jaata.
 */
export async function forwardStaffLog() {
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
  const lines = items.map((i) => {
    const target = i.target ? (i.targetHref ? ` [${i.target}](${SITE}${i.targetHref})` : ` ${i.target}`) : "";
    return `**${i.actor}** ${i.text}${target}${i.note ? `\n-# ${i.note.slice(0, 200)}` : ""}`;
  });
  await discordApi(env, "POST", `/channels/${s.channels.staffLog}/messages`, {
      embeds: [{ color: 0x2b2d31, description: lines.join("\n").slice(0, 4000), footer: { text: "L4Packs admin panel" }, timestamp: items[items.length - 1].at }],
      allowed_mentions: { parse: [] },
    })
    .catch((e) => console.error("[discord] staff log", e instanceof DiscordError ? `${e.status} ${e.message}` : e));
}

