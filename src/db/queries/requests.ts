import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { query } from "../pool";
import type { RequestRow } from "../types";

// Request board: sabse zyada votes wali requests pehle.
// 'use cache' = result cache hota hai, har visitor pe DB query nahi chalti.
// Admin jab request badlega, tab revalidateTag("requests") se cache saaf karenge (Phase D).
export async function listRequests(limit = 50) {
  "use cache";
  cacheTag("requests");
  cacheLife("minutes");

  const { rows } = await query<RequestRow>(
    `SELECT r.id, r.title, r.source_name, c.label AS category_label, r.votes, r.status, r.created_at
     FROM requests r
     LEFT JOIN categories c ON c.id = r.category_id
     WHERE r.status <> 'rejected'
     ORDER BY r.votes DESC, r.created_at DESC
     LIMIT $1`,
    [limit],
  );

  // "3d ago" yahin (cache ke andar) banta hai: page render mein Date.now() Cache Components allow nahi karta
  const now = Date.now();
  return rows.map((r) => ({ ...r, ago: formatAgo(now - r.created_at.getTime()) }));
}

export type RequestListItem = Awaited<ReturnType<typeof listRequests>>[number];

function formatAgo(ms: number) {
  const hours = Math.floor(ms / 3_600_000);
  if (hours < 1) return "just now";
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days < 7 ? `${days}d ago` : `${Math.floor(days / 7)}w ago`;
}
