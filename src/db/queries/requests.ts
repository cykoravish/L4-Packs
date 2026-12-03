import "server-only";
import { unstable_cache } from "next/cache";
import { query } from "../pool";
import type { RequestRow } from "../types";

// Request board: sabse zyada votes wali requests pehle.
// unstable_cache = result cache hota hai, har visitor pe DB query nahi chalti.
// 60 sec baad cache purana maana jaata hai; admin request badlega toh revalidateTag("requests") (Phase D).
export const listRequests = unstable_cache(
  async (limit: number = 50) => {
    const { rows } = await query<RequestRow>(
      `SELECT r.id, r.title, r.source_name, c.label AS category_label, r.votes, r.status, r.created_at
       FROM requests r
       LEFT JOIN categories c ON c.id = r.category_id
       WHERE r.status <> 'rejected'
       ORDER BY r.votes DESC, r.created_at DESC
       LIMIT $1`,
      [limit],
    );

    // "3d ago" cache ke andar hi banta hai. created_at bahar nahi bhejte: cache Date ko
    // JSON string bana deta hai, toh type jhooth bolta. UI ko sirf `ago` chahiye.
    const now = Date.now();
    return rows.map(({ created_at, ...r }) => ({ ...r, ago: formatAgo(now - created_at.getTime()) }));
  },
  ["requests-list"], // cache key
  { tags: ["requests"], revalidate: 60 },
);

export type RequestListItem = Awaited<ReturnType<typeof listRequests>>[number];

function formatAgo(ms: number) {
  const hours = Math.floor(ms / 3_600_000);
  if (hours < 1) return "just now";
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days < 7 ? `${days}d ago` : `${Math.floor(days / 7)}w ago`;
}
