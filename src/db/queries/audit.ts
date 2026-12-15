import "server-only";
import type { Actor } from "@/lib/guard";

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
