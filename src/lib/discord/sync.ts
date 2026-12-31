// Discord D2 ka kaam: login pe server join, website ke roles → Discord roles, naye packs ka #new-scenepacks post.
// Next import nahi: worker.ts (cron + bot buttons) aur Next (login, admin actions) dono yahi chalate hain.
//
// Kab chalta hai:
// - Login (auth.ts): join + us member ke roles turant
// - Admin ka koi bhi action (runAction → waitUntil): queue ke pehle kuch member + naye packs
// - Har 10 min cron (worker.ts): queue + retry + naye packs
// - Member bot ka koi bhi button / form dabaye aur hum use "server mein nahi" maan rahe the (syncIfAway)
// - Cron: server ke naye members (reconcileMembers, "Server Members Intent" chahiye) → roles bina kuch dabaye
// Workers Free: ek request mein max 50 bahar ki calls. Ek member = 2 calls (padho + badlo), isliye ek run mein 12 tak
// (D4 ke DM bhi isi run mein, runDiscordJobs dekho).

import { botReady, discordApi, DiscordError, type DiscordEnv } from "./api";
import { managedRoleIds, nextRoles, roleIdFor, wantedKeys, type WantedKey } from "./roles";
import { parseDiscordSettings, type DiscordSettings } from "./settings";
import { toAccess } from "../permissions";
import { packKindLabel } from "../pack-meta";
import { castName } from "../pack-rules";
import { avatarUrl, saveAvatars, type DiscordPerson } from "./avatar";
import { imageUrl, packUrl, SITE, sourceUrl } from "./links";
import { processDmQueue } from "./notify";
import { syncRequestForum } from "./forum";
import { brand } from "./brand";
import { refreshTrapExemptions } from "./setup";
import { PREMIUM_SQL } from "../premium-rules";
import { joinTeam, postTeamFeeds, readTeam, reconcileTeam, syncTeamMember, teamKeys, teamLog, teamReady, type TeamOutcome, type TeamSettings } from "./team";

export type SyncEnv = DiscordEnv & { DB: D1Database };

/** Itni baar fail → 'failed' (admin panel pe "Retry"). Beech ka intezaar minutes mein */
const MAX_TRIES = 5;
const BACKOFF = [10, 60, 360, 1440];

export async function readDiscordSettings(db: D1Database): Promise<DiscordSettings> {
  const row = await db.prepare("SELECT value FROM settings WHERE key = 'discord'").first<{ value: string }>();
  try {
    return parseDiscordSettings(row ? JSON.parse(row.value) : null);
  } catch {
    return parseDiscordSettings(null);
  }
}

/**
 * Is member ke roles dobara theek karo (role / permission / ban badla). Kisi bhi db.batch mein jodo.
 * Discord ka setup na ho tab bhi row banti hai: baad mein role sync chalu ho toh sab sahi.
 */
export const queueSync = (db: D1Database, userId: string) =>
  db
    .prepare(
      `INSERT INTO discord_members (user_id) VALUES (?1)
       ON CONFLICT (user_id) DO UPDATE SET sync = 'pending', attempts = 0, error = NULL, next_try = CURRENT_TIMESTAMP, claim = NULL, updated_at = CURRENT_TIMESTAMP`,
    )
    .bind(userId);

type UserRow = { id: string; name: string; role: string; permissions: string; status: string; suspendedUntil: string | null; title: string; plan: string; premium: number; discordId: string | null; team: "in" | "away" | null; teamAsked: number };

const USER_SQL = `SELECT u.id, u.name, u.role, u.permissions, u.status, u.suspended_until AS suspendedUntil, u.discord_title AS title, u.creator_plan AS plan, ${PREMIUM_SQL("u.id")} AS premium,
    a.account_id AS discordId, dm.team, coalesce(dm.team_asked_at > datetime('now', '-15 minutes'), 0) AS teamAsked
  FROM users u LEFT JOIN accounts a ON a.user_id = u.id AND a.provider_id = 'discord' LEFT JOIN discord_members dm ON dm.user_id = u.id`;

const teamPerson = (u: UserRow) => ({ ...toAccess(u), title: u.title, plan: u.plan });

function wantedFor(u: UserRow, s: DiscordSettings) {
  const keys = wantedKeys({ ...toAccess(u), title: u.title, plan: u.plan, premium: u.premium === 1 });
  const ids = keys.map((k) => roleIdFor(k, s)).filter((x): x is string => Boolean(x));
  // Sirf woh keys jinka role server mein bana hai (admin page yahi dikhata hai)
  return { keys: keys.filter((k) => roleIdFor(k, s)), ids };
}

type Outcome = ({ state: "done"; keys: WantedKey[] } | { state: "away" }) & { calls: number; team?: TeamOutcome };

/** Team server ho gaya par public pe gadbad: team ki log lines saath mein */
class HalfDone extends Error {
  constructor(
    message: string,
    readonly notes: string[],
  ) {
    super(message);
  }
}

/**
 * Ek member, dono server. Team server tabhi dekho jab access hai (ya tha): aam member pe extra call nahi.
 * Team pehle, aur public se alag: public pe role order galat ho tab bhi private server ka access turant hatna chahiye.
 */
async function applyBoth(env: SyncEnv, s: DiscordSettings, t: TeamSettings, u: UserRow): Promise<Outcome> {
  if (!u.discordId || !teamReady(t) || !(u.team === "in" || teamKeys(teamPerson(u)).length)) return applyRoles(env, s, u);
  let team: TeamOutcome | null = null;
  let problem = "";
  try {
    team = await syncTeamMember(env, t, { ...teamPerson(u), name: u.name, discordId: u.discordId });
  } catch (e) {
    problem = `Team server: ${errorText(e)}`;
  }
  try {
    const out = await applyRoles(env, s, u);
    if (team) return { ...out, calls: out.calls + team.calls, team };
  } catch (e) {
    problem = [problem, errorText(e)].filter(Boolean).join(" · ").slice(0, 300);
  }
  throw new HalfDone(problem, team?.notes ?? []);
}

/** Ek member: Discord se uske roles padho, hamare wale theek karo. 404 = server mein nahi */
async function applyRoles(env: SyncEnv, s: DiscordSettings, u: UserRow): Promise<Outcome> {
  if (!u.discordId) return { state: "away", calls: 0 };
  const { keys, ids } = wantedFor(u, s);
  let member: { roles: string[] };
  try {
    member = await discordApi<{ roles: string[] }>(env, "GET", `/guilds/${s.guildId}/members/${u.discordId}`);
  } catch (e) {
    if (e instanceof DiscordError && e.status === 404) return { state: "away", calls: 1 };
    throw e;
  }
  const next = nextRoles(member.roles, ids, managedRoleIds(s));
  if (next) await discordApi(env, "PATCH", `/guilds/${s.guildId}/members/${u.discordId}`, { roles: next }, "L4Packs: roles from the website");
  return { state: "done", keys, calls: next ? 2 : 1 };
}

const errorText = (e: unknown) => {
  if (e instanceof DiscordError) {
    if (e.code === 50013 || e.code === 50001) return "Missing permission: move the L4Packs role above the roles it gives.";
    return `Discord ${e.status}: ${e.message}`.slice(0, 300);
  }
  return (e instanceof Error ? e.message : String(e)).slice(0, 300);
};

/** Result likho, par sirf agar beech mein kisi ne row dobara queue nahi ki (claim wahi hai) */
async function saveOutcome(db: D1Database, userId: string, claim: string, attempts: number, r: Outcome | { state: "error"; error: string }) {
  if (r.state === "error") {
    const tries = attempts + 1;
    const failed = tries >= MAX_TRIES;
    const wait = BACKOFF[Math.min(tries - 1, BACKOFF.length - 1)];
    await db
      .prepare(
        `UPDATE discord_members SET sync = ?3, attempts = ?4, error = ?5, next_try = datetime('now', ?6), claim = NULL, updated_at = CURRENT_TIMESTAMP
         WHERE user_id = ?1 AND claim = ?2`,
      )
      .bind(userId, claim, failed ? "failed" : "pending", tries, r.error, `+${wait} minutes`)
      .run();
    return;
  }
  await db
    .prepare(
      `UPDATE discord_members SET sync = ?3, attempts = 0, error = NULL, roles = ?4, synced_at = CASE WHEN ?3 = 'done' THEN CURRENT_TIMESTAMP ELSE synced_at END,
              -- Team server mein kabhi tha hi nahi toh NULL rehta hai ('away' = tha, ab nahi)
              team = CASE WHEN ?5 = 'away' AND team IS NULL THEN NULL ELSE coalesce(?5, team) END, team_roles = coalesce(?6, team_roles),
              claim = NULL, updated_at = CURRENT_TIMESTAMP
       WHERE user_id = ?1 AND claim = ?2`,
    )
    .bind(userId, claim, r.state, JSON.stringify(r.state === "done" ? r.keys : []), r.team?.team ?? null, r.team ? JSON.stringify(r.team.keys) : null)
    .run();
}

const canSync = (env: SyncEnv, s: DiscordSettings) => s.roleSync && Boolean(s.guildId) && botReady(env);

/**
 * Queue ke members (pending + waqt aa gaya). `only`: sirf yeh member (login, "Get my roles"), waqt dekhe bina.
 * Do run saath chalein toh claim ki wajah se ek member ek hi run karta hai.
 */
export async function processSyncQueue(env: SyncEnv, s: DiscordSettings, { limit = 15, only }: { limit?: number; only?: string } = {}) {
  if (!canSync(env, s)) return { done: 0, away: 0, errors: 0 };
  const db = env.DB;
  const claim = crypto.randomUUID();
  // Pehle claim: 5 min tak koi aur run ise nahi uthata (run beech mein mar jaaye toh 5 min baad dobara)
  const claimed = only
    ? await db
        .prepare(
          `UPDATE discord_members SET claim = ?1, next_try = datetime('now', '+5 minutes')
           WHERE user_id = ?2 AND sync IN ('pending', 'away', 'done') RETURNING user_id AS id, attempts`,
        )
        .bind(claim, only)
        .all<{ id: string; attempts: number }>()
    : await db
        .prepare(
          `UPDATE discord_members SET claim = ?1, next_try = datetime('now', '+5 minutes')
           WHERE user_id IN (SELECT user_id FROM discord_members WHERE sync = 'pending' AND next_try <= CURRENT_TIMESTAMP ORDER BY next_try LIMIT ?2)
           RETURNING user_id AS id, attempts`,
        )
        .bind(claim, limit)
        .all<{ id: string; attempts: number }>();
  const rows = claimed.results;
  if (!rows.length) return { done: 0, away: 0, errors: 0 };

  const users = await db
    .prepare(`${USER_SQL} WHERE u.id IN (SELECT value FROM json_each(?1))`)
    .bind(JSON.stringify(rows.map((r) => r.id)))
    .all<UserRow>();
  const byId = new Map(users.results.map((u) => [u.id, u]));
  const count = { done: 0, away: 0, errors: 0 };
  const t = await readTeam(db);
  const notes: string[] = [];
  // Team wale member 2 ki jagah 5 calls tak le sakte hain: hissa khatam toh baaki agle run mein
  let calls = rows.length * 2;
  for (const r of rows) {
    if (calls <= 0) {
      await db.prepare("UPDATE discord_members SET claim = NULL, next_try = CURRENT_TIMESTAMP WHERE user_id = ?1 AND claim = ?2").bind(r.id, claim).run();
      continue;
    }
    const u = byId.get(r.id);
    let out: Outcome | { state: "error"; error: string };
    try {
      out = u ? await applyBoth(env, s, t, u) : { state: "away", calls: 0 };
      calls -= out.calls;
      notes.push(...(out.team?.notes ?? []));
    } catch (e) {
      calls -= e instanceof HalfDone ? 5 : 2;
      if (e instanceof HalfDone) notes.push(...e.notes);
      console.error("[discord] role sync", r.id, errorText(e));
      out = { state: "error", error: errorText(e) };
      if (r.attempts + 1 >= MAX_TRIES) notes.push(`Couldn't update the roles of **${u?.name ?? r.id}** after ${MAX_TRIES} tries: ${errorText(e)}`);
    }
    await saveOutcome(db, r.id, claim, r.attempts, out);
    if (out.state === "done") count.done++;
    else if (out.state === "away") count.away++;
    else count.errors++;
  }
  await teamLog(env, t, notes);
  return count;
}

/** Ek member ke roles abhi (login, "Get my roles"). Row na ho toh bana ke */
export async function syncNow(env: SyncEnv, s: DiscordSettings, userId: string) {
  await queueSync(env.DB, userId).run();
  await processSyncQueue(env, s, { only: userId });
  return env.DB.prepare("SELECT sync, roles, error FROM discord_members WHERE user_id = ?1").bind(userId).first<{ sync: string; roles: string; error: string | null }>();
}

/**
 * Bot ka button / form dabane wala member: website account hai, par hum use "server mein nahi" maan rahe the (khud join
 * kiya, gateway nahi toh pata nahi chala). Ab roles de do. Ek D1 read, zyaadatar kuch nahi karta.
 */
export async function syncIfAway(env: SyncEnv, discordId: string) {
  const s = await readDiscordSettings(env.DB);
  if (!canSync(env, s)) return;
  const row = await env.DB.prepare(
    `SELECT a.user_id AS id FROM accounts a LEFT JOIN discord_members m ON m.user_id = a.user_id
     WHERE a.provider_id = 'discord' AND a.account_id = ?1 AND (m.user_id IS NULL OR m.sync = 'away')`,
  )
    .bind(discordId)
    .first<{ id: string }>();
  if (row) await syncNow(env, s, row.id);
}

/**
 * Cron: server ki member list (1000 ek call, 2 calls tak) → jo "away" the par ab server mein hain, unhe queue.
 * Isi list se badli hui profile photos bhi site pe (koi extra call nahi).
 * Developer Portal → Bot → "Server Members Intent" on hona chahiye, warna Discord mana karta hai (tab chup).
 */
export async function reconcileMembers(env: SyncEnv, s: DiscordSettings) {
  if (!canSync(env, s)) return 0;
  const ids: string[] = [];
  const photos: [string, string][] = [];
  let after = "0";
  try {
    for (let page = 0; page < 2; page++) {
      const list = await discordApi<{ user: DiscordPerson }[]>(env, "GET", `/guilds/${s.guildId}/members?limit=1000&after=${after}`);
      ids.push(...list.map((m) => m.user.id));
      photos.push(...list.map((m): [string, string] => [m.user.id, avatarUrl(m.user)]));
      if (list.length < 1000) break;
      after = list[list.length - 1].user.id;
    }
  } catch (e) {
    if (!(e instanceof DiscordError && (e.status === 403 || e.code === 50001))) console.error("[discord] member list", errorText(e));
    return 0;
  }
  if (!ids.length) return 0;
  await saveAvatars(env.DB, photos).catch((e) => console.error("[discord] photos", errorText(e)));
  const moved = await env.DB.prepare(
    `UPDATE discord_members SET sync = 'pending', attempts = 0, error = NULL, next_try = CURRENT_TIMESTAMP, claim = NULL, updated_at = CURRENT_TIMESTAMP
     WHERE sync = 'away' AND user_id IN (SELECT user_id FROM accounts WHERE provider_id = 'discord' AND account_id IN (SELECT value FROM json_each(?1)))`,
  )
    .bind(JSON.stringify(ids))
    .run();
  return moved.meta.changes;
}

/**
 * Premium khatam ya shuru hua par kisi event ne nahi bataya (gift ki date nikli, Patreon ka valid_until nikla): jinke
 * L4 Premium role aur Premium mein farq hai unhe queue. Cron se ghante mein ek baar, bahar ki koi call nahi.
 */
export async function queuePremiumRoles(db: D1Database) {
  const wants = `(${PREMIUM_SQL("u.id")} AND (u.status = 'active' OR (u.status = 'suspended' AND u.suspended_until <= strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))))`;
  await db
    .prepare(
      `UPDATE discord_members SET sync = 'pending', attempts = 0, error = NULL, next_try = CURRENT_TIMESTAMP, claim = NULL, updated_at = CURRENT_TIMESTAMP
       WHERE sync = 'done' AND user_id IN (
         SELECT m.user_id FROM discord_members m JOIN users u ON u.id = m.user_id
         WHERE m.sync = 'done' AND ((instr(m.roles, '"premium"') > 0) <> coalesce(${wants}, 0)
           -- Suspension ka waqt khatam: roles wapas
           OR (m.roles = '[]' AND u.status = 'suspended' AND u.suspended_until <= strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))))`,
    )
    .run();
}

/**
 * Login ke baad (auth.ts): member ne "join the server" chuna tha (token mein guilds.join) toh server mein jodo, roles ke saath.
 * Pehle se member hai = Discord kuch nahi badalta, tab roles alag se. Token mein guilds.join nahi = sirf roles.
 */
export async function afterLogin(env: SyncEnv, userId: string, accessToken: string | null) {
  const s = await readDiscordSettings(env.DB);
  if (!s.guildId || !botReady(env)) return;
  const u = await env.DB.prepare(`${USER_SQL} WHERE u.id = ?1`).bind(userId).first<UserRow>();
  if (!u?.discordId) return;

  // "Join the team server" dabaya tha: is login se sirf wahi join (public server ki marzi alag tick hai)
  const wantsTeam = u.teamAsked === 1 && accessToken;
  if (wantsTeam) {
    await env.DB.prepare("UPDATE discord_members SET team_asked_at = NULL WHERE user_id = ?1").bind(userId).run();
    const t = await readTeam(env.DB);
    if (teamReady(t) && teamKeys(teamPerson(u)).length) {
      try {
        const made = await joinTeam(env, t, { ...teamPerson(u), discordId: u.discordId }, accessToken);
        await env.DB.prepare("UPDATE discord_members SET team = 'in', team_joined_at = coalesce(team_joined_at, CURRENT_TIMESTAMP) WHERE user_id = ?1").bind(userId).run();
        if (made) await teamLog(env, t, [`**${u.name}** joined from the website.`]);
      } catch (e) {
        console.error("[discord] team join", errorText(e));
        await teamLog(env, t, [`**${u.name}** couldn't join: ${errorText(e)}`]);
      }
    }
  }

  if (s.autoJoin && accessToken && !wantsTeam) {
    const { keys, ids } = wantedFor(u, s);
    try {
      const made = await discordApi<{ roles?: string[] } | undefined>(
        env,
        "PUT",
        `/guilds/${s.guildId}/members/${u.discordId}`,
        { access_token: accessToken, ...(s.roleSync && { roles: ids }) },
        "L4Packs: joined from the website",
      );
      // 201 = naya member (body milti hai), 204 = pehle se tha
      if (made) {
        await env.DB.prepare(
          `INSERT INTO discord_members (user_id, sync, roles, joined_at, synced_at) VALUES (?1, ?2, ?3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
           ON CONFLICT (user_id) DO UPDATE SET sync = excluded.sync, roles = excluded.roles, attempts = 0, error = NULL, claim = NULL,
             joined_at = CURRENT_TIMESTAMP, synced_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP`,
        )
          .bind(userId, s.roleSync ? "done" : "pending", JSON.stringify(s.roleSync ? keys : []))
          .run();
        return;
      }
    } catch (e) {
      // 403 = token mein guilds.join nahi (member ne checkbox hataya) ya ban hai server se: roles wala rasta
      if (!(e instanceof DiscordError && (e.status === 403 || e.status === 401))) console.error("[discord] join", errorText(e));
    }
  }
  if (s.roleSync) await syncNow(env, s, userId);
}

// ---------- #new-scenepacks (client, 29 Dec: har naye pack ka post) ----------
type NewPack = { id: number; title: string | null; type: "scenepack" | "clippack" | "intro"; spType: "normal" | "parallel" | "custom" | null; custom: string | null; quality: string; season: string | null; names: string; state: string | null; attempts: number | null };
type PackTitle = { id: number; slug: string; title: string; poster: string | null; backdrop: string | null; packs: number; characters: number; names: string };

/** Site pe dikhne wala pack: title bhi live ho */
const PACK_LISTED = "p.status = 'published' AND p.deleted_at IS NULL AND s.published = 1 AND s.pending = 0";
/** Abhi tak post nahi hua, ya fail ho ke 10 min ho gaye */
const PACK_WAITING = `(a.pack_id IS NULL OR (a.status IN ('failed', 'posting') AND a.attempts < ${MAX_TRIES} AND a.updated_at <= datetime('now', '-10 minutes')))`;
/** Pack ke saare characters, JSON mein (main pehle) */
const PACK_NAMES = `(SELECT json_group_array(n) FROM (SELECT c.name AS n FROM characters c WHERE c.id = p.character_id
   UNION ALL SELECT * FROM (SELECT c.name FROM pack_characters e JOIN characters c ON c.id = e.character_id WHERE e.pack_id = p.id ORDER BY e.position)))`;

/** Switch on karte waqt: jo packs pehle se site pe hain unka post nahi jaata */
export const skipListedPacks = (db: D1Database) =>
  db.prepare("INSERT INTO discord_pack_posts (pack_id, status) SELECT p.id, 'skipped' FROM packs p WHERE p.status = 'published' AND p.deleted_at IS NULL ON CONFLICT (pack_id) DO NOTHING");

/** Ek title ke naye packs ka ek message: ping + title, season, quality; phir title ka card link aur poster ke saath */
export function packMessage(t: PackTitle, packs: NewPack[], ping: string | undefined, searchChannel: string | undefined) {
  const url = sourceUrl(t.slug);
  const names = (p: NewPack) => castName(JSON.parse(p.names) as string[]) || t.title;
  const kind = (p: NewPack) => packKindLabel({ type: p.type, scenepackType: p.spType ?? undefined, customType: p.custom ?? undefined });
  const one = packs.length === 1 ? packs[0] : null;
  const unique = (list: (string | null)[]) => [...new Set(list.filter(Boolean))].join(", ");
  const facts = one ? [names(one), one.season, one.quality, kind(one)] : [`${packs.length} new packs`, unique(packs.map((p) => p.season)).slice(0, 80), unique(packs.map((p) => p.quality))];
  const cast = JSON.parse(t.names) as string[];
  const more = t.characters - cast.length;
  const list = packs.slice(0, 10).map((p) => `**[${(p.title ?? `${names(p)} - ${kind(p)}`).slice(0, 90)}](${packUrl(p.id)})** · ${[p.season, p.quality].filter(Boolean).join(" · ")}`);
  if (packs.length > 10) list.push(`and ${packs.length - 10} more`);
  const poster = imageUrl(t.poster, 640) ?? imageUrl(t.backdrop, 640);
  return {
    content: [
      `${ping ? `<@&${ping}> ` : ""}**${t.title}** · ${facts.filter(Boolean).join(" · ")}`,
      `${searchChannel ? `Search in <#${searchChannel}> or ` : ""}[${searchChannel ? "browse here" : "Browse here"}](<${url}>)`,
    ].join("\n"),
    embeds: [
      brand({
        title: `${t.title} Editing Clips & ScenePacks`.slice(0, 250),
        url,
        description: [...list, "", `Explore ${t.packs} ${t.title} ${t.packs === 1 ? "pack" : "packs"}${cast.length ? `, with ${cast.join(", ")}${more > 0 ? ` and ${more} more` : ""}` : ""}.`].join("\n").slice(0, 4000),
        ...(poster && { thumbnail: { url: poster } }),
        timestamp: new Date().toISOString(),
      }),
    ],
    components: [{ type: 1, components: [{ type: 2, style: 5, label: one ? "Get this pack" : "Open on L4Packs", url: one ? packUrl(one.id) : url }] }],
    allowed_mentions: { parse: [], roles: ping ? [ping] : [] },
  };
}

/**
 * Naye packs post karo: ek title = ek message, ek run mein 3 tak. Bulk upload mein 30 packs = 30 ping na ho, isliye title ka
 * aakhri pack 5 min purana hone tak rukte hain (45 min se zyada nahi). `now`: admin ka "Try again", rukna nahi.
 * Pehle rows claim (posting), phir post. Fail → 10 min baad dobara, 5 baar tak.
 */
export async function announceNewPacks(env: SyncEnv, s: DiscordSettings, limit = 3, now = false) {
  const channel = s.channels.newSources;
  if (!s.announce || !s.guildId || !channel || !botReady(env)) return 0;
  const db = env.DB;
  const { results: titles } = await db
    .prepare(
      `SELECT s.id FROM packs p JOIN sources s ON s.id = p.source_id LEFT JOIN discord_pack_posts a ON a.pack_id = p.id
       WHERE ${PACK_LISTED} AND ${PACK_WAITING}
       GROUP BY s.id
       HAVING ?2 = 1 OR max(coalesce(p.published_at, p.created_at)) <= datetime('now', '-5 minutes') OR min(coalesce(p.published_at, p.created_at)) <= datetime('now', '-45 minutes')
       ORDER BY min(p.id) LIMIT ?1`,
    )
    .bind(limit, now ? 1 : 0)
    .all<{ id: number }>();

  let posted = 0;
  for (const { id } of titles) {
    const [packs, info] = await db.batch([
      db
        .prepare(
          `SELECT p.id, p.title, p.type, p.scenepack_type AS spType, p.scenepack_custom AS custom, p.quality, p.season_label AS season, ${PACK_NAMES} AS names, a.status AS state, a.attempts
           FROM packs p JOIN sources s ON s.id = p.source_id LEFT JOIN discord_pack_posts a ON a.pack_id = p.id
           WHERE p.source_id = ?1 AND ${PACK_LISTED} AND ${PACK_WAITING} ORDER BY p.id LIMIT 50`,
        )
        .bind(id),
      db
        .prepare(
          `WITH cast_ AS (SELECT ch.name, ch.sort_order, ch.id FROM characters ch WHERE ch.source_id = ?1 AND EXISTS (SELECT 1 FROM packs p WHERE p.source_id = ?1 AND p.status = 'published' AND p.deleted_at IS NULL
             AND (p.character_id = ch.id OR p.id IN (SELECT pack_id FROM pack_characters WHERE character_id = ch.id))))
           SELECT s.id, s.slug, s.title, s.poster_url AS poster, s.backdrop_url AS backdrop,
             (SELECT count(*) FROM packs p WHERE p.source_id = s.id AND p.status = 'published' AND p.deleted_at IS NULL) AS packs,
             (SELECT count(*) FROM cast_) AS characters,
             (SELECT json_group_array(name) FROM (SELECT name FROM cast_ ORDER BY sort_order, id LIMIT 4)) AS names
           FROM sources s WHERE s.id = ?1`,
        )
        .bind(id),
    ]);
    const title = (info.results as PackTitle[])[0];
    // Claim: do run saath chalein toh ek pack ek hi post mein
    const claims = (packs.results as NewPack[]).map((p) =>
      p.state
        ? db.prepare("UPDATE discord_pack_posts SET status = 'posting', updated_at = CURRENT_TIMESTAMP WHERE pack_id = ?1 AND status = ?2 AND attempts = ?3").bind(p.id, p.state, p.attempts ?? 0)
        : db.prepare("INSERT INTO discord_pack_posts (pack_id, status) VALUES (?1, 'posting') ON CONFLICT (pack_id) DO NOTHING").bind(p.id),
    );
    if (!title || !claims.length) continue;
    const got = await db.batch(claims);
    const mine = (packs.results as NewPack[]).filter((_, i) => got[i].meta.changes);
    if (!mine.length) continue;
    const mark = (sql: string, extra: string) => db.prepare(`${sql}, updated_at = CURRENT_TIMESTAMP WHERE pack_id IN (SELECT value FROM json_each(?1))`).bind(JSON.stringify(mine.map((p) => p.id)), extra).run();
    try {
      const msg = await discordApi<{ id: string }>(env, "POST", `/channels/${channel}/messages`, packMessage(title, mine, s.roles.pingSources, s.channels.packSearch));
      await mark("UPDATE discord_pack_posts SET status = 'posted', error = NULL, message_id = ?2", msg.id);
      posted++;
    } catch (e) {
      console.error("[discord] announce", title.slug, errorText(e));
      await mark("UPDATE discord_pack_posts SET status = 'failed', attempts = attempts + 1, error = ?2", errorText(e));
    }
  }
  return posted;
}

// ---------- #new-audios (client, 23 Dec) ----------
/** Site pe sunne / download ke liye dikhne wala music */
const AUDIO_LISTED = "r.kind = 'music' AND r.status = 'published' AND r.deleted_at IS NULL";

/** Switch on karte waqt: pehle se site pe jo music hai woh post nahi hota */
export const skipListedAudios = (db: D1Database) =>
  db.prepare(`INSERT INTO discord_audio_posts (resource_id, status) SELECT r.id, 'skipped' FROM resources r WHERE ${AUDIO_LISTED} ON CONFLICT (resource_id) DO NOTHING`);

const fmtLength = (s: number | null) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}` : null);

/**
 * Naye tracks ek hi message mein (ek run mein 10 tak, 1 call): 50 files ek saath upload hon toh bhi chhote posts.
 * Pehle rows claim (posting), phir post. Fail → 10 min baad dobara, 5 baar tak.
 */
export async function announceNewAudios(env: SyncEnv, s: DiscordSettings, limit = 10) {
  const channel = s.channels.newAudios;
  if (!s.announceAudio || !s.guildId || !channel || !botReady(env)) return 0;
  const db = env.DB;
  const { results } = await db
    .prepare(
      `SELECT r.id, r.title, r.artist, r.duration_seconds AS length, g.label AS genre, a.status AS state, a.attempts
       FROM resources r
       LEFT JOIN kit_groups g ON g.kind = r.kind AND g.id = r.group_id
       LEFT JOIN discord_audio_posts a ON a.resource_id = r.id
       WHERE ${AUDIO_LISTED}
         AND (a.resource_id IS NULL OR (a.status IN ('failed', 'posting') AND a.attempts < ${MAX_TRIES} AND a.updated_at <= datetime('now', '-10 minutes')))
       ORDER BY r.id LIMIT ?1`,
    )
    .bind(limit)
    .all<{ id: number; title: string; artist: string | null; length: number | null; genre: string | null; state: string | null; attempts: number | null }>();
  // Claim: do run saath chalein toh ek track ek hi post mein
  const mine: typeof results = [];
  for (const t of results) {
    const got = t.state
      ? await db
          .prepare("UPDATE discord_audio_posts SET status = 'posting', updated_at = CURRENT_TIMESTAMP WHERE resource_id = ?1 AND status = ?2 AND attempts = ?3")
          .bind(t.id, t.state, t.attempts ?? 0)
          .run()
      : await db.prepare("INSERT INTO discord_audio_posts (resource_id, status) VALUES (?1, 'posting') ON CONFLICT (resource_id) DO NOTHING").bind(t.id).run();
    if (got.meta.changes) mine.push(t);
  }
  if (!mine.length) return 0;
  const ids = mine.map((t) => t.id);
  const mark = (sql: string, ...extra: unknown[]) => db.prepare(`${sql} WHERE resource_id IN (SELECT value FROM json_each(?1))`).bind(JSON.stringify(ids), ...extra).run();
  const ping = s.roles.pingAudios;
  const lines = mine.map((t) => {
    const url = `${SITE}/music?q=${encodeURIComponent(t.title)}`;
    const meta = [t.genre, fmtLength(t.length)].filter(Boolean).join(" · ");
    return `**[${t.title.slice(0, 90)}](${url})**${t.artist ? ` by ${t.artist.slice(0, 60)}` : ""}${meta ? `\n-# ${meta}` : ""}`;
  });
  try {
    const msg = await discordApi<{ id: string }>(env, "POST", `/channels/${channel}/messages`, {
      content: `${ping ? `<@&${ping}> ` : ""}New music on L4Packs`,
      embeds: [brand({ title: mine.length === 1 ? mine[0].title.slice(0, 200) : `${mine.length} new tracks`, url: `${SITE}/music`, description: lines.join("\n").slice(0, 4000), timestamp: new Date().toISOString() })],
      components: [{ type: 1, components: [{ type: 2, style: 5, label: "Listen on L4Packs", url: `${SITE}/music` }] }],
      allowed_mentions: { parse: [], roles: ping ? [ping] : [] },
    });
    await mark("UPDATE discord_audio_posts SET status = 'posted', message_id = ?2, error = NULL, updated_at = CURRENT_TIMESTAMP", msg.id);
    return mine.length;
  } catch (e) {
    console.error("[discord] audio post", errorText(e));
    await mark("UPDATE discord_audio_posts SET status = 'failed', attempts = attempts + 1, error = ?2, updated_at = CURRENT_TIMESTAMP", errorText(e));
    return 0;
  }
}

/** Cron + admin actions: queue + naye titles. Kuch chalu nahi toh sirf ek D1 read */
/**
 * Cron + admin action ke baad. Workers Free ki 50 calls ki had: members x2 + DMs (1-2 har ek) + title posts (3)
 * + request forum (har kaam 1-4) isi ke andar rehne chahiye (cron: 9x2 + 6x2 + 3 + 4x4 = 49, aam taur pe kaafi kam).
 */
export async function runDiscordJobs(
  env: SyncEnv,
  { members = 9, dms = 6, forum = 4, reconcile = false }: { members?: number; dms?: number; forum?: number; reconcile?: boolean } = {},
) {
  const s = await readDiscordSettings(env.DB);
  if (!s.guildId || !botReady(env)) return { synced: 0, posted: 0, dms: 0, forum: 0 };
  // Sirf cron (1-2 calls): server ke naye members ke roles. Cron ki baaki ginti ek member kam (49 → 47)
  if (reconcile) await reconcileMembers(env, s);
  // Team server: list milao (1-5 calls) + posts (0-2). Utne member is run mein kam
  const team = await readTeam(env.DB);
  if (reconcile && canSync(env, s) && teamReady(team)) {
    await reconcileTeam(env, team, (r) => teamPerson(r as unknown as UserRow)).catch((e) => console.error("[discord] team list", errorText(e)));
    members = Math.max(1, members - 3);
  }
  await postTeamFeeds(env, team).catch((e) => console.error("[discord] team posts", errorText(e)));
  // Ghante mein ek baar (cron, minute 0-9): trap rule ki exempt list naye channels / threads ke saath (2-3 calls,
  // isliye us run mein 2 member kam). Fail ho to agle ghante phir
  const hourly = reconcile && new Date().getUTCMinutes() < 10 && Boolean(s.channels.trap);
  if (hourly) await refreshTrapExemptions(env, s.guildId, s).catch((e) => console.error("trap refresh", e));
  if (reconcile && new Date().getUTCMinutes() < 10 && canSync(env, s) && s.roles.premium) await queuePremiumRoles(env.DB);
  // Din mein ek baar (3:00 UTC): forum ke pinned guide khule rahein (7 din chup rahein toh Discord archive kar deta hai)
  const daily = hourly && new Date().getUTCHours() === 3;
  if (daily)
    for (const ref of [s.panels.requestGuide, s.panels.priorityGuide, s.panels.suggestGuide])
      if (ref) await discordApi(env, "PATCH", `/channels/${ref.channelId}`, { archived: false }).catch((e) => console.error("guide open", errorText(e)));
  const sync = await processSyncQueue(env, s, { limit: hourly ? Math.max(1, members - (daily ? 4 : 2)) : members });
  const posted = (await announceNewPacks(env, s)) + (await announceNewAudios(env, s));
  const sent = await processDmQueue(env, s, dms);
  const f = await syncRequestForum(env, s, forum);
  return { synced: sync.done + sync.away + sync.errors, posted, dms: sent.sent, forum: f.posted + f.updated + f.removed };
}
