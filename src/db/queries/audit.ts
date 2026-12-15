import "server-only";
import type { Actor } from "@/lib/guard";
import { accessDiff, isPermission, permissionLabel, type Permission, type Role } from "@/lib/permissions";
import { formatAgo, formatDay } from "@/lib/utils";
import { getDb } from "../d1";
import { parseDbTime } from "../types";

export type AuditEntry = {
  action: string;
  targetType: string;
  targetId: string;
  targetLabel: string;
  details: Record<string, unknown>;
};

/**
 * Audit ki INSERT, db.batch([...]) mein asli UPDATE / DELETE ke THEEK BAAD rakho.
 * batch = ek transaction, toh badlav aur uska record dono saath hote hain ya dono nahi.
 * changes() = pichhli query ne kitni rows badli: kuch nahi badla toh record bhi nahi banta.
 */
export function auditAfterChange(db: D1Database, actor: Pick<Actor, "id" | "name">, e: AuditEntry) {
  return db
    .prepare(
      `INSERT INTO audit_log (actor_id, actor_name, action, target_type, target_id, target_label, details)
       SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7 WHERE changes() > 0`,
    )
    .bind(actor.id, actor.name, e.action, e.targetType, e.targetId, e.targetLabel, JSON.stringify(e.details));
}

type AuditRow = {
  id: number;
  actor_id: string;
  actor_name: string;
  action: string;
  target_type: string;
  target_id: string;
  target_label: string;
  details: string;
  created_at: string;
  total: number;
};

// Filter chips → action. Browser se sirf naam aata hai (isAuditType)
const types = { all: null, access: "user.access", status: "user.status", logout: "user.logout" } as const;
export type AuditType = keyof typeof types;
export const isAuditType = (v: unknown): v is AuditType => typeof v === "string" && Object.hasOwn(types, v);

export const AUDIT_PER_PAGE = 50;
export type AuditItem = Awaited<ReturnType<typeof listAudit>>["items"][number];

type AuditFilter = { limit: number; page?: number; type?: AuditType; q?: string; userId?: string | null };

/** Naya pehle. `userId`: sirf us bande pe hue badlav. `q`: karne wale ya jis pe hua, dono mein se kisi ka naam. */
export async function listAudit({ limit, page = 1, type = "all", q = "", userId = null }: AuditFilter) {
  const db = await getDb();
  const { results } = await db
    .prepare(
      `SELECT id, actor_id, actor_name, action, target_type, target_id, target_label, details, created_at, count(*) OVER () AS total
       FROM audit_log
       WHERE (?1 IS NULL OR (target_type = 'user' AND target_id = ?1))
         AND (?2 IS NULL OR action = ?2)
         AND (?3 = '' OR instr(lower(actor_name), lower(?3)) > 0 OR instr(lower(target_label), lower(?3)) > 0)
       ORDER BY id DESC LIMIT ?4 OFFSET ?5`,
    )
    .bind(userId, types[type], q, limit, (page - 1) * limit)
    .all<AuditRow>();
  const items = results.map((r) => {
    const time = parseDbTime(r.created_at);
    const self = r.target_type === "user" && r.actor_id === r.target_id;
    return {
      id: r.id,
      actorId: r.actor_id,
      actor: r.actor_name,
      // Packs, requests … ke apne admin pages banenge tab unka link yahan judega
      targetHref: r.target_type === "user" ? `/admin/users/${r.target_id}` : null,
      // Khud pe kiya (apne devices logout): naam do baar nahi
      target: self ? null : r.target_label,
      at: time.toISOString(),
      when: formatAgo(Date.now() - time.getTime()),
      ...describe(r.action, JSON.parse(r.details), self),
    };
  });
  return { items, total: results[0]?.total ?? 0 };
}

// Panel mein 'user' role ka naam "Member" hai (access-editor.tsx)
const roleName: Record<Role, string> = { user: "Member", creator: "Creator", staff: "Staff", owner: "Owner" };

/** Audit row → "{actor} {text} {target}" + neeche chhoti line (kya badla / wajah) */
function describe(action: string, d: Record<string, unknown>, self: boolean): { text: string; note: string | null } {
  if (action === "user.access") {
    const side = (v: unknown) => {
      const { role = "user", permissions = [] } = (v ?? {}) as { role?: Role; permissions?: unknown[] };
      return { role, permissions: permissions.filter(isPermission) };
    };
    const before = side(d.before), after = side(d.after);
    const { roleChanged, added, removed } = accessDiff(before, after);
    const list = (p: Permission[]) => p.map(permissionLabel).join(", ");
    const notes = [
      roleChanged && `${roleName[before.role]} to ${roleName[after.role]}`,
      added.length > 0 && `Added: ${list(added)}`,
      removed.length > 0 && `Removed: ${list(removed)}`,
    ].filter(Boolean);
    return { text: "changed the access of", note: notes.join(". ") || null };
  }
  if (action === "user.status") {
    const until = typeof d.until === "string" ? `Until ${formatDay(d.until)}` : null;
    const reason = typeof d.reason === "string" ? d.reason : null;
    const text = d.after === "banned" ? "banned" : d.after === "suspended" ? "suspended" : d.before === "banned" ? "unbanned" : "lifted the suspension of";
    return { text, note: [until, reason].filter(Boolean).join(". ") || null };
  }
  if (action === "user.logout") return { text: self ? "logged out their other devices" : "logged out all devices of", note: null };
  return { text: action, note: null };
}
