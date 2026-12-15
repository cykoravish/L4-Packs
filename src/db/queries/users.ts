import "server-only";
import { AccessError, type Actor } from "@/lib/guard";
import { canModerate, isOwner, isPermission, toAccess, type Permission, type Role, type UserStatus } from "@/lib/permissions";
import { getDb } from "../d1";
import { auditAfterChange } from "./audit";

// Roles, permissions, suspend / ban. Actor hamesha guard.ts se aata hai (requireOwner / requirePermission),
// par rules yahan dobara check hote hain: koi action guard lagana bhool jaaye tab bhi kuch na bigde.

type TargetRow = { id: string; name: string; role: string; permissions: string; status: string; suspendedUntil: string | null };

async function getTarget(db: D1Database, id: string) {
  const row = await db
    .prepare("SELECT id, name, role, permissions, status, suspended_until AS suspendedUntil FROM users WHERE id = ?1")
    .bind(id)
    .first<TargetRow>();
  if (!row) throw new Error("User not found.");
  return { id: row.id, name: row.name, ...toAccess(row) };
}

/** Role + permissions set karo. Sirf owner. Owner ka role yahan se na diya ja sakta hai, na hataya. */
export async function setUserAccess(actor: Actor, userId: string, next: { role: Role; permissions: Permission[] }) {
  if (!isOwner(actor)) throw new AccessError("forbidden", "Only the owner can change permissions.");
  // Types browser se aaye data ko nahi rokte, isliye runtime pe bhi check
  if (!["user", "creator", "staff"].includes(next.role)) throw new Error("Invalid role.");
  if (!Array.isArray(next.permissions) || !next.permissions.every(isPermission)) throw new Error("Invalid permission.");

  const db = await getDb();
  const target = await getTarget(db, userId);
  if (target.role === "owner") throw new AccessError("forbidden", "The owner's access can't be changed.");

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
  ]);
  if (updated.meta.changes !== 1) throw new Error("User changed meanwhile, try again.");
}

/** Suspend / ban / wapas active. Role aur publish ho chuka content waisa hi rehta hai. */
export async function setUserStatus(
  actor: Actor,
  userId: string,
  next: { status: UserStatus; reason?: string; until?: Date | null },
) {
  if (!["active", "suspended", "banned"].includes(next.status)) throw new Error("Invalid status.");
  const until = next.status === "suspended" && next.until ? next.until.toISOString() : null;
  if (until && Date.parse(until) <= Date.now()) throw new Error("The end date must be in the future.");

  const db = await getDb();
  const target = await getTarget(db, userId);
  if (!canModerate(actor, target)) throw new AccessError("forbidden", "You can't change this account.");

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
  ]);
  if (updated.meta.changes !== 1) throw new Error("User changed meanwhile, try again.");
}
