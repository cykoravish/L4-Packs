import "server-only";
import type { Waiting } from "@/lib/admin-nav";
import { can, isActive, isOwner, toAccess, type Access } from "@/lib/permissions";
import { formatAgo } from "@/lib/utils";
import { getDb } from "../d1";
import { parseDbTime } from "../types";

// Admin Overview ka data. Yahan koi permission check nahi: page requireAdmin() ke baad hi bulata hai.
// unstable_cache jaan-boojh kar nahi: admin ko hamesha abhi ka data chahiye.

const KIT = "('music', 'sfx', 'voice-line', 'picture', 'overlay', 'tutorial')";

/**
 * Kaun si cheezein is bande ka intezaar kar rahi hain (sidebar + Overview). Sirf woh ginti jo use dekhne ki
 * permission hai; 0 wali cheezein nahi aati. Har ginti index se hoti hai, isliye sasti hai.
 */
export async function waitingCounts(u: Access): Promise<Waiting> {
  const owner = isOwner(u);
  const parts: [keyof Waiting, string][] = [
    ...(owner
      ? ([
          ["approvals", `(SELECT count(*) FROM packs WHERE status = 'pending' AND deleted_at IS NULL AND uploaded_by IS NOT NULL) + (SELECT count(*) FROM resources WHERE kind IN ${KIT} AND status = 'pending' AND deleted_at IS NULL AND uploaded_by IS NOT NULL)`],
          ["sources", "(SELECT count(*) FROM sources WHERE pending = 1)"],
          ["applications", "(SELECT count(*) FROM creator_applications WHERE status = 'pending')"],
          ["creators", "(SELECT count(*) FROM download_events WHERE flagged = 1)"],
          ["messages", "(SELECT count(*) FROM messages WHERE status = 'new')"],
        ] as [keyof Waiting, string][])
      : []),
    ...(can(u, "request.manage") ? ([["requests", "(SELECT count(*) FROM requests WHERE status = 'open')"]] as [keyof Waiting, string][]) : []),
    // Copyright notices sirf owner dekhta hai
    ...(can(u, "report.manage") ? ([["reports", `(SELECT count(*) FROM reports WHERE status = 'open'${owner ? "" : " AND kind = 'problem'"})`]] as [keyof Waiting, string][]) : []),
    ...(can(u, "ticket.manage") ? ([["tickets", "(SELECT count(*) FROM tickets WHERE status = 'open')"]] as [keyof Waiting, string][]) : []),
  ];
  if (!parts.length) return {};
  const db = await getDb();
  const row = await db.prepare(`SELECT ${parts.map(([k, sql]) => `${sql} AS "${k}"`).join(", ")}`).first<Record<string, number>>();
  return Object.fromEntries(Object.entries(row ?? {}).filter(([, n]) => n > 0));
}

export async function userTotals() {
  const db = await getDb();
  const now = Date.now();
  const row = await db
    .prepare(
      `SELECT count(*) AS total,
              count(*) FILTER (WHERE created_at >= ?1)  AS newThisWeek,
              count(*) FILTER (WHERE role = 'staff')    AS staff,
              count(*) FILTER (WHERE role = 'creator')  AS creators,
              count(*) FILTER (WHERE status = 'suspended' AND (suspended_until IS NULL OR suspended_until > ?2)) AS suspended,
              count(*) FILTER (WHERE status = 'banned') AS banned
       FROM users`,
    )
    .bind(new Date(now - 7 * 86_400_000).toISOString(), new Date(now).toISOString())
    .first<{ total: number; newThisWeek: number; staff: number; creators: number; suspended: number; banned: number }>();
  return row!;
}

type MemberRow = {
  id: string;
  name: string;
  image: string | null;
  role: string;
  status: string;
  suspendedUntil: string | null;
  created_at: string;
};

export async function latestMembers(limit = 6) {
  const db = await getDb();
  const { results } = await db
    .prepare(
      `SELECT id, name, image, role, status, suspended_until AS suspendedUntil, created_at
       FROM users ORDER BY created_at DESC LIMIT ?1`,
    )
    .bind(limit)
    .all<MemberRow>();
  return results.map((u) => {
    const access = toAccess(u);
    // Suspension ka time nikal chuka ho toh "active" hi dikhe
    return { id: u.id, name: u.name, image: u.image, role: access.role, status: isActive(access) ? "active" as const : access.status, joined: ago(u.created_at) };
  });
}

const ago = (t: string) => formatAgo(Date.now() - parseDbTime(t).getTime());
