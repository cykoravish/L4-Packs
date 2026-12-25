import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { botInviteUrl, botReady, DiscordError, type DiscordEnv } from "@/lib/discord/api";
import { RULES_MAX } from "@/lib/discord/settings";
import { getGuild, postPanel } from "@/lib/discord/setup";
import { processSyncQueue } from "@/lib/discord/sync";
import { readTeam, setupTeam, TEAM_KEY, TEAM_USER_SQL, teamKeys, teamPanel, teamReady, teamRoles, teamStatus, type TeamPanel, type TeamSettings } from "@/lib/discord/team";
import { ActionError, type Actor } from "@/lib/guard";
import { isOwner, toAccess } from "@/lib/permissions";
import { getDb } from "../d1";
import { auditAfterChange, lastAuditId } from "./audit";
import { discordFriendly, getDiscordSettings, guildList } from "./discord";

// Admin → Discord → Team server (owner only). Discord ka kaam lib/discord/team.ts, yahan owner check, settings, audit.

type Env = CloudflareEnv & DiscordEnv & { DISCORD_CLIENT_ID: string };

async function setupEnv(actor: Actor) {
  if (!isOwner(actor)) throw new ActionError("forbidden", "Only the owner can change the team server.");
  const env = (await getCloudflareContext({ async: true })).env as Env;
  if (!botReady(env)) throw new ActionError("invalid", "The bot isn't connected (the DISCORD_BOT_TOKEN secret is missing).");
  return env;
}

async function needTeam() {
  const t = await readTeam(await getDb());
  if (!t.guildId) throw new ActionError("invalid", "Choose the team server first.");
  return t as TeamSettings & { guildId: string };
}

/** Sirf badli hui cheezein likho (json_patch): cron ke cursor bache rehte hain */
async function save(actor: Actor, t: TeamSettings, patch: Partial<TeamSettings>, action: string, details: Record<string, unknown>) {
  const db = await getDb();
  await db.batch([
    db
      .prepare(`INSERT INTO settings (key, value) VALUES ('${TEAM_KEY}', ?1) ON CONFLICT (key) DO UPDATE SET value = json_patch(settings.value, ?1), updated_at = CURRENT_TIMESTAMP`)
      .bind(JSON.stringify(patch)),
    auditAfterChange(db, actor, { action, targetType: "discord", targetId: patch.guildId ?? t.guildId ?? "none", targetLabel: patch.guildName ?? t.guildName ?? "Team server", details }),
  ]);
}

export type TeamOverview = Awaited<ReturnType<typeof getTeamOverview>>;

export async function getTeamOverview() {
  const env = (await getCloudflareContext({ async: true })).env as Env;
  const db = await getDb();
  const [t, pub] = await Promise.all([readTeam(db), getDiscordSettings()]);
  const { results } = await db
    .prepare(`${TEAM_USER_SQL} WHERE u.role <> 'user' OR m.team = 'in' ORDER BY u.name COLLATE NOCASE LIMIT 300`)
    .all<{ id: string; name: string; role: string; permissions: string; status: string; suspendedUntil: string | null; title: string; plan: string; team: string | null; sync: string | null }>();
  const names = Object.fromEntries(teamRoles.map((r) => [r.key, r.name]));
  const people = results
    .map((u) => ({ id: u.id, name: u.name, here: u.team === "in", left: u.team === "away", failed: u.sync === "failed", keys: teamKeys({ ...toAccess(u), title: u.title, plan: u.plan }) }))
    .filter((u) => u.keys.length || u.here)
    .map(({ keys, ...u }) => ({ ...u, roles: keys.filter((k) => !k.startsWith("c:")).map((k) => names[k]), categories: keys.filter((k) => k.startsWith("c:")).length }));
  const base = { ready: botReady(env), team: t, roleSync: pub.roleSync, people, reinvite: t.guildId && env.DISCORD_CLIENT_ID ? botInviteUrl(env.DISCORD_CLIENT_ID, t.guildId) : null, invite: env.DISCORD_CLIENT_ID ? botInviteUrl(env.DISCORD_CLIENT_ID) : null };
  if (!base.ready) return { ...base, guilds: [] as { id: string; name: string }[], status: null, error: null as string | null };
  const [guilds, status] = await Promise.all([
    guildList().catch((e) => (console.error("[discord] guilds", e), null)),
    t.guildId ? teamStatus(env, { ...t, guildId: t.guildId }).catch((e) => e as Error) : null,
  ]);
  if (status instanceof Error) console.error("[discord] team status", status.message);
  const gone = status instanceof DiscordError && (status.status === 403 || status.status === 404);
  return {
    ...base,
    guilds: (guilds ?? (t.guildId ? [{ id: t.guildId, name: t.guildName ?? "Current server" }] : [])).filter((g) => g.id !== pub.guildId),
    status: status instanceof Error ? null : status,
    error: gone ? "The bot is no longer on the team server." : status instanceof Error || !guilds ? "Couldn't reach Discord. Refresh in a minute." : null,
  };
}

export async function chooseTeamServer(actor: Actor, guildId: string) {
  const env = await setupEnv(actor);
  if (!/^\d{15,22}$/.test(guildId)) throw new ActionError("invalid", "Choose a server.");
  if ((await getDiscordSettings()).guildId === guildId) throw new ActionError("invalid", "That is the public server. The team server has to be a different one.");
  const g = await getGuild(env, guildId).catch((e) => {
    if (e instanceof DiscordError && (e.status === 403 || e.status === 404)) throw new ActionError("invalid", "The bot isn't on that server. Add it first.");
    return discordFriendly(e);
  });
  const db = await getDb();
  const t = await readTeam(db);
  if (t.guildId === g.id) return;
  // Naya server = purane ki ids, switches aur "kaun andar hai" is server ke nahi. Purane applications / uploads post nahi hote
  const app = await db.prepare("SELECT coalesce(max(id), 0) AS id, datetime('now') AS now FROM creator_applications").first<{ id: number; now: string }>();
  const fresh = { guildId: g.id, guildName: g.name, roles: {}, channels: {}, panels: {}, access: false, kick: false, posts: false, rules: t.rules, auditCursor: await lastAuditId(), appCursor: app?.id ?? 0, liveCursor: app?.now ?? "" } satisfies TeamSettings;
  await db.batch([
    db.prepare(`DELETE FROM settings WHERE key = '${TEAM_KEY}'`),
    db.prepare("UPDATE discord_members SET team = NULL, team_roles = '[]' WHERE team IS NOT NULL"),
  ]);
  await save(actor, t, fresh, "discord.server", { note: `Team server: ${g.name}` });
}

export async function runTeamSetup(actor: Actor) {
  const env = await setupEnv(actor);
  const t = await needTeam();
  const r = await setupTeam(env, t).catch(discordFriendly);
  const note = [r.created.length && `Created ${r.created.join(", ")}`, r.updated.length && `Fixed ${r.updated.join(", ")}`, !r.done && "More to do"].filter(Boolean).join(". ") || "Nothing new, all there";
  await save(actor, t, { roles: r.roles, channels: r.channels }, "discord.setup", { note: note.slice(0, 900) });
  return r;
}

const panelChannels: [TeamPanel, string][] = [["about", "about"], ["rules", "team-rules"], ["guide", "upload-guide"]];

export async function postTeamPanels(actor: Actor) {
  const env = await setupEnv(actor);
  const t = await needTeam();
  const panels = { ...t.panels };
  let n = 0;
  for (const [key, ch] of panelChannels) {
    if (!t.channels[ch]) continue;
    const r = await postPanel(env, t.channels[ch], panels[key], teamPanel(key, t)).catch(discordFriendly);
    panels[key] = { channelId: r.channelId, messageId: r.messageId };
    n++;
  }
  if (!n) throw new ActionError("invalid", "Set up the channels first.");
  await save(actor, t, { panels }, "discord.panels", { note: `${n} panels` });
  return n;
}

export async function saveTeamRules(actor: Actor, text: string) {
  const env = await setupEnv(actor);
  const t = await needTeam();
  const rules = String(text ?? "").replace(/\r\n/g, "\n").trim().slice(0, RULES_MAX);
  await save(actor, t, { rules }, "discord.rules", { note: rules ? `${rules.split("\n").filter(Boolean).length} rules` : "Back to the default rules" });
  if (t.panels.rules) await postPanel(env, t.panels.rules.channelId, t.panels.rules, teamPanel("rules", { ...t, rules })).catch(discordFriendly);
}

export type TeamSwitch = "access" | "kick" | "posts";
const switchNames: Record<TeamSwitch, string> = { access: "team access from the website", kick: "removing people who lost access", posts: "bot posts" };

export async function setTeamSwitch(actor: Actor, key: TeamSwitch, on: boolean) {
  const env = await setupEnv(actor);
  if (!Object.hasOwn(switchNames, key)) throw new ActionError("invalid", "Unknown setting.");
  const t = await needTeam();
  const pub = await getDiscordSettings();
  if (on && key === "access") {
    if (!pub.roleSync) throw new ActionError("invalid", "Turn on \"Give roles from the website\" for the public server first.");
    const st = await teamStatus(env, t).catch(discordFriendly);
    if (st.roles.some((r) => !r.exists) || st.channels.some((c) => !c.exists || c.changed)) throw new ActionError("invalid", "Finish the setup first, so no channel is open to the wrong people.");
    if (st.roles.some((r) => !r.manual && !r.belowBot)) throw new ActionError("invalid", "Move the L4Packs role above the roles it gives (Server Settings → Roles), then try again.");
  }
  if (on && key === "kick" && !t.access) throw new ActionError("invalid", "Turn on access from the website first.");
  if (on && key === "posts" && !t.channels["bot-logs"]) throw new ActionError("invalid", "Set up the channels first.");
  if (t[key] === on) return;
  const db = await getDb();
  const patch: Partial<TeamSettings> = { [key]: on };
  // Posts chalu: sirf ab se aage ka, purana ek saath nahi
  if (key === "posts" && on) {
    const c = await db.prepare("SELECT coalesce(max(id), 0) AS id, datetime('now') AS now FROM creator_applications").first<{ id: number; now: string }>();
    Object.assign(patch, { auditCursor: await lastAuditId(), appCursor: c?.id ?? 0, liveCursor: c?.now ?? "" });
  }
  await save(actor, t, patch, "discord.switch", { what: switchNames[key], on });
  // Creators + staff (aur jo andar hain) abhi queue mein: baaki 10 min wala cron karega
  if (on && key !== "posts") {
    await db
      .prepare(
        `INSERT INTO discord_members (user_id) SELECT DISTINCT a.user_id FROM accounts a JOIN users u ON u.id = a.user_id LEFT JOIN discord_members m ON m.user_id = u.id
         WHERE a.provider_id = 'discord' AND (u.role <> 'user' OR m.team = 'in')
         ON CONFLICT (user_id) DO UPDATE SET sync = 'pending', attempts = 0, error = NULL, next_try = CURRENT_TIMESTAMP, claim = NULL, updated_at = CURRENT_TIMESTAMP`,
      )
      .run();
    await processSyncQueue(env, pub, { limit: 8 });
  }
}

/* ---------------- Member ki taraf ---------------- */

/** Account → Settings + creator panel: kya is member ko team server mil sakta hai, aur woh andar hai? */
export async function teamInvite(u: { id: string }): Promise<{ can: boolean; here: boolean }> {
  const db = await getDb();
  const t = await readTeam(db);
  if (!teamReady(t)) return { can: false, here: false };
  const row = await db.prepare(`${TEAM_USER_SQL} WHERE u.id = ?1`).bind(u.id).first<{ role: string; permissions: string; status: string; suspendedUntil: string | null; title: string; plan: string; team: string | null }>();
  return { can: Boolean(row && teamKeys({ ...toAccess(row), title: row.title, plan: row.plan }).length), here: row?.team === "in" };
}

/** Marzi likho: agla Discord login (15 min ke andar) team server mein jodta hai (sync.ts afterLogin) */
export async function askTeamJoin(userId: string) {
  const { can } = await teamInvite({ id: userId });
  if (!can) return false;
  await (await getDb())
    .prepare("INSERT INTO discord_members (user_id, team_asked_at) VALUES (?1, CURRENT_TIMESTAMP) ON CONFLICT (user_id) DO UPDATE SET team_asked_at = CURRENT_TIMESTAMP")
    .bind(userId)
    .run();
  return true;
}

