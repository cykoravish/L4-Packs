import "server-only";
import { isActive, toAccess } from "@/lib/permissions";
import { formatAgo } from "@/lib/utils";
import { getDb } from "../d1";
import { parseDbTime } from "../types";

// Admin Overview ka data. Yahan koi permission check nahi: page requireAdmin() ke baad hi bulata hai.
// unstable_cache jaan-boojh kar nahi: admin ko hamesha abhi ka data chahiye.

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
