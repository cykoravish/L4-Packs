// Staff commands (client, 22 Dec): moderation (ban, kick, timeout, warn, purge, lock, slowmode), security (lockdown,
// antiraid, userinfo, modlogs), management (syncroles, announce, health). Next import nahi (worker.ts).
//
// Rok: Discord sirf "Timeout Members" wale ko command dikhata hai, phir yahan website account + permission
// ("Discord moderation" / "Discord management", owner ko sab). Staff, owner ya bot pe action nahi (owner chahe toh).
// Sensitive kaam (ban, kick, lockdown, sab warnings saaf, badi purge, antiraid, announce) pehle confirm button.
// Har kaam mod_cases mein + #mod-log mein ek line. /warnings, /modlogs isi table se.

import { can, isActive, isOwner } from "../permissions";
import { bits, botPermissions, discordApi, DiscordError, P, type DChannel, type DiscordEnv, type DRole } from "./api";
import { brand, DARK } from "./brand";
import { commandGroups, REMOVE_TIMEOUT, timeoutChoices } from "./commands";
import { linkedUser, type Linked } from "./forms";
import { cut } from "./search";
import { staffRoleIds, type DiscordSettings } from "./settings";
import { processSyncQueue, readDiscordSettings, syncNow } from "./sync";

type Env = DiscordEnv & { DB: D1Database };
type Ctx = Pick<ExecutionContext, "waitUntil">;

type DUserLite = { id: string; username: string; global_name?: string | null; bot?: boolean };
type DMemberLite = { roles: string[]; joined_at?: string; communication_disabled_until?: string | null; nick?: string | null; user?: DUserLite };

export type StaffInteraction = {
  type: number;
  application_id: string;
  token: string;
  guild_id?: string;
  channel_id?: string;
  member?: { user: DUserLite; roles: string[]; permissions?: string };
  data?: {
    name?: string;
    /** 1 = slash command, 2 = user context menu (right-click → Apps) */
    type?: number;
    target_id?: string;
    custom_id?: string;
    options?: { name: string; value?: unknown }[];
    resolved?: { users?: Record<string, DUserLite>; members?: Record<string, DMemberLite> };
    components?: { type: number; component?: { custom_id?: string; value?: string }; components?: { custom_id?: string; value?: string }[] }[];
  };
};

const json = (body: unknown) => Response.json(body);
const privately = (content: string, extra: Record<string, unknown> = {}) => json({ type: 4, data: { content, flags: 64, allowed_mentions: { parse: [] }, ...extra } });
const errText = (e: unknown) => (e instanceof DiscordError ? `${e.status} ${e.code ?? ""} ${e.message}` : String((e as Error)?.message ?? e)).slice(0, 300);

/** Ek case ki had: confirm 5 min ke andar */
const CONFIRM_MINUTES = 5;
/** Itni ya zyada purge = pehle confirm */
const BIG_PURGE = 25;
/** Lock / lockdown mein yeh likhne wali permissions band hoti hain */
const TALK = bits(P.SEND_MESSAGES, P.SEND_IN_THREADS, P.CREATE_PUBLIC_THREADS, P.CREATE_PRIVATE_THREADS, P.ADD_REACTIONS);

const nameOf = (u: DUserLite | undefined) => (u ? u.global_name || u.username : "unknown");
const opt = <T = unknown>(it: StaffInteraction, name: string) => it.data?.options?.find((o) => o.name === name)?.value as T | undefined;
const userOpt = (it: StaffInteraction) => {
  const id = opt<string>(it, "user");
  return id ? { id, user: it.data?.resolved?.users?.[id], member: it.data?.resolved?.members?.[id] } : null;
};

/* ---------------- Jawab baad mein (Discord 3 s mein jawab maangta hai) ---------------- */

type Reply = { content?: string; embeds?: unknown[]; components?: unknown[] };

function editOriginal(env: Env, it: StaffInteraction, body: Reply) {
  return discordApi(env, "PATCH", `/webhooks/${it.application_id}/${it.token}/messages/@original`, { allowed_mentions: { parse: [] }, components: [], ...body }).catch((e) =>
    console.error("[discord] mod reply", errText(e)),
  );
}

/** Command: "soch raha hoon" (sirf use dikhe), kaam waitUntil mein, phir wahi message */
function later(env: Env, it: StaffInteraction, ctx: Ctx, fn: () => Promise<Reply>) {
  ctx.waitUntil(
    fn()
      .catch((e) => ({ content: failText(e) }))
      .then((r) => editOriginal(env, it, r)),
  );
  return json({ type: 5, data: { flags: 64 } });
}

/** Button: message wahi rehta hai (type 6), kaam ke baad badalta hai */
function laterUpdate(env: Env, it: StaffInteraction, ctx: Ctx, fn: () => Promise<Reply>) {
  ctx.waitUntil(
    fn()
      .catch((e) => ({ content: failText(e) }))
      .then((r) => editOriginal(env, it, r)),
  );
  return json({ type: 6 });
}

function failText(e: unknown) {
  console.error("[discord] mod", errText(e));
  if (e instanceof DiscordError) {
    if (e.code === 50013) return "Discord refused: the L4Packs role must be above that member's highest role, and the bot needs the permission (Admin → Discord → Update the bot's permissions).";
    if (e.code === 10007 || e.code === 10013) return "That member isn't on the server.";
    if (e.code === 10026) return "That user isn't banned.";
    if (e.code === 50034) return "Discord only lets bots bulk delete messages younger than 2 weeks.";
  }
  return "Something went wrong. Nothing more was changed, try again in a minute.";
}

/* ---------------- Cases + #mod-log ---------------- */

type Case = { id: number; action: string; target_id: string; target_name: string; moderator_id: string; moderator: string; reason: string; payload: string; status: string; created_at: string };
const CASE_COLS = "id, action, target_id, target_name, moderator_id, moderator, reason, payload, status, created_at";

export async function addCase(env: Env, guildId: string, c: { action: string; targetId?: string; targetName?: string; moderatorId: string; moderator: string; reason?: string; payload?: unknown; pending?: boolean }) {
  const row = await env.DB.prepare(
    `INSERT INTO mod_cases (guild_id, action, target_id, target_name, moderator_id, moderator, reason, payload, status) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9) RETURNING id`,
  )
    .bind(guildId, c.action, c.targetId ?? "", (c.targetName ?? "").slice(0, 100), c.moderatorId, c.moderator.slice(0, 100), (c.reason ?? "").slice(0, 300), JSON.stringify(c.payload ?? {}), c.pending ? "pending" : "done")
    .first<{ id: number }>();
  return row!.id;
}

const actionLabel: Record<string, string> = {
  ban: "Ban",
  unban: "Unban",
  kick: "Kick",
  timeout: "Timeout",
  untimeout: "Timeout removed",
  warn: "Warning",
  clearwarn: "Warnings cleared",
  purge: "Purge",
  lock: "Channel locked",
  unlock: "Channel unlocked",
  slowmode: "Slowmode",
  lockdown: "Lockdown",
  unlockdown: "Lockdown ended",
  antiraid: "Anti-raid",
  announce: "Announcement",
  syncroles: "Roles synced",
  spam: "Spam removed",
};

/** #mod-log mein ek line (channel na ho toh kuch nahi). Mod actions hamesha jaate hain, staff log switch se alag */
export async function modLog(env: Env, s: DiscordSettings, id: number, c: { action: string; targetId?: string; targetName?: string; moderator: string; reason?: string; extra?: string }) {
  if (!s.channels.staffLog) return;
  const target = c.targetId ? `<@${c.targetId}> (${cut(c.targetName ?? "", 60)}, ${c.targetId})` : null;
  await discordApi(env, "POST", `/channels/${s.channels.staffLog}/messages`, {
    embeds: [
      {
        color: ["ban", "kick", "lockdown"].includes(c.action) ? 0xef4444 : DARK,
        title: `${actionLabel[c.action] ?? c.action} · case #${id}`,
        description: [target && `**Member:** ${target}`, `**By:** ${c.moderator}`, c.reason && `**Reason:** ${cut(c.reason, 300)}`, c.extra].filter(Boolean).join("\n"),
        timestamp: new Date().toISOString(),
      },
    ],
    allowed_mentions: { parse: [] },
  }).catch((e) => console.error("[discord] mod log", errText(e)));
}

/** Member ko DM (band ho toh koi baat nahi). Jawab: bheja hua message (action fail ho toh `unsendDm` se wapas) */
export async function dmMember(env: Env, userId: string, title: string, text: string) {
  try {
    const dm = await discordApi<{ id: string }>(env, "POST", "/users/@me/channels", { recipient_id: userId });
    const msg = await discordApi<{ id: string }>(env, "POST", `/channels/${dm.id}/messages`, { embeds: [brand({ title, description: text.slice(0, 3500) })], allowed_mentions: { parse: [] } });
    return { channelId: dm.id, messageId: msg.id };
  } catch {
    return null;
  }
}

/** Ban / kick ka DM pehle jaata hai (baad mein bot DM nahi kar sakta): action fail hua toh DM delete */
const unsendDm = (env: Env, dm: { channelId: string; messageId: string } | null) =>
  dm ? discordApi(env, "DELETE", `/channels/${dm.channelId}/messages/${dm.messageId}`).catch(() => undefined) : undefined;

/** Ban / kick se pehle: bot ka role member ke sabse ooche role se upar? (warna Discord 50013, aur DM bekaar jaata) */
async function botOutranks(env: Env, g: string, targetId: string) {
  const [roles, member] = await Promise.all([
    discordApi<DRole[]>(env, "GET", `/guilds/${g}/roles`),
    discordApi<DMemberLite>(env, "GET", `/guilds/${g}/members/${targetId}`).catch(() => null),
  ]);
  if (!member) return true; // server pe nahi (ban by id): koi role nahi
  const pos = (id: string) => roles.find((r) => r.id === id)?.position ?? 0;
  const bot = Math.max(0, ...roles.filter((r) => r.tags?.bot_id === env.DISCORD_CLIENT_ID).map((r) => r.position));
  return Math.max(0, ...member.roles.map(pos)) < bot;
}

/* ---------------- Kaun kar sakta hai ---------------- */

type Actor = { discordId: string; name: string; user: Linked };

async function actorOf(env: Env, it: StaffInteraction, group: "moderation" | "security" | "management"): Promise<Actor | string> {
  const discordId = it.member?.user.id;
  if (!discordId) return "Use staff commands inside the server.";
  const user = await linkedUser(env.DB, discordId);
  if (!user) return "Staff commands need your L4Packs account. Log in on l4packs.com once with this Discord account.";
  if (!isActive(user)) return "Your L4Packs account is suspended.";
  const ok = group === "management" ? can(user, "discord.manage") : can(user, "discord.moderate");
  if (!ok) return `You don't have the "${group === "management" ? "Discord management" : "Discord moderation"}" permission on the website. The owner can give it on your user page.`;
  return { discordId, name: nameOf(it.member?.user), user };
}

/** Target pe action ho sakta hai? Khud, bot, server owner, staff = nahi (staff pe sirf website owner) */
function guardTarget(a: Actor, s: DiscordSettings, guildOwner: string | undefined, t: { id: string; user?: DUserLite; member?: DMemberLite }) {
  if (t.id === a.discordId) return "You can't do that to yourself.";
  if (t.user?.bot) return "That's a bot. Manage bots in Server Settings.";
  if (t.id === guildOwner) return "That's the server owner.";
  const staff = staffRoleIds(s);
  if (t.member?.roles.some((r) => staff.includes(r)) && !isOwner(a.user)) return "That member is staff. Only the website owner can do that.";
  return null;
}

/* ---------------- Confirm ---------------- */

function confirmMessage(id: number, title: string, lines: string[], danger = true) {
  return privately("", {
    embeds: [{ color: danger ? 0xef4444 : DARK, title, description: lines.filter(Boolean).join("\n") }],
    components: [
      {
        type: 1,
        components: [
          { type: 2, style: danger ? 4 : 1, label: "Confirm", custom_id: `mod:yes:${id}` },
          { type: 2, style: 2, label: "Cancel", custom_id: `mod:no:${id}` },
        ],
      },
    ],
  });
}

/* ---------------- Commands ---------------- */

export async function handleStaffCommand(env: Env, it: StaffInteraction, ctx: Ctx): Promise<Response> {
  // Right-click "Remove timeout" = /untimeout us member pe (reason khaali)
  if (it.data?.type === 2 && it.data.name === REMOVE_TIMEOUT && it.data.target_id)
    it = { ...it, data: { ...it.data, name: "untimeout", options: [{ name: "user", value: it.data.target_id }, { name: "reason", value: "Removed from the right-click menu" }] } };
  const name = it.data?.name ?? "";
  const group = commandGroups[name];
  if (!group) return privately("This command isn't available anymore.");
  const s = await readDiscordSettings(env.DB);
  if (!it.guild_id || it.guild_id !== s.guildId) return privately("This server isn't connected to L4Packs.");
  const a = await actorOf(env, it, group);
  if (typeof a === "string") return privately(a);
  const g = it.guild_id;
  const target = userOpt(it);
  const reason = String(opt(it, "reason") ?? "").trim();
  const by = `${a.name} (${a.user.name})`;

  // Target wale commands: suraksha check (guild owner ke liye ek call sirf jab zaroori)
  if (target && ["ban", "kick", "timeout", "untimeout", "warn", "clearwarn"].includes(name)) {
    const guildOwner = await discordApi<{ owner_id?: string }>(env, "GET", `/guilds/${g}`).then((x) => x.owner_id).catch(() => undefined);
    const bad = guardTarget(a, s, guildOwner, target);
    if (bad) return privately(bad);
    if (!target.member && ["kick", "timeout", "untimeout"].includes(name)) return privately("That member isn't on the server.");
  }
  const tName = nameOf(target?.user);

  switch (name) {
    case "ban": {
      const del = Number(opt(it, "delete_messages") ?? 0);
      const id = await addCase(env, g, { action: "ban", targetId: target!.id, targetName: tName, moderatorId: a.discordId, moderator: by, reason, payload: { del }, pending: true });
      return confirmMessage(id, `Ban ${tName}?`, [`<@${target!.id}> can't come back until someone unbans them.`, `**Reason:** ${cut(reason, 300)}`, del ? "Their recent messages are deleted too." : ""]);
    }
    case "kick": {
      const id = await addCase(env, g, { action: "kick", targetId: target!.id, targetName: tName, moderatorId: a.discordId, moderator: by, reason, pending: true });
      return confirmMessage(id, `Kick ${tName}?`, [`<@${target!.id}> is removed from the server but can join again.`, `**Reason:** ${cut(reason, 300)}`]);
    }
    case "unban": {
      const userId = String(opt(it, "user_id") ?? "").trim();
      if (!/^\d{15,22}$/.test(userId)) return privately("That isn't a Discord user id.");
      return later(env, it, ctx, async () => {
        await discordApi(env, "DELETE", `/guilds/${g}/bans/${userId}`, undefined, `${by}: ${reason}`);
        const id = await addCase(env, g, { action: "unban", targetId: userId, moderatorId: a.discordId, moderator: by, reason });
        await modLog(env, s, id, { action: "unban", targetId: userId, moderator: by, reason });
        return { content: `Unbanned <@${userId}>. Case #${id}.` };
      });
    }
    case "timeout": {
      const minutes = Number(opt(it, "duration") ?? 60);
      const label = timeoutChoices.find(([, m]) => m === minutes)?.[0] ?? `${minutes} minutes`;
      return later(env, it, ctx, async () => {
        const until = new Date(Date.now() + minutes * 60_000).toISOString();
        await discordApi(env, "PATCH", `/guilds/${g}/members/${target!.id}`, { communication_disabled_until: until }, `${by}: ${reason}`);
        const id = await addCase(env, g, { action: "timeout", targetId: target!.id, targetName: tName, moderatorId: a.discordId, moderator: by, reason, payload: { minutes } });
        await Promise.all([
          modLog(env, s, id, { action: "timeout", targetId: target!.id, targetName: tName, moderator: by, reason, extra: `**For:** ${label}` }),
          dmMember(env, target!.id, "You were timed out on L4Packs", `For ${label}.\n**Reason:** ${reason}`),
        ]);
        return { content: `Timed out <@${target!.id}> for ${label}. Case #${id}.` };
      });
    }
    case "untimeout":
      return later(env, it, ctx, async () => {
        await discordApi(env, "PATCH", `/guilds/${g}/members/${target!.id}`, { communication_disabled_until: null }, `${by}: ${reason || "timeout removed"}`);
        const id = await addCase(env, g, { action: "untimeout", targetId: target!.id, targetName: tName, moderatorId: a.discordId, moderator: by, reason });
        await modLog(env, s, id, { action: "untimeout", targetId: target!.id, targetName: tName, moderator: by, reason });
        return { content: `Removed the timeout of <@${target!.id}>. Case #${id}.` };
      });
    case "warn":
      return later(env, it, ctx, async () => {
        const id = await addCase(env, g, { action: "warn", targetId: target!.id, targetName: tName, moderatorId: a.discordId, moderator: by, reason });
        const n = await warnCount(env, g, target!.id);
        const [, dm] = await Promise.all([
          modLog(env, s, id, { action: "warn", targetId: target!.id, targetName: tName, moderator: by, reason, extra: `**Warnings now:** ${n}` }),
          dmMember(env, target!.id, "You got a warning on L4Packs", `**Reason:** ${reason}\n\nPlease read the server rules. More warnings can lead to a timeout or a ban.`),
        ]);
        return { content: `Warned <@${target!.id}> (case #${id}). They have ${n} warning${n === 1 ? "" : "s"} now.${dm ? "" : " Their DMs are closed, so they didn't get a message."}` };
      });
    case "warnings": {
      const { results } = await env.DB.prepare(
        `SELECT ${CASE_COLS} FROM mod_cases WHERE guild_id = ?1 AND target_id = ?2 AND action = 'warn' AND status = 'done' AND cleared = 0 ORDER BY id DESC LIMIT 15`,
      )
        .bind(g, target!.id)
        .all<Case>();
      return privately("", {
        embeds: [
          {
            color: DARK,
            title: `Warnings: ${tName}`,
            description: results.length ? results.map((c) => `**#${c.id}** ${discordDate(c.created_at)} by ${cut(c.moderator, 40)}\n${cut(c.reason, 200)}`).join("\n\n") : "No warnings.",
          },
        ],
      });
    }
    case "clearwarn": {
      const caseNo = opt<number>(it, "case");
      if (caseNo) {
        const r = await env.DB.prepare("UPDATE mod_cases SET cleared = 1 WHERE id = ?1 AND guild_id = ?2 AND target_id = ?3 AND action = 'warn' AND cleared = 0").bind(caseNo, g, target!.id).run();
        if (!r.meta.changes) return privately(`Case #${caseNo} isn't an active warning of ${tName}.`);
        const id = await addCase(env, g, { action: "clearwarn", targetId: target!.id, targetName: tName, moderatorId: a.discordId, moderator: by, reason: `Case #${caseNo}` });
        ctx.waitUntil(modLog(env, s, id, { action: "clearwarn", targetId: target!.id, targetName: tName, moderator: by, extra: `Cleared case #${caseNo}` }));
        return privately(`Cleared warning #${caseNo} of <@${target!.id}>.`);
      }
      const n = await warnCount(env, g, target!.id);
      if (!n) return privately(`${tName} has no warnings.`);
      const id = await addCase(env, g, { action: "clearwarn", targetId: target!.id, targetName: tName, moderatorId: a.discordId, moderator: by, reason: "All warnings", pending: true });
      return confirmMessage(id, `Clear all ${n} warnings of ${tName}?`, ["They stay in /modlogs, but no longer count."], false);
    }
    case "purge": {
      const count = Math.min(100, Math.max(1, Number(opt(it, "count") ?? 1)));
      const only = target?.id;
      const channelId = it.channel_id!;
      if (count >= BIG_PURGE) {
        const id = await addCase(env, g, { action: "purge", targetId: only, targetName: only ? tName : "", moderatorId: a.discordId, moderator: by, payload: { count, channelId }, pending: true });
        return confirmMessage(id, `Delete the last ${count} messages${only ? ` from ${tName}` : ""}?`, [`In <#${channelId}>. This can't be undone.`]);
      }
      return later(env, it, ctx, async () => ({ content: await runPurge(env, s, g, a, by, channelId, count, only, tName) }));
    }
    case "lock":
    case "unlock": {
      const channelId = String(opt(it, "channel") ?? it.channel_id);
      return later(env, it, ctx, async () => ({ content: name === "lock" ? await lockChannel(env, s, g, a, by, channelId, reason) : await unlockChannel(env, s, g, a, by, channelId) }));
    }
    case "slowmode": {
      const seconds = Number(opt(it, "seconds") ?? 0);
      const channelId = String(opt(it, "channel") ?? it.channel_id);
      return later(env, it, ctx, async () => {
        await discordApi(env, "PATCH", `/channels/${channelId}`, { rate_limit_per_user: seconds }, `${by}: slowmode`);
        const id = await addCase(env, g, { action: "slowmode", moderatorId: a.discordId, moderator: by, payload: { channelId, seconds } });
        await modLog(env, s, id, { action: "slowmode", moderator: by, extra: `<#${channelId}>: ${seconds ? `${seconds} s` : "off"}` });
        return { content: seconds ? `Slowmode in <#${channelId}> is ${seconds} seconds now.` : `Slowmode in <#${channelId}> is off.` };
      });
    }
    case "lockdown": {
      if (s.lockdown) return privately("The server is already in lockdown. Use /unlockdown to end it.");
      const id = await addCase(env, g, { action: "lockdown", moderatorId: a.discordId, moderator: by, reason, pending: true });
      return confirmMessage(id, "Lock down the whole server?", ["Members can't send messages, reply in threads or react anywhere until /unlockdown.", "Staff can still talk.", `**Reason:** ${cut(reason, 300)}`]);
    }
    case "unlockdown":
      if (!s.lockdown) return privately("The server isn't in lockdown.");
      return later(env, it, ctx, async () => {
        // Abhi wali permissions + jo lockdown ne hataya tha (beech mein owner ne kuch aur badla ho toh woh bhi rehta hai)
        const roles = await discordApi<DRole[]>(env, "GET", `/guilds/${g}/roles`);
        const now = BigInt(roles.find((r) => r.id === g)?.permissions ?? "0");
        const back = BigInt(s.lockdown!) & TALK & botPermissions(roles, env.DISCORD_CLIENT_ID);
        await discordApi(env, "PATCH", `/guilds/${g}/roles/${g}`, { permissions: String(now | back) }, `${by}: lockdown ended`);
        await env.DB.prepare("UPDATE settings SET value = json_set(value, '$.lockdown', NULL) WHERE key = 'discord'").run();
        const id = await addCase(env, g, { action: "unlockdown", moderatorId: a.discordId, moderator: by });
        await modLog(env, s, id, { action: "unlockdown", moderator: by });
        return { content: "Lockdown ended. Members can talk again." };
      });
    case "antiraid": {
      const on = opt(it, "mode") === "on";
      const hours = Math.min(24, Math.max(1, Number(opt(it, "hours") ?? 6)));
      if (on) {
        const id = await addCase(env, g, { action: "antiraid", moderatorId: a.discordId, moderator: by, payload: { on, hours }, pending: true });
        return confirmMessage(id, `Turn on anti-raid for ${hours} hour${hours === 1 ? "" : "s"}?`, ["New invites stop working and members can't DM each other through the server.", "Turn it off any time with /antiraid off."]);
      }
      return later(env, it, ctx, async () => ({ content: await runAntiraid(env, s, g, a, by, false, 0) }));
    }
    case "userinfo":
      return later(env, it, ctx, async () => userInfo(env, g, target!.id, target!.user));
    case "modlogs": {
      const { results } = await env.DB.prepare(`SELECT ${CASE_COLS} FROM mod_cases WHERE guild_id = ?1 AND target_id = ?2 AND status = 'done' ORDER BY id DESC LIMIT 20`).bind(g, target!.id).all<Case>();
      return privately("", {
        embeds: [
          {
            color: DARK,
            title: `Mod log: ${tName}`,
            description: results.length
              ? results.map((c) => `**#${c.id} ${actionLabel[c.action] ?? c.action}** ${discordDate(c.created_at)} by ${cut(c.moderator, 40)}${c.reason ? `\n${cut(c.reason, 150)}` : ""}`).join("\n\n").slice(0, 4000)
              : "Nothing on record.",
          },
        ],
      });
    }
    case "syncroles":
      return later(env, it, ctx, async () => ({ content: await syncRolesCommand(env, s, g, a, by, target?.id) }));
    case "announce": {
      if (!s.channels.announcements) return privately("Set up the server first (#announcements).");
      const ping = opt(it, "ping") === true;
      return json({
        type: 9,
        data: {
          custom_id: `mod:announce:${ping ? 1 : 0}`,
          title: "New announcement",
          components: [
            { type: 18, label: "Title", component: { type: 4, custom_id: "title", style: 1, max_length: 200, required: true } },
            { type: 18, label: "Message", component: { type: 4, custom_id: "text", style: 2, max_length: 3500, required: true } },
            { type: 18, label: "Link (optional)", component: { type: 4, custom_id: "link", style: 1, max_length: 300, required: false, placeholder: "https://l4packs.com/…" } },
          ],
        },
      });
    }
    case "health":
      return later(env, it, ctx, async () => health(env, s));
  }
  return privately("This command isn't available anymore.");
}

/* ---------------- Kaam ---------------- */

async function warnCount(env: Env, g: string, target: string) {
  const r = await env.DB.prepare("SELECT count(*) AS n FROM mod_cases WHERE guild_id = ?1 AND target_id = ?2 AND action = 'warn' AND status = 'done' AND cleared = 0").bind(g, target).first<{ n: number }>();
  return r?.n ?? 0;
}

const discordDate = (dbTime: string) => {
  const ms = Date.parse(dbTime.includes("T") ? dbTime : `${dbTime.replace(" ", "T")}Z`);
  return Number.isFinite(ms) ? `<t:${Math.floor(ms / 1000)}:d>` : "";
};

async function runPurge(env: Env, s: DiscordSettings, g: string, a: Actor, by: string, channelId: string, count: number, only: string | undefined, tName: string) {
  const list = await discordApi<{ id: string; author: { id: string }; timestamp: string; pinned?: boolean }[]>(env, "GET", `/channels/${channelId}/messages?limit=100`);
  // Discord: bulk delete sirf 14 din se naye (thoda margin), pinned chhod do
  const fresh = Date.now() - 13.9 * 86400_000;
  const ids = list
    .filter((m) => !m.pinned && Date.parse(m.timestamp) > fresh && (!only || m.author.id === only))
    .slice(0, count)
    .map((m) => m.id);
  if (!ids.length) return "Nothing to delete (messages older than 2 weeks can't be bulk deleted).";
  if (ids.length === 1) await discordApi(env, "DELETE", `/channels/${channelId}/messages/${ids[0]}`, undefined, `${by}: purge`);
  else await discordApi(env, "POST", `/channels/${channelId}/messages/bulk-delete`, { messages: ids }, `${by}: purge`);
  const id = await addCase(env, g, { action: "purge", targetId: only, targetName: only ? tName : "", moderatorId: a.discordId, moderator: by, payload: { channelId, count: ids.length } });
  await modLog(env, s, id, { action: "purge", targetId: only, targetName: tName, moderator: by, extra: `${ids.length} messages in <#${channelId}>` });
  return `Deleted ${ids.length} message${ids.length === 1 ? "" : "s"}.`;
}

type Snapshot = Record<string, { allow: string; deny: string } | null>;

/** Channel lock: @everyone se likhna band, staff roles ko likhne do. Pehle ki halat case mein (unlock wahi lagata hai) */
async function lockChannel(env: Env, s: DiscordSettings, g: string, a: Actor, by: string, channelId: string, reason: string) {
  const open = await env.DB.prepare("SELECT id FROM mod_cases WHERE guild_id = ?1 AND action = 'lock' AND status = 'done' AND json_extract(payload, '$.channelId') = ?2 AND json_extract(payload, '$.open') = 1")
    .bind(g, channelId)
    .first();
  if (open) return `<#${channelId}> is already locked. Use /unlock.`;
  const [ch, roles] = await Promise.all([discordApi<DChannel>(env, "GET", `/channels/${channelId}`), discordApi<DRole[]>(env, "GET", `/guilds/${g}/roles`)]);
  if (ch.guild_id !== g) return "That channel isn't on this server.";
  // Channel pe bhi bot sirf wahi deny kar sakta hai jo uske paas hai (apna role + @everyone ka)
  const have = botPermissions(roles, env.DISCORD_CLIENT_ID) | BigInt(roles.find((r) => r.id === g)?.permissions ?? "0");
  const talk = TALK & have;
  const ids = [g, ...staffRoleIds(s)];
  const snap: Snapshot = {};
  for (const id of ids) {
    const o = ch.permission_overwrites?.find((x) => x.id === id);
    snap[id] = o ? { allow: o.allow, deny: o.deny } : null;
  }
  const reasonText = `${by}: lock${reason ? ` (${reason})` : ""}`;
  // Case pehle (open 1, purani permissions ke saath): beech mein Discord mana kare toh bhi /unlock wapas kar sake
  const id = await addCase(env, g, { action: "lock", moderatorId: a.discordId, moderator: by, reason, payload: { channelId, open: 1, snap } });
  for (const rid of ids) {
    const before = snap[rid];
    const allow = BigInt(before?.allow ?? "0");
    const deny = BigInt(before?.deny ?? "0");
    const next = rid === g ? { allow: allow & ~talk, deny: deny | talk } : { allow: allow | bits(P.SEND_MESSAGES, P.SEND_IN_THREADS), deny: deny & ~bits(P.SEND_MESSAGES, P.SEND_IN_THREADS) };
    await discordApi(env, "PUT", `/channels/${channelId}/permissions/${rid}`, { type: 0, allow: String(next.allow), deny: String(next.deny) }, reasonText);
  }
  await modLog(env, s, id, { action: "lock", moderator: by, reason, extra: `<#${channelId}>` });
  return `Locked <#${channelId}>. Staff can still talk there.`;
}

async function unlockChannel(env: Env, s: DiscordSettings, g: string, a: Actor, by: string, channelId: string) {
  const lock = await env.DB.prepare(
    "SELECT id, payload FROM mod_cases WHERE guild_id = ?1 AND action = 'lock' AND status = 'done' AND json_extract(payload, '$.channelId') = ?2 AND json_extract(payload, '$.open') = 1 ORDER BY id DESC",
  )
    .bind(g, channelId)
    .first<{ id: number; payload: string }>();
  if (!lock) return `<#${channelId}> wasn't locked with /lock, so there's nothing to undo.`;
  const snap = (JSON.parse(lock.payload) as { snap: Snapshot }).snap ?? {};
  for (const [id, before] of Object.entries(snap)) {
    if (before) await discordApi(env, "PUT", `/channels/${channelId}/permissions/${id}`, { type: 0, ...before }, `${by}: unlock`);
    else await discordApi(env, "DELETE", `/channels/${channelId}/permissions/${id}`, undefined, `${by}: unlock`).catch(() => undefined);
  }
  await env.DB.prepare("UPDATE mod_cases SET payload = json_set(payload, '$.open', 0) WHERE id = ?1").bind(lock.id).run();
  const id = await addCase(env, g, { action: "unlock", moderatorId: a.discordId, moderator: by, payload: { channelId } });
  await modLog(env, s, id, { action: "unlock", moderator: by, extra: `<#${channelId}>` });
  return `Unlocked <#${channelId}>.`;
}

async function runLockdown(env: Env, s: DiscordSettings, g: string, c: Case) {
  const roles = await discordApi<DRole[]>(env, "GET", `/guilds/${g}/roles`);
  const everyone = roles.find((r) => r.id === g);
  if (!everyone) return "Couldn't read the @everyone role.";
  const before = everyone.permissions ?? "0";
  // Sirf woh likhne wali permissions hatao jo bot ke paas khud hain: baaki wapas dena Discord bot ko nahi deta (50013)
  const off = TALK & botPermissions(roles, env.DISCORD_CLIENT_ID);
  // Pehle purani permissions save (bot beech mein ruk jaaye toh bhi unlockdown wapas la sake)
  const saved = await env.DB.prepare("UPDATE settings SET value = json_set(value, '$.lockdown', ?1) WHERE key = 'discord' AND json_extract(value, '$.lockdown') IS NULL").bind(before).run();
  if (!saved.meta.changes) return "The server is already in lockdown.";
  try {
    await discordApi(env, "PATCH", `/guilds/${g}/roles/${g}`, { permissions: String(BigInt(before) & ~off) }, `${c.moderator}: lockdown (${c.reason})`);
  } catch (e) {
    // Discord ne mana kiya: lockdown laga hi nahi, toh "lockdown ON" bhi mat rakho
    await env.DB.prepare("UPDATE settings SET value = json_set(value, '$.lockdown', NULL) WHERE key = 'discord' AND json_extract(value, '$.lockdown') = ?1").bind(before).run();
    throw e;
  }
  await modLog(env, s, c.id, { action: "lockdown", moderator: c.moderator, reason: c.reason });
  return "The server is in lockdown. Use /unlockdown to end it.";
}

async function runAntiraid(env: Env, s: DiscordSettings, g: string, a: Actor | null, by: string, on: boolean, hours: number, caseId?: number) {
  const until = on ? new Date(Date.now() + hours * 3600_000).toISOString() : null;
  await discordApi(env, "PUT", `/guilds/${g}/incident-actions`, { invites_disabled_until: until, dms_disabled_until: until }, `${by}: anti-raid ${on ? "on" : "off"}`);
  const id = caseId ?? (await addCase(env, g, { action: "antiraid", moderatorId: a!.discordId, moderator: by, payload: { on, hours } }));
  await modLog(env, s, id, { action: "antiraid", moderator: by, extra: on ? `On for ${hours} h: invites paused, DMs between members paused` : "Off" });
  return on ? `Anti-raid is on for ${hours} hour${hours === 1 ? "" : "s"}. Invites and member DMs are paused.` : "Anti-raid is off. Invites and DMs work again.";
}

async function userInfo(env: Env, g: string, userId: string, user: DUserLite | undefined): Promise<Reply> {
  const [member, acc, counts] = await Promise.all([
    discordApi<DMemberLite>(env, "GET", `/guilds/${g}/members/${userId}`).catch(() => null),
    env.DB.prepare(
      `SELECT u.id, u.name, u.role, u.status, u.created_at AS since, (SELECT count(*) FROM download_events d WHERE d.user_id = u.id) AS downloads
       FROM accounts a JOIN users u ON u.id = a.user_id WHERE a.provider_id = 'discord' AND a.account_id = ?1`,
    )
      .bind(userId)
      .first<{ id: string; name: string; role: string; status: string; since: string; downloads: number }>(),
    env.DB.prepare("SELECT count(*) FILTER (WHERE action = 'warn' AND cleared = 0) AS warns, count(*) AS cases FROM mod_cases WHERE guild_id = ?1 AND target_id = ?2 AND status = 'done'")
      .bind(g, userId)
      .first<{ warns: number; cases: number }>(),
  ]);
  const created = Number((BigInt(userId) >> BigInt(22)) + BigInt(1420070400000));
  const u = user ?? member?.user;
  const timeout = member?.communication_disabled_until && Date.parse(member.communication_disabled_until) > Date.now() ? member.communication_disabled_until : null;
  return {
    embeds: [
      {
        color: DARK,
        title: nameOf(u),
        description: `<@${userId}> · ${userId}`,
        fields: [
          { name: "Account made", value: `<t:${Math.floor(created / 1000)}:R>`, inline: true },
          { name: "Joined server", value: member?.joined_at ? `<t:${Math.floor(Date.parse(member.joined_at) / 1000)}:R>` : "Not on the server", inline: true },
          { name: "Timed out", value: timeout ? `until <t:${Math.floor(Date.parse(timeout) / 1000)}:f>` : "No", inline: true },
          { name: "Roles", value: member?.roles.length ? member.roles.map((r) => `<@&${r}>`).join(" ").slice(0, 1000) : "None", inline: false },
          {
            name: "L4Packs account",
            value: acc ? `[${cut(acc.name, 60)}](https://l4packs.com/admin/users/${acc.id}) · ${acc.role} · ${acc.status} · ${acc.downloads} downloads` : "Not linked (never logged in on the website)",
            inline: false,
          },
          { name: "Warnings", value: String(counts?.warns ?? 0), inline: true },
          { name: "Cases", value: String(counts?.cases ?? 0), inline: true },
        ],
      },
    ],
  };
}

async function syncRolesCommand(env: Env, s: DiscordSettings, g: string, a: Actor, by: string, targetId: string | undefined) {
  if (!s.roleSync) return "Roles from the website are turned off (Admin → Discord).";
  if (targetId) {
    const acc = await env.DB.prepare("SELECT user_id AS id FROM accounts WHERE provider_id = 'discord' AND account_id = ?1").bind(targetId).first<{ id: string }>();
    if (!acc) return "That member hasn't logged in on l4packs.com, so there are no website roles to give.";
    const r = await syncNow(env, s, acc.id);
    return r?.sync === "done" ? `Roles fixed for <@${targetId}>.` : r?.sync === "away" ? "That member isn't on the server." : `Couldn't update the roles: ${r?.error ?? "try again later"}.`;
  }
  const q = await env.DB.prepare(
    `INSERT INTO discord_members (user_id) SELECT DISTINCT user_id FROM accounts WHERE provider_id = 'discord'
     ON CONFLICT (user_id) DO UPDATE SET sync = 'pending', attempts = 0, error = NULL, next_try = CURRENT_TIMESTAMP, claim = NULL, updated_at = CURRENT_TIMESTAMP`,
  ).run();
  const r = await processSyncQueue(env, s, { limit: 10 });
  const id = await addCase(env, g, { action: "syncroles", moderatorId: a.discordId, moderator: by, payload: { all: true } });
  await modLog(env, s, id, { action: "syncroles", moderator: by, extra: `Everyone (${q.meta.changes} accounts)` });
  return `Synced ${r.done} members now. The other ${Math.max(0, q.meta.changes - r.done - r.away - r.errors)} follow within the next hour.`;
}

async function health(env: Env, s: DiscordSettings): Promise<Reply> {
  const t0 = Date.now();
  const [members, dms, forum, tickets, cases] = await env.DB.batch([
    env.DB.prepare("SELECT count(*) FILTER (WHERE sync = 'pending') AS pending, count(*) FILTER (WHERE sync = 'failed') AS failed, count(*) FILTER (WHERE sync = 'done') AS done FROM discord_members"),
    env.DB.prepare("SELECT count(*) FILTER (WHERE status = 'pending') AS waiting, count(*) FILTER (WHERE status = 'failed') AS failed FROM discord_dms"),
    env.DB.prepare("SELECT count(*) FILTER (WHERE status = 'failed') AS failed FROM discord_request_posts"),
    env.DB.prepare("SELECT count(*) FILTER (WHERE status = 'open') AS open FROM tickets"),
    env.DB.prepare("SELECT count(*) AS n FROM mod_cases WHERE created_at > datetime('now', '-1 day') AND status = 'done'"),
  ]);
  const dbMs = Date.now() - t0;
  const t1 = Date.now();
  const discordOk = await discordApi(env, "GET", "/users/@me").then(
    () => true,
    () => false,
  );
  const apiMs = Date.now() - t1;
  const row = <T>(r: D1Result) => (r.results[0] ?? {}) as T;
  const m = row<{ pending: number; failed: number; done: number }>(members);
  const d = row<{ waiting: number; failed: number }>(dms);
  const on = (x: boolean) => (x ? "on" : "off");
  return {
    embeds: [
      {
        color: discordOk && !m.failed && !d.failed ? 0xc3ef2e : 0xf59e0b,
        title: "L4Packs bot health",
        fields: [
          { name: "Website database", value: `OK · ${dbMs} ms`, inline: true },
          { name: "Discord API", value: discordOk ? `OK · ${apiMs} ms` : "Not reachable", inline: true },
          { name: "Lockdown", value: s.lockdown ? "ON" : "off", inline: true },
          { name: "Roles", value: `${m.done ?? 0} synced · ${m.pending ?? 0} waiting · ${m.failed ?? 0} failed`, inline: false },
          { name: "DMs", value: `${d.waiting ?? 0} waiting · ${d.failed ?? 0} not delivered`, inline: true },
          { name: "Request posts failed", value: String(row<{ failed: number }>(forum).failed ?? 0), inline: true },
          { name: "Open tickets", value: String(row<{ open: number }>(tickets).open ?? 0), inline: true },
          { name: "Mod actions (24 h)", value: String(row<{ n: number }>(cases).n ?? 0), inline: true },
          { name: "Switches", value: `roles ${on(s.roleSync)} · join ${on(s.autoJoin)} · new titles ${on(s.announce)} · forum ${on(s.forum)} · DMs ${on(s.dms)} · tickets ${on(s.tickets)}` },
        ],
        timestamp: new Date().toISOString(),
      },
    ],
  };
}

/* ---------------- Confirm buttons + announce form ---------------- */

/** "mod:yes:<id>" / "mod:no:<id>": sirf wahi staff member jisne command chalaya, 5 min ke andar */
export async function handleStaffButton(env: Env, it: StaffInteraction, ctx: Ctx): Promise<Response> {
  const m = (it.data?.custom_id ?? "").match(/^mod:(yes|no):(\d{1,12})$/);
  if (!m) return privately("This button doesn't work anymore.");
  const id = Number(m[2]);
  const c = await env.DB.prepare(`SELECT ${CASE_COLS}, guild_id FROM mod_cases WHERE id = ?1`).bind(id).first<Case & { guild_id: string }>();
  if (!c || c.moderator_id !== it.member?.user.id) return privately("Only the staff member who ran the command can press this.");
  // Wahi server jahan command chala, aur woh abhi bhi connected ho (beech mein server badla toh dusre server pe action nahi)
  const connected = await readDiscordSettings(env.DB);
  if (!it.guild_id || it.guild_id !== c.guild_id || c.guild_id !== connected.guildId) {
    await env.DB.prepare("UPDATE mod_cases SET status = 'cancelled' WHERE id = ?1 AND status = 'pending'").bind(id).run();
    return json({ type: 7, data: { content: "This server isn't connected to L4Packs anymore. Nothing was changed.", embeds: [], components: [] } });
  }
  if (c.status !== "pending") return json({ type: 7, data: { content: "Already handled.", embeds: [], components: [] } });
  const fresh = Date.parse(`${c.created_at.replace(" ", "T")}Z`) > Date.now() - CONFIRM_MINUTES * 60_000;
  // Claim: do baar dabane pe bhi ek hi baar chale
  const next = m[1] === "yes" && fresh ? "done" : "cancelled";
  const got = await env.DB.prepare("UPDATE mod_cases SET status = ?2 WHERE id = ?1 AND status = 'pending'").bind(id, next).run();
  if (!got.meta.changes) return json({ type: 7, data: { content: "Already handled.", embeds: [], components: [] } });
  if (next === "cancelled") return json({ type: 7, data: { content: fresh ? "Cancelled. Nothing was changed." : "Too late: this expired after 5 minutes. Run the command again.", embeds: [], components: [] } });

  const s = connected;
  // Permission dobara (beech mein chheen li gayi ho)
  const group = c.action === "announce" ? "management" : "moderation";
  const a = await actorOf(env, it, group);
  if (typeof a === "string") {
    await env.DB.prepare("UPDATE mod_cases SET status = 'cancelled' WHERE id = ?1").bind(id).run();
    return json({ type: 7, data: { content: a, embeds: [], components: [] } });
  }
  const g = c.guild_id;
  const p = JSON.parse(c.payload) as Record<string, unknown>;
  const undo = () => env.DB.prepare("UPDATE mod_cases SET status = 'cancelled' WHERE id = ?1").bind(id).run();

  return laterUpdate(env, it, ctx, async () => {
    try {
      switch (c.action) {
        case "ban":
        case "kick": {
          // Pehle check: bot member se upar nahi toh DM bheje bina mana (galat "you were banned" message nahi)
          if (!(await botOutranks(env, g, c.target_id))) {
            await undo();
            return { content: "Discord won't allow it: that member has a role above the L4Packs role. Move the L4Packs role higher (Server Settings → Roles), then try again.", embeds: [] };
          }
          const ban = c.action === "ban";
          // DM action se pehle (baad mein common server nahi rehta). Action fail = DM wapas
          const dm = await dmMember(
            env,
            c.target_id,
            ban ? "You were banned from L4Packs" : "You were removed from L4Packs",
            ban ? `**Reason:** ${c.reason}` : `**Reason:** ${c.reason}\n\nYou can join again, please follow the rules.`,
          );
          try {
            if (ban) await discordApi(env, "PUT", `/guilds/${g}/bans/${c.target_id}`, { delete_message_seconds: Number(p.del ?? 0) }, `${c.moderator}: ${c.reason}`);
            else await discordApi(env, "DELETE", `/guilds/${g}/members/${c.target_id}`, undefined, `${c.moderator}: ${c.reason}`);
          } catch (e) {
            await unsendDm(env, dm);
            throw e;
          }
          if (ban) {
            await modLog(env, s, id, { action: "ban", targetId: c.target_id, targetName: c.target_name, moderator: c.moderator, reason: c.reason });
            return { content: `Banned <@${c.target_id}>. Case #${id}.`, embeds: [] };
          }
          await modLog(env, s, id, { action: "kick", targetId: c.target_id, targetName: c.target_name, moderator: c.moderator, reason: c.reason });
          return { content: `Kicked <@${c.target_id}>. Case #${id}.`, embeds: [] };
        }
        case "clearwarn": {
          const r = await env.DB.prepare("UPDATE mod_cases SET cleared = 1 WHERE guild_id = ?1 AND target_id = ?2 AND action = 'warn' AND cleared = 0").bind(g, c.target_id).run();
          await modLog(env, s, id, { action: "clearwarn", targetId: c.target_id, targetName: c.target_name, moderator: c.moderator, extra: `${r.meta.changes} warnings cleared` });
          return { content: `Cleared ${r.meta.changes} warnings of <@${c.target_id}>.`, embeds: [] };
        }
        case "purge": {
          await undo(); // runPurge apna case likhta hai
          return { content: await runPurge(env, s, g, a, c.moderator, String(p.channelId), Number(p.count), c.target_id || undefined, c.target_name), embeds: [] };
        }
        case "lockdown":
          return { content: await runLockdown(env, s, g, c), embeds: [] };
        case "antiraid":
          return { content: await runAntiraid(env, s, g, a, c.moderator, true, Number(p.hours ?? 6), id), embeds: [] };
        case "announce":
          return { content: await postAnnouncement(env, s, id, c, p), embeds: [] };
      }
      return { content: "Unknown action." };
    } catch (e) {
      await undo();
      throw e;
    }
  });
}

/** /announce ka form bheja: preview + Post button */
export async function handleAnnounceForm(env: Env, it: StaffInteraction): Promise<Response> {
  const s = await readDiscordSettings(env.DB);
  if (!it.guild_id || it.guild_id !== s.guildId) return privately("This server isn't connected to L4Packs.");
  const a = await actorOf(env, it, "management");
  if (typeof a === "string") return privately(a);
  const v: Record<string, string> = {};
  for (const part of it.data?.components ?? []) for (const f of part.component ? [part.component] : (part.components ?? [])) if (f.custom_id) v[f.custom_id] = (f.value ?? "").trim();
  const ping = (it.data?.custom_id ?? "").endsWith(":1");
  const link = /^https:\/\/\S+$/.test(v.link ?? "") ? v.link : "";
  const payload = { title: (v.title ?? "").slice(0, 200), text: (v.text ?? "").slice(0, 3500), link, ping };
  if (!payload.title || !payload.text) return privately("Fill in the title and the message.");
  const id = await addCase(env, it.guild_id, { action: "announce", moderatorId: a.discordId, moderator: `${a.name} (${a.user.name})`, reason: payload.title, payload, pending: true });
  return privately(`Preview. Press **Confirm** to post it in <#${s.channels.announcements}>${ping ? " and ping the Announcements role" : ""}.`, {
    embeds: [announcementEmbed(payload)],
    components: [
      {
        type: 1,
        components: [
          { type: 2, style: 1, label: "Confirm", custom_id: `mod:yes:${id}` },
          { type: 2, style: 2, label: "Cancel", custom_id: `mod:no:${id}` },
        ],
      },
    ],
  });
}

const announcementEmbed = (p: { title: string; text: string; link?: string }) => brand({ title: p.title, description: p.text, ...(p.link && { url: p.link }), timestamp: new Date().toISOString() });

async function postAnnouncement(env: Env, s: DiscordSettings, id: number, c: Case, p: Record<string, unknown>) {
  const channel = s.channels.announcements;
  if (!channel) return "#announcements doesn't exist anymore.";
  const ping = p.ping === true && s.roles.pingAnnouncements;
  const body = { title: String(p.title), text: String(p.text), link: typeof p.link === "string" ? p.link : "" };
  const msg = await discordApi<{ id: string }>(env, "POST", `/channels/${channel}/messages`, {
    content: ping ? `<@&${s.roles.pingAnnouncements}>` : undefined,
    embeds: [announcementEmbed(body)],
    ...(body.link && { components: [{ type: 1, components: [{ type: 2, style: 5, label: "Open", url: body.link }] }] }),
    allowed_mentions: { parse: [], roles: ping ? [s.roles.pingAnnouncements] : [] },
  });
  // Announcement channel ho toh follow karne walon tak bhi (crosspost); text channel pe Discord mana karta hai, koi baat nahi
  await discordApi(env, "POST", `/channels/${channel}/messages/${msg.id}/crosspost`).catch(() => undefined);
  await modLog(env, s, id, { action: "announce", moderator: c.moderator, extra: `"${cut(body.title, 100)}" in <#${channel}>` });
  return `Posted in <#${channel}>.`;
}

