// Private "L4Packs Team" server (client, 22 Dec: docs/client-discord-revision-plan.txt §6-7). Sirf creators + staff.
// Next import nahi (worker cron + Next dono).
//
// - @everyone ko kuch nahi dikhta. Channels sirf hamare roles kholte hain, aur roles sirf website deti hai.
//   Isliye leak hua invite bekaar hai, aur website pe access hatte hi channels band.
// - Members ki sync wahi queue karti hai jo public server ki (sync.ts applyRoles → syncTeamMember).
// - Category roles ("Anime Creator") sirf label hain: unse koi channel nahi khulta, website ki permission nahi badalti.
// - Settings: D1 `settings` key 'discord-team'. Hamesha json_patch se (cursor aur admin ka save ek doosre ko na mitaye).

import { isPackType, typeLabel } from "../catalog";
import { isActive, type Access as UserAccess } from "../permissions";
import { bits, botPermissions, CHANNEL_CATEGORY, CHANNEL_TEXT, discordApi, DiscordError, P, ZERO, type DChannel, type DGuild, type DiscordEnv, type DRole } from "./api";
import { bareName } from "./blueprint";
import { brand, DARK } from "./brand";
import { buttons, linkButton, packUrl, SITE } from "./links";
import { uploadGuide } from "./panels";
import { nextRoles } from "./roles";
import type { MessageRef } from "./settings";
import { BOT_IN_CHANNEL, Budget, NO_CHAT, OutOfCalls, sameOverwrites, type Overwrite } from "./setup";

type Env = DiscordEnv & { DB: D1Database };

/* ---------------- Dhaancha ---------------- */

type RoleDef = { key: string; name: string; color: number; hoist: boolean; manual?: boolean; text: string };
const categoryNames: Record<string, string> = {
  anime: "Anime Creator",
  movie: "Movie Creator",
  series: "TV Series Creator",
  game: "Game Creator",
  manga: "Manga Creator",
  sports: "Sports Creator",
  streamer: "Streamer Creator",
  kpop: "K-Pop Creator",
  actor: "Actor Creator",
  celebrity: "Celebrity Creator",
};

export const teamRoles: RoleDef[] = [
  { key: "owner", name: "Owner", color: 0xc3ef2e, hoist: true, manual: true, text: "Given by hand in Discord. Keep it above the L4Packs role." },
  { key: "serverManager", name: "Server Manager", color: 0xa3e635, hoist: true, manual: true, text: "Given by hand in Discord. Keep it above the L4Packs role." },
  { key: "administrator", name: "Administrator", color: 0x84cc16, hoist: true, manual: true, text: "Given by hand in Discord. Keep it above the L4Packs role." },
  { key: "creatorManager", name: "Creator Manager", color: 0x818cf8, hoist: true, text: "Staff on the website with the title Creator Manager." },
  { key: "moderator", name: "Moderator", color: 0x38bdf8, hoist: true, text: "Staff with the \"Discord moderation\" permission." },
  { key: "staff", name: "Staff", color: 0x94a3b8, hoist: true, text: "Everyone else on the website team." },
  { key: "paidCreator", name: "Paid Creator", color: 0xf472b6, hoist: true, text: "Can upload, creator plan Paid." },
  { key: "volunteerCreator", name: "Volunteer Creator", color: 0x7dd3fc, hoist: true, text: "Can upload packs, pictures or tutorials, creator plan Volunteer." },
  { key: "audioCreator", name: "Audio Creator", color: 0x5eead4, hoist: true, text: "Can upload music, SFX or voice lines." },
  ...Object.entries(categoryNames).map(([id, name]) => ({ key: `c:${id}`, name, color: 0, hoist: false, text: "Can upload packs in this category. A label only, it opens no channels." })),
];
const syncedTeamKeys = teamRoles.filter((r) => !r.manual).map((r) => r.key);
const manualKeys = teamRoles.filter((r) => r.manual).map((r) => r.key);
/** Management: logs + applications dekhte hain, read-only channels mein likhte hain */
const LEADS = [...manualKeys, "creatorManager"];
const STAFF = [...LEADS, "moderator", "staff"];
const EVERY = [...STAFF, "paidCreator", "volunteerCreator", "audioCreator"];

/** all = team likhe. read = team padhe, management likhe. pay = Paid Creators + management padhein. staff / leads = sirf woh */
type TeamAccess = "all" | "read" | "pay" | "staff" | "leads";
type ChannelDef = { key: string; name: string; parent: string | null; access: TeamAccess; text: string };
const cat = (key: string, name: string, access: TeamAccess): ChannelDef => ({ key, name, parent: null, access, text: "" });
const ch = (key: string, parent: string, access: TeamAccess, text: string): ChannelDef => ({ key, name: key, parent, access, text });

export const teamChannels: ChannelDef[] = [
  cat("infoCat", "Information", "read"),
  ch("about", "infoCat", "read", "What this server is for and who is here."),
  ch("team-rules", "infoCat", "read", "Rules for the team."),
  ch("updates", "infoCat", "read", "News for the team, posted by management."),
  ch("upload-guide", "infoCat", "read", "How to upload on the website."),
  cat("teamCat", "Team", "all"),
  ch("general", "teamCat", "all", "Team chat."),
  ch("creator-chat", "teamCat", "all", "Packs, cutting and sources."),
  ch("audio-chat", "teamCat", "all", "Music, SFX and voice lines."),
  cat("contentCat", "Content management", "read"),
  ch("pack-assignments", "contentCat", "read", "Who cuts what, posted by management."),
  ch("upload-confirmations", "contentCat", "read", "Every upload that goes live, posted by the bot."),
  ch("content-discussion", "contentCat", "all", "Questions about uploads and quality."),
  cat("payCat", "Creator payments", "pay"),
  ch("pay-rates", "payCat", "pay", "Current rates. Never post anyone's earnings here."),
  ch("payment-updates", "payCat", "pay", "General payment news. Personal questions go to a private message."),
  cat("manageCat", "Management", "staff"),
  ch("staff-chat", "manageCat", "staff", "Staff only."),
  ch("applications", "manageCat", "leads", "New creator and moderator applications, posted by the bot."),
  ch("activity-logs", "manageCat", "leads", "Changes in the website admin panel, posted by the bot."),
  ch("bot-logs", "manageCat", "leads", "Joins, removed access and role problems, posted by the bot."),
];

const SEE = bits(P.VIEW_CHANNEL, P.READ_HISTORY);
const TALK = bits(SEE, P.SEND_MESSAGES, P.EMBED_LINKS, P.ATTACH_FILES, P.SEND_IN_THREADS, P.CREATE_PUBLIC_THREADS);

/** Is server pe bot ko bas itna chahiye (voice rooms aur emojis public server ke hain). Join ke liye CREATE_INVITE zaroori */
const TEAM_BOT = bits(BOT_IN_CHANNEL, TALK, P.CREATE_INVITE, P.MANAGE_CHANNELS, P.MANAGE_ROLES, P.KICK_MEMBERS);

/** @everyone band, phir sirf jin roles ko dikhna chahiye. Ek role ka allow doosre ke deny se jeet-ta hai (Discord ka rule) */
export function teamOverwrites(access: TeamAccess, guildId: string, botId: string, roles: Record<string, string>): Overwrite[] {
  const talk = access === "all" ? EVERY : access === "staff" ? STAFF : LEADS;
  const read = access === "read" ? EVERY : access === "pay" ? ["paidCreator"] : [];
  const ow = (key: string, allow: bigint, deny = ZERO): Overwrite[] => (roles[key] ? [{ id: roles[key], type: 0, allow: String(allow), deny: String(deny) }] : []);
  return [
    { id: guildId, type: 0, allow: "0", deny: String(P.VIEW_CHANNEL) },
    ...talk.flatMap((k) => ow(k, TALK)),
    ...read.filter((k) => !talk.includes(k)).flatMap((k) => ow(k, SEE, NO_CHAT)),
    { id: botId, type: 1, allow: String(BOT_IN_CHANNEL), deny: "0" },
  ];
}

/* ---------------- Settings ---------------- */

export const TEAM_KEY = "discord-team";
export type TeamPanel = "about" | "rules" | "guide";
export type TeamSettings = {
  guildId: string | null;
  guildName: string | null;
  roles: Record<string, string>;
  channels: Record<string, string>;
  panels: Partial<Record<TeamPanel, MessageRef>>;
  /** Website se roles + join button */
  access: boolean;
  /** Access khatam hone pe server se bhi nikalo (off = sirf roles hatte hain, tab bhi kuch nahi dikhta) */
  kick: boolean;
  /** Bot ke posts: applications, upload-confirmations, activity-logs, bot-logs */
  posts: boolean;
  rules: string;
  /** Jahan tak post ho chuka */
  auditCursor: number;
  appCursor: number;
  liveCursor: string;
};

const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? v : {}) as Record<string, unknown>;
const isId = (v: unknown): v is string => typeof v === "string" && /^\d{15,22}$/.test(v);
const idMap = (v: unknown, keys: string[]) => Object.fromEntries(Object.entries(obj(v)).filter((e): e is [string, string] => keys.includes(e[0]) && isId(e[1])));
const num = (v: unknown) => (Number.isSafeInteger(v) ? (v as number) : 0);

export function parseTeam(raw: unknown): TeamSettings {
  const r = obj(raw);
  const panels: TeamSettings["panels"] = {};
  for (const k of ["about", "rules", "guide"] as const) {
    const m = obj(obj(r.panels)[k]);
    if (isId(m.channelId) && isId(m.messageId)) panels[k] = { channelId: m.channelId, messageId: m.messageId };
  }
  return {
    guildId: isId(r.guildId) ? r.guildId : null,
    guildName: typeof r.guildName === "string" ? r.guildName.slice(0, 100) : null,
    roles: idMap(r.roles, teamRoles.map((x) => x.key)),
    channels: idMap(r.channels, teamChannels.map((x) => x.key)),
    panels,
    access: r.access === true,
    kick: r.kick === true,
    posts: r.posts === true,
    rules: typeof r.rules === "string" ? r.rules : "",
    auditCursor: num(r.auditCursor),
    appCursor: num(r.appCursor),
    liveCursor: typeof r.liveCursor === "string" ? r.liveCursor : "",
  };
}

export async function readTeam(db: D1Database): Promise<TeamSettings> {
  const row = await db.prepare(`SELECT value FROM settings WHERE key = '${TEAM_KEY}'`).first<{ value: string }>();
  try {
    return parseTeam(row ? JSON.parse(row.value) : null);
  } catch {
    return parseTeam(null);
  }
}

/** Cursor aage badhao. false = koi aur run yahi bhej raha hai (ya bhej chuka) */
export async function moveCursor(db: D1Database, key: "auditCursor" | "appCursor" | "liveCursor", from: string | number, to: string | number) {
  const r = await db
    .prepare(`UPDATE settings SET value = json_set(value, '$.${key}', ?1) WHERE key = '${TEAM_KEY}' AND json_extract(value, '$.${key}') = ?2 RETURNING key`)
    .bind(to, from)
    .all();
  return r.results.length > 0;
}

/* ---------------- Kaun kya paata hai ---------------- */

export type TeamPerson = UserAccess & { title: string; plan: string };

/** Khaali = team server mein jagah nahi (aam member, banned, suspended, ya permissions hata di gayi) */
export function teamKeys(u: TeamPerson): string[] {
  if (!isActive(u) || u.role === "user") return [];
  const keys: string[] = [];
  if (u.role === "owner") return ["staff"];
  if (u.role === "staff") keys.push(u.title === "creator-manager" ? "creatorManager" : u.permissions.includes("discord.moderate") ? "moderator" : "staff");
  const up = u.permissions.filter((p) => p.startsWith("upload."));
  const audio = up.filter((p) => p === "upload.music" || p === "upload.sfx" || p === "upload.voice-line");
  if (up.length && u.plan === "paid") keys.push("paidCreator");
  else if (up.length > audio.length) keys.push("volunteerCreator");
  if (audio.length) keys.push("audioCreator");
  keys.push(...up.filter((p) => p.startsWith("upload.pack.")).map((p) => `c:${p.slice(12)}`));
  return keys;
}

const idsFor = (t: TeamSettings, keys: string[]) => keys.map((k) => t.roles[k]).filter(Boolean);
const managedIds = (t: TeamSettings) => idsFor(t, syncedTeamKeys);
export const teamReady = (t: TeamSettings) => Boolean(t.access && t.guildId && t.roles.staff);
const manualNames = (t: TeamSettings, have: string[]) => teamRoles.filter((r) => r.manual && have.includes(t.roles[r.key])).map((r) => `@${r.name}`);

export type TeamOutcome = { team: "in" | "away"; keys: string[]; notes: string[]; calls: number };

/** Ek member ko team server pe theek karo. Notes = #bot-logs ki lines */
export async function syncTeamMember(env: DiscordEnv, t: TeamSettings, u: TeamPerson & { name: string; discordId: string }): Promise<TeamOutcome> {
  const path = `/guilds/${t.guildId}/members/${u.discordId}`;
  const keys = teamKeys(u);
  let member: { roles: string[] };
  try {
    member = await discordApi<{ roles: string[] }>(env, "GET", path);
  } catch (e) {
    if (e instanceof DiscordError && e.status === 404) return { team: "away", keys: [], notes: [], calls: 1 };
    throw e;
  }
  const next = nextRoles(member.roles, idsFor(t, keys), managedIds(t));
  if (next) await discordApi(env, "PATCH", path, { roles: next }, "L4Packs: access from the website");
  let calls = next ? 2 : 1;
  const notes: string[] = [];
  if (!keys.length) {
    const byHand = manualNames(t, member.roles);
    // Haath se diya role bot nahi hata sakta: management ko batao, nikalo bhi nahi
    if (byHand.length) {
      if (next) notes.push(`**${u.name}** has no access on the website anymore but still has ${byHand.join(", ")}, given by hand. Remove it in Discord.`);
    } else if (t.kick) {
      calls++;
      await discordApi(env, "DELETE", path, undefined, "L4Packs: no longer on the website team");
      return { team: "away", keys: [], notes: [`**${u.name}** was removed from this server: no longer on the website team.`], calls };
    } else if (next) notes.push(`**${u.name}** lost access: no longer on the website team.`);
  }
  return { team: "in", keys: keys.filter((k) => t.roles[k]), notes, calls };
}

/** Member ne "Join the team server" dabaya aur Discord pe haan ki: roles ke saath jodo. false = pehle se tha */
export async function joinTeam(env: DiscordEnv, t: TeamSettings, u: TeamPerson & { discordId: string }, accessToken: string) {
  const made = await discordApi<unknown>(env, "PUT", `/guilds/${t.guildId}/members/${u.discordId}`, { access_token: accessToken, roles: idsFor(t, teamKeys(u)) }, "L4Packs: joined from the website");
  return Boolean(made);
}

/** Bot ka chhota log (#bot-logs). Kabhi fail hoke kaam nahi rokta */
export async function teamLog(env: DiscordEnv, t: TeamSettings, lines: string[]) {
  const channel = t.channels["bot-logs"];
  if (!lines.length || !t.posts || !channel) return;
  await discordApi(env, "POST", `/channels/${channel}/messages`, { embeds: [{ color: DARK, description: lines.join("\n").slice(0, 4000), timestamp: new Date().toISOString() }], allowed_mentions: { parse: [] } }).catch((e) =>
    console.error("[discord] team log", e instanceof Error ? e.message : e),
  );
}

type Member = { user: { id: string; username: string; bot?: boolean }; roles: string[] };
export const TEAM_USER_SQL = `SELECT u.id, u.name, u.role, u.permissions, u.status, u.suspended_until AS suspendedUntil, u.discord_title AS title, u.creator_plan AS plan,
    a.account_id AS discordId, m.team, m.sync FROM users u JOIN accounts a ON a.user_id = u.id AND a.provider_id = 'discord' LEFT JOIN discord_members m ON m.user_id = u.id`;

/**
 * Cron: team server ki poori list ek call mein, website se milao. Jo farak ho woh queue mein (kisi ne haath se role badla,
 * suspension khatam hua, khud invite se aaya). Bina website account wale ke paas hamara role ho toh hata do.
 * Developer Portal ka "Server Members Intent" chahiye (on hai).
 */
export async function reconcileTeam(env: Env, t: TeamSettings, toPerson: (row: Record<string, unknown>) => TeamPerson) {
  if (!teamReady(t)) return;
  const db = env.DB;
  const list = (await discordApi<Member[]>(env, "GET", `/guilds/${t.guildId}/members?limit=1000`)).filter((m) => !m.user.bot);
  const byDiscord = new Map(list.map((m) => [m.user.id, m]));
  const { results } = await db
    .prepare(`${TEAM_USER_SQL} WHERE a.account_id IN (SELECT value FROM json_each(?1)) OR m.team = 'in'`)
    .bind(JSON.stringify([...byDiscord.keys()]))
    .all<Record<string, unknown> & { id: string; discordId: string; team: string | null }>();
  const managed = managedIds(t);
  const fix: string[] = [], here: string[] = [], left: string[] = [];
  for (const u of results) {
    const m = byDiscord.get(u.discordId);
    byDiscord.delete(u.discordId);
    if (!m) {
      left.push(u.id);
      continue;
    }
    if (u.team !== "in") here.push(u.id);
    const keys = teamKeys(toPerson(u));
    if (nextRoles(m.roles, idsFor(t, keys), managed) || (!keys.length && t.kick && !manualNames(t, m.roles).length)) fix.push(u.id);
  }
  const mark = (ids: string[], sql: string) => (ids.length ? [db.prepare(sql).bind(JSON.stringify(ids))] : []);
  const IN = "(SELECT value FROM json_each(?1))";
  const work = [
    ...mark(here, `INSERT INTO discord_members (user_id, team) SELECT value, 'in' FROM json_each(?1) WHERE true ON CONFLICT (user_id) DO UPDATE SET team = 'in'`),
    ...mark(left, `UPDATE discord_members SET team = 'away', team_roles = '[]' WHERE user_id IN ${IN}`),
    // 'failed' ko nahi chhedte: 5 baar fail ho chuka, admin page pe Retry
    ...mark(fix, `UPDATE discord_members SET sync = 'pending', attempts = 0, error = NULL, next_try = CURRENT_TIMESTAMP, claim = NULL, updated_at = CURRENT_TIMESTAMP WHERE sync IN ('done', 'away') AND user_id IN ${IN}`),
  ];
  if (work.length) await db.batch(work);

  const notes: string[] = [];
  for (const m of [...byDiscord.values()].filter((x) => x.roles.some((r) => managed.includes(r))).slice(0, 3)) {
    await discordApi(env, "PATCH", `/guilds/${t.guildId}/members/${m.user.id}`, { roles: m.roles.filter((r) => !managed.includes(r)) }, "L4Packs: no website account");
    notes.push(`Removed team roles from **${m.user.username}**: no L4Packs website account with this Discord. Roles come from the website.`);
  }
  await teamLog(env, t, notes);
}

/* ---------------- Bot ke posts ---------------- */

const kindNames: Record<string, string> = { packs: "Packs", music: "Music", sfx: "SFX", "voice-line": "Voice lines", picture: "Pictures", overlay: "Overlays", tutorial: "Tutorials", moderator: "Moderator" };
const kitPage: Record<string, string> = { music: "music", sfx: "sfx", "voice-line": "voice-lines", picture: "pictures", overlay: "overlays", tutorial: "tutorials" };
const esc = (s: string) => s.replace(/([*_`~|[\]<>\\])/g, "\\$1").slice(0, 120);

/** Naye applications + live hue uploads (2 calls tak). Likhne se pehle cursor: do run saath chalein toh ek hi post */
export async function postTeamFeeds(env: Env, t: TeamSettings) {
  if (!t.posts || !t.guildId) return;
  const db = env.DB;
  const send = (key: string, body: unknown) => discordApi(env, "POST", `/channels/${t.channels[key]}/messages`, body).catch((e) => console.error("[discord] team post", key, e instanceof Error ? e.message : e));
  const [apps, live] = await db.batch([
    db.prepare("SELECT a.id, a.kind, u.name FROM creator_applications a JOIN users u ON u.id = a.user_id WHERE a.id > ?1 ORDER BY a.id LIMIT 10").bind(t.appCursor),
    // 5 second purane tak: usi second mein abhi likhe ja rahe rows chhoot na jaayein
    db
      .prepare(
        `SELECT * FROM (
           SELECT 'pack' AS source, p.id, s.title, c.name AS who, p.type AS kind, p.credit, datetime(p.published_at) AS at FROM packs p JOIN sources s ON s.id = p.source_id LEFT JOIN characters c ON c.id = p.character_id
             WHERE p.status = 'published' AND p.deleted_at IS NULL AND p.uploaded_by IS NOT NULL
           UNION ALL
           SELECT 'kit', r.id, r.title, NULL, r.kind, r.credit, datetime(r.published_at) FROM resources r WHERE r.status = 'published' AND r.deleted_at IS NULL AND r.uploaded_by IS NOT NULL
         ) WHERE at > ?1 AND at < datetime('now', '-5 seconds') ORDER BY at LIMIT 60`,
      )
      .bind(t.liveCursor),
  ]);
  const a = apps.results as { id: number; kind: string; name: string }[];
  if (a.length && t.channels.applications && (await moveCursor(db, "appCursor", t.appCursor, a[a.length - 1].id)))
    await send("applications", {
      embeds: [brand({ title: a.length === 1 ? "New application" : `${a.length} new applications`, description: a.map((x) => `**${esc(x.name)}** · ${kindNames[x.kind] ?? x.kind}`).join("\n") })],
      components: buttons(linkButton("Open applications", `${SITE}/admin/applications`)),
      allowed_mentions: { parse: [] },
    });
  let l = live.results as { source: string; id: number; title: string; who: string | null; kind: string; credit: string | null; at: string }[];
  // Had pe kata: aakhri second adhoora ho sakta hai, use agli baar
  if (l.length === 60 && l[0].at !== l[59].at) l = l.filter((x) => x.at !== l[59].at);
  if (l.length && t.channels["upload-confirmations"] && (await moveCursor(db, "liveCursor", t.liveCursor, l[l.length - 1].at))) {
    const lines = l.slice(0, 20).map((x) => {
      const name = esc(x.who ? `${x.who} · ${x.title}` : x.title || kindNames[x.kind] || "Upload");
      const url = x.source === "pack" ? packUrl(x.id) : `${SITE}/${kitPage[x.kind] ?? "resources"}`;
      return `[${name}](${url})\n-# ${x.source === "pack" ? (isPackType(x.kind) ? typeLabel[x.kind] : x.kind) : (kindNames[x.kind] ?? x.kind)}${x.credit ? ` by ${esc(x.credit)}` : ""}`;
    });
    if (l.length > 20) lines.push(`and ${l.length - 20} more`);
    await send("upload-confirmations", { embeds: [brand({ title: l.length === 1 ? "An upload is live" : `${l.length} uploads are live`, description: lines.join("\n").slice(0, 4000) })], allowed_mentions: { parse: [] } });
  }
}

/* ---------------- Panels ---------------- */

export const defaultTeamRules = [
  "What is shared here stays here: no screenshots, files or links outside the team.",
  "Upload only through the website. Never post pack files here.",
  "No watermarks, no burned-in subtitles, no re-uploads of other people's packs.",
  "Take a pack only if it is free or assigned to you, and say so if you can't finish it.",
  "Pay and personal details are private. Ask management in a private message, never in a channel.",
  "Be respectful. Help newer creators.",
];

export function teamPanel(key: TeamPanel, t: Pick<TeamSettings, "rules" | "channels">) {
  const at = (k: string) => (t.channels[k] ? `<#${t.channels[k]}>` : `#${k}`);
  if (key === "guide") return uploadGuide();
  if (key === "rules") {
    const list = t.rules.split("\n").map((x) => x.trim()).filter(Boolean);
    return { embeds: [brand({ title: "Team rules", description: (list.length ? list : defaultTeamRules).map((r, i) => `**${i + 1}.** ${r}`).join("\n\n").slice(0, 4000) })], allowed_mentions: { parse: [] } };
  }
  return {
    embeds: [
      brand({
        title: "L4Packs Team",
        description: [
          "The private server for L4 creators, staff and management.",
          "",
          `**Start here:** ${at("team-rules")} and ${at("upload-guide")}`,
          `**Work:** ${at("pack-assignments")} shows who cuts what, ${at("upload-confirmations")} shows what went live`,
          `**Talk:** ${at("general")}, ${at("creator-chat")} and ${at("audio-chat")}`,
          "",
          "Your roles come from your account on l4packs.com and update by themselves. If something is wrong, ask management: roles can't be changed here.",
        ].join("\n"),
      }),
    ],
    components: buttons(linkButton("Open the creator panel", `${SITE}/admin`), linkButton("L4Packs", SITE)),
    allowed_mentions: { parse: [] },
  };
}

/* ---------------- Setup + halat (Admin → Discord → Team server) ---------------- */

const botRoleOf = (env: DiscordEnv, roles: DRole[]) => roles.find((r) => r.tags?.bot_id === env.DISCORD_CLIENT_ID);
const below = (bot: DRole | undefined, r: DRole) => !bot || r.position < bot.position || (r.position === bot.position && BigInt(r.id) > BigInt(bot.id));

/** Jo nahi hai woh banao, jinki permissions alag hain unhe theek karo. Calls khatam = done false, dobara dabao */
export async function setupTeam(env: DiscordEnv & { DISCORD_CLIENT_ID: string }, t: TeamSettings & { guildId: string }) {
  const b = new Budget(env);
  const g = t.guildId;
  const [roles, channels] = await Promise.all([b.call<DRole[]>("GET", `/guilds/${g}/roles`), b.call<DChannel[]>("GET", `/guilds/${g}/channels`)]);
  const reason = "L4Packs: team server setup from the admin panel";
  const out = { roles: { ...t.roles }, channels: { ...t.channels }, created: [] as string[], updated: [] as string[], done: false };
  const bot = botRoleOf(env, roles);
  try {
    let made = false;
    for (const r of teamRoles) {
      const have = roles.find((x) => x.id === t.roles[r.key]) ?? roles.find((x) => !x.managed && x.id !== g && x.name.toLowerCase() === r.name.toLowerCase());
      if (have) {
        out.roles[r.key] = have.id;
        continue;
      }
      // Role ki apni koi permission nahi: channels ki permission hi sab batati hai
      out.roles[r.key] = (await b.call<DRole>("POST", `/guilds/${g}/roles`, { name: r.name, color: r.color, hoist: r.hoist, mentionable: false, permissions: "0" }, reason)).id;
      out.created.push(`@${r.name}`);
      made = true;
    }
    if (made && bot) {
      const ours = teamRoles.filter((r) => !r.manual).map((r) => out.roles[r.key]).filter((id) => {
        const have = roles.find((x) => x.id === id);
        return !have || below(bot, have);
      });
      await b.call("PATCH", `/guilds/${g}/roles`, ours.map((id, i) => ({ id, position: Math.max(1, bot.position - 1 - i) })), reason);
    }

    let newChannels = false;
    for (const c of teamChannels) {
      const type = c.parent ? CHANNEL_TEXT : CHANNEL_CATEGORY;
      const parentId = c.parent ? out.channels[c.parent] : undefined;
      const perms = teamOverwrites(c.access, g, env.DISCORD_CLIENT_ID, out.roles);
      const have = channels.find((x) => x.id === t.channels[c.key] && x.type === type) ?? channels.find((x) => x.type === type && bareName(x.name) === bareName(c.name) && (!c.parent || x.parent_id === parentId));
      if (have) {
        out.channels[c.key] = have.id;
        if (!sameOverwrites(have.permission_overwrites, perms)) {
          await b.call("PATCH", `/channels/${have.id}`, { permission_overwrites: perms }, reason);
          out.updated.push(c.parent ? `#${c.name}` : c.name);
        }
        continue;
      }
      out.channels[c.key] = (await b.call<DChannel>("POST", `/guilds/${g}/channels`, { name: c.name, type, ...(c.parent && { topic: c.text, parent_id: parentId }), permission_overwrites: perms }, reason)).id;
      out.created.push(c.parent ? `#${c.name}` : c.name);
      newChannels = true;
    }
    if (newChannels) {
      const n = new Map<string, number>();
      const positions = teamChannels.map((c) => {
        const i = n.get(c.parent ?? "") ?? 0;
        n.set(c.parent ?? "", i + 1);
        return { id: out.channels[c.key], position: i };
      });
      await b.call("PATCH", `/guilds/${g}/channels`, positions, reason);
    }
    out.done = true;
  } catch (e) {
    if (!(e instanceof OutOfCalls)) {
      // Jo ban chuka uski ids kho na jaayein: kuch bana ho toh save hone do, warna asli error dikhao
      if (!out.created.length && !out.updated.length) throw e;
      console.error("[discord] team setup", e instanceof Error ? e.message : e);
    }
  }
  return out;
}

export async function teamStatus(env: DiscordEnv, t: TeamSettings & { guildId: string }) {
  const [guild, roles, channels] = await Promise.all([
    discordApi<DGuild>(env, "GET", `/guilds/${t.guildId}?with_counts=true`),
    discordApi<DRole[]>(env, "GET", `/guilds/${t.guildId}/roles`),
    discordApi<DChannel[]>(env, "GET", `/guilds/${t.guildId}/channels`),
  ]);
  const bot = botRoleOf(env, roles);
  const ours = Object.values(t.channels);
  const hidden = (c: DChannel) => (BigInt(c.permission_overwrites?.find((o) => o.id === t.guildId)?.deny ?? "0") & P.VIEW_CHANNEL) !== ZERO;
  const base = BigInt(roles.find((r) => r.id === t.guildId)?.permissions ?? "0");
  return {
    guild,
    missingPermissions: Boolean(bot) && (botPermissions(roles, env.DISCORD_CLIENT_ID) & TEAM_BOT) !== TEAM_BOT,
    roles: teamRoles.map((r) => {
      const have = roles.find((x) => x.id === t.roles[r.key]);
      return { ...r, manual: Boolean(r.manual), name: have?.name ?? r.name, exists: Boolean(have), belowBot: have ? below(bot, have) : true };
    }),
    channels: teamChannels.map((c) => {
      const have = channels.find((x) => x.id === t.channels[c.key]);
      const right = have && sameOverwrites(have.permission_overwrites, teamOverwrites(c.access, t.guildId, env.DISCORD_CLIENT_ID ?? "", t.roles));
      return { ...c, name: have?.name ?? c.name, exists: Boolean(have), changed: Boolean(have) && !right };
    }),
    // Server ke apne channels (Discord ka default #general…) jo bina role ke bhi dikhte hain
    open: (base & P.VIEW_CHANNEL) === ZERO ? [] : channels.filter((c) => c.type !== CHANNEL_CATEGORY && !ours.includes(c.id) && !hidden(c)).map((c) => c.name),
  };
}
