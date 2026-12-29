import "server-only";
import { ActionError, type Actor } from "@/lib/guard";
import { canModerate, isActive, isOwner, isPermission, toAccess, type Permission, type Role, type UserStatus } from "@/lib/permissions";
import { formatAgo } from "@/lib/utils";
import { getDb } from "../d1";
import { parseDbTime } from "../types";
import { auditAfterChange } from "./audit";
import { queueSync } from "@/lib/discord/sync";
import { creatorPlans, discordTitles, type CreatorPlan, type DiscordTitle } from "@/lib/discord/roles";

// Roles, permissions, suspend / ban. Actor hamesha guard.ts se aata hai (requireOwner / requirePermission),
// par rules yahan dobara check hote hain: koi action guard lagana bhool jaaye tab bhi kuch na bigde.

type TargetRow = { id: string; name: string; role: string; permissions: string; status: string; suspendedUntil: string | null };

async function getTarget(db: D1Database, id: string) {
  const row = await db
    .prepare("SELECT id, name, role, permissions, status, suspended_until AS suspendedUntil FROM users WHERE id = ?1")
    .bind(id)
    .first<TargetRow>();
  if (!row) throw new ActionError("invalid", "User not found.");
  return { id: row.id, name: row.name, ...toAccess(row) };
}

/** Role + permissions set karo. Sirf owner. Owner ka role yahan se na diya ja sakta hai, na hataya. */
export async function setUserAccess(actor: Actor, userId: string, next: { role: Role; permissions: readonly Permission[] }) {
  if (!isOwner(actor)) throw new ActionError("forbidden", "Only the owner can change permissions.");
  // Types browser se aaye data ko nahi rokte, isliye runtime pe bhi check
  if (!["user", "creator", "staff"].includes(next.role)) throw new ActionError("invalid", "Invalid role.");
  if (!Array.isArray(next.permissions) || !next.permissions.every(isPermission)) throw new ActionError("invalid", "Invalid permission.");

  const db = await getDb();
  const target = await getTarget(db, userId);
  if (target.role === "owner") throw new ActionError("forbidden", "The owner's access can't be changed.");

  const permissions = next.role === "user" ? [] : [...new Set(next.permissions)].sort();
  const [updated] = await db.batch([
    db
      .prepare("UPDATE users SET role = ?1, permissions = ?2, updated_at = ?3 WHERE id = ?4 AND role <> 'owner'")
      .bind(next.role, JSON.stringify(permissions), new Date().toISOString(), userId),
    auditAfterChange(db, actor, {
      action: "user.access",
      targetType: "user",
      targetId: userId,
      targetLabel: target.name,
      details: { before: { role: target.role, permissions: target.permissions }, after: { role: next.role, permissions } },
    }),
    // Discord roles (D2) bhi badlenge
    queueSync(db, userId),
  ]);
  if (updated.meta.changes !== 1) throw new ActionError("invalid", "User changed meanwhile, try again.");
}

/**
 * Discord pe kaunsa role (layout 3): staff = Moderator ya Creator Manager, creator = Paid ya Volunteer Creator.
 * Sirf owner. Website ki permissions nahi badalti, sirf Discord ka label.
 */
export async function setDiscordProfile(actor: Actor, userId: string, next: { title: DiscordTitle; plan: CreatorPlan }) {
  if (!isOwner(actor)) throw new ActionError("forbidden", "Only the owner can change this.");
  if (!(next.title in discordTitles) || !(next.plan in creatorPlans)) throw new ActionError("invalid", "Invalid choice.");
  const db = await getDb();
  const before = await db
    .prepare("SELECT name, role, discord_title AS title, creator_plan AS plan FROM users WHERE id = ?1")
    .bind(userId)
    .first<{ name: string; role: string; title: DiscordTitle; plan: CreatorPlan }>();
  if (!before) throw new ActionError("invalid", "User not found.");
  if (before.role === "owner") throw new ActionError("forbidden", "The owner's Discord roles are given by hand.");
  if (before.title === next.title && before.plan === next.plan) return;
  await db.batch([
    db.prepare("UPDATE users SET discord_title = ?1, creator_plan = ?2, updated_at = ?3 WHERE id = ?4").bind(next.title, next.plan, new Date().toISOString(), userId),
    auditAfterChange(db, actor, {
      action: "user.discord",
      targetType: "user",
      targetId: userId,
      targetLabel: before.name,
      details: { before: { title: before.title, plan: before.plan }, after: next },
    }),
    queueSync(db, userId),
  ]);
}

/** Suspend / ban / wapas active. Role aur publish ho chuka content waisa hi rehta hai. */
export async function setUserStatus(
  actor: Actor,
  userId: string,
  next: { status: UserStatus; reason?: string; until?: Date | null },
) {
  if (!["active", "suspended", "banned"].includes(next.status)) throw new ActionError("invalid", "Invalid status.");
  const until = next.status === "suspended" && next.until ? next.until.toISOString() : null;
  if (until && Date.parse(until) <= Date.now()) throw new ActionError("invalid", "The end date must be in the future.");

  const db = await getDb();
  const target = await getTarget(db, userId);
  if (!canModerate(actor, target)) throw new ActionError("forbidden", "You can't change this account.");

  const reason = next.status === "active" ? null : next.reason?.trim().slice(0, 500) || null;
  const [updated] = await db.batch([
    // role = ?6: beech mein owner ne ise staff bana diya ho toh purane check pe ban na lage
    db
      .prepare("UPDATE users SET status = ?1, status_reason = ?2, suspended_until = ?3, updated_at = ?4 WHERE id = ?5 AND role = ?6")
      .bind(next.status, reason, until, new Date().toISOString(), userId, target.role),
    auditAfterChange(db, actor, {
      action: "user.status",
      targetType: "user",
      targetId: userId,
      targetLabel: target.name,
      details: { before: target.status, after: next.status, reason, until },
    }),
    // Ban = har device se turant logout
    db.prepare("DELETE FROM sessions WHERE user_id = ?1 AND EXISTS (SELECT 1 FROM users WHERE id = ?1 AND status = 'banned')").bind(userId),
    // Ban / suspend = Discord pe hamare roles hatte hain, wapas active = wapas milte hain (D2)
    queueSync(db, userId),
  ]);
  if (updated.meta.changes !== 1) throw new ActionError("invalid", "User changed meanwhile, try again.");
}

/**
 * Har device se logout. Apne account pe: yeh wala session chhod ke baaki sab.
 * Kitne sessions band hue woh lautata hai (0 = kahin login tha hi nahi).
 */
export async function logoutUser(actor: Actor, userId: string) {
  const db = await getDb();
  const target = await getTarget(db, userId);
  const self = actor.id === userId;
  if (!self && !canModerate(actor, target)) throw new ActionError("forbidden", "You can't change this account.");
  const [deleted] = await db.batch([
    db.prepare("DELETE FROM sessions WHERE user_id = ?1 AND id <> ?2").bind(userId, self ? actor.sessionId : ""),
    auditAfterChange(db, actor, { action: "user.logout", targetType: "user", targetId: userId, targetLabel: target.name, details: {} }),
  ]);
  return deleted.meta.changes;
}

/* ---------------- Padhne wali queries (page pehle requireAdmin() karta hai) ---------------- */

const SUSPENDED_NOW = "u.status = 'suspended' AND (u.suspended_until IS NULL OR u.suspended_until > strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))";

// Filter chips. SQL yahin likha hai, browser se sirf naam aata hai (isUserView check ke saath)
const views = {
  all: "1 = 1",
  users: "u.role = 'user'",
  creators: "u.role = 'creator'",
  staff: "u.role = 'staff'",
  suspended: SUSPENDED_NOW,
  banned: "u.status = 'banned'",
} as const;
export type UserView = keyof typeof views;
export const isUserView = (v: unknown): v is UserView => typeof v === "string" && Object.hasOwn(views, v);

type UserRow = TargetRow & { email: string; image: string | null; createdAt: string; discordId: string | null; discordTitle: DiscordTitle; creatorPlan: CreatorPlan; publicName: string | null };
const USER_COLUMNS = `u.id, u.name, u.email, u.image, u.role, u.permissions, u.status, u.suspended_until AS suspendedUntil,
       u.created_at AS createdAt, a.account_id AS discordId, u.discord_title AS discordTitle, u.creator_plan AS creatorPlan, u.display_name AS publicName`;
const USER_FROM = "FROM users u LEFT JOIN accounts a ON a.user_id = u.id AND a.provider_id = 'discord'";

const toMember = (r: UserRow) => {
  const access = toAccess(r);
  return {
    id: r.id,
    name: r.name,
    /** Site pe credit mein dikhne wala naam, agar alag rakha ho */
    publicName: r.publicName,
    email: r.email,
    image: r.image,
    discordId: r.discordId,
    createdAt: r.createdAt,
    role: access.role,
    permissions: access.permissions,
    // Suspension ka time nikal chuka ho toh "active" hi dikhe
    status: isActive(access) ? ("active" as const) : access.status,
    suspendedUntil: access.suspendedUntil,
  };
};
export type Member = ReturnType<typeof toMember>;

export const USERS_PER_PAGE = 25;

/** `byEmail`: email se search sirf owner ke liye (staff ko emails dikhte hi nahi) */
export async function listUsers({ view, q, page, byEmail }: { view: UserView; q: string; page: number; byEmail: boolean }) {
  const db = await getDb();
  // LIKE nahi, instr: D1 mein LIKE pattern 50 bytes se bada nahi ho sakta, aur % _ ko escape nahi karna padta
  const { results } = await db
    .prepare(
      `SELECT ${USER_COLUMNS}, count(*) OVER () AS total
       ${USER_FROM}
       WHERE (${views[view]})
         AND (?1 = '' OR instr(lower(u.name), lower(?1)) > 0 OR instr(lower(coalesce(u.display_name, '')), lower(?1)) > 0 OR a.account_id = ?1
              OR (?2 = 1 AND instr(lower(u.email), lower(?1)) > 0))
       ORDER BY u.created_at DESC, u.id
       LIMIT ?3 OFFSET ?4`,
    )
    .bind(q, byEmail ? 1 : 0, USERS_PER_PAGE, (page - 1) * USERS_PER_PAGE)
    .all<UserRow & { total: number }>();
  return { users: results.map(toMember), total: results[0]?.total ?? 0 };
}

export async function userViewCounts() {
  const db = await getDb();
  const columns = Object.entries(views).map(([v, where]) => `count(*) FILTER (WHERE ${where}) AS "${v}"`);
  const row = await db.prepare(`SELECT ${columns.join(", ")} FROM users u`).first<Record<UserView, number>>();
  return row!;
}

/** Creators / staff / owner: Creators aur Roles pages ke liye */
export async function listTeam() {
  const db = await getDb();
  const { results } = await db
    .prepare(`SELECT ${USER_COLUMNS} ${USER_FROM} WHERE u.role <> 'user' ORDER BY u.name COLLATE NOCASE LIMIT 500`)
    .all<UserRow>();
  return results.map(toMember);
}

export async function getUserDetail(id: string) {
  const db = await getDb();
  const row = await db
    .prepare(
      `SELECT ${USER_COLUMNS}, u.status_reason AS statusReason,
              (SELECT count(*) FROM sessions s WHERE s.user_id = u.id AND s.expires_at > ?2) AS devices,
              (SELECT max(s.updated_at) FROM sessions s WHERE s.user_id = u.id) AS lastSeen
       ${USER_FROM} WHERE u.id = ?1`,
    )
    .bind(id, new Date().toISOString())
    .first<UserRow & { statusReason: string | null; devices: number; lastSeen: string | null }>();
  if (!row) return null;
  return {
    ...toMember(row),
    statusReason: row.statusReason,
    discordTitle: row.discordTitle,
    creatorPlan: row.creatorPlan,
    devices: row.devices,
    lastSeen: row.lastSeen && formatAgo(Date.now() - parseDbTime(row.lastSeen).getTime()),
  };
}
