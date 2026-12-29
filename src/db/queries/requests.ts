import "server-only";
import { unstable_cache } from "next/cache";
import { ActionError, type Actor } from "@/lib/guard";
import { can } from "@/lib/permissions";
import { queueRequestDms } from "@/lib/discord/notify";
import { addRequestCore, setVoteCore, type AddResult, type NewRequest } from "@/lib/request-core";
import { DONE_DAYS, isRequestStatus, packIdFrom, statusLabel, type RequestKind, type RequestStatus } from "@/lib/request-rules";
import { statsDay } from "@/lib/stats-rules";
import { formatAgo } from "@/lib/utils";
import { getDb } from "../d1";
import { parseDbTime } from "../types";
import { auditAfterChange } from "./audit";
import { invalid, text } from "./clean";
import { isPremium } from "./downloads";

/** Public queue ka cache tag. Admin action + nayi request isse purana karte hain */
export const REQUESTS_TAG = "requests";

/* ---------------- Public queue (/request) ---------------- */

type PublicRow = {
  id: number;
  title: string;
  source_name: string;
  category_label: string | null;
  kind: RequestKind;
  votes: number;
  status: RequestStatus;
  priority: number;
  pack_id: number | null;
  /** Is mahine (IST) kitne members ne +1 kiya, asli votes */
  month: number;
  created_at: string;
};

/** Queued + Cutting now (saari), Just dropped (pichle DONE_DAYS din). Priority pehle, phir votes. */
export const listRequests = unstable_cache(
  async () => {
    const db = await getDb();
    // Mahine ki pehli tareekh, raat 12 baje IST, DB ke UTC format mein
    const month = new Date(`${statsDay().slice(0, 7)}-01T00:00:00+05:30`).toISOString().slice(0, 19).replace("T", " ");
    const { results } = await db
      .prepare(
        `SELECT r.id, r.title, r.source_name, c.label AS category_label, r.kind, r.votes, r.status, r.priority, r.pack_id, r.created_at,
                coalesce(m.n, 0) AS month
         FROM requests r LEFT JOIN categories c ON c.id = r.category_id
         LEFT JOIN (SELECT request_id, count(*) AS n FROM request_votes WHERE created_at >= ?2 GROUP BY request_id) m ON m.request_id = r.id
         WHERE r.status IN ('open', 'in-progress') OR (r.status = 'done' AND r.done_at >= datetime('now', ?1))
         ORDER BY r.priority DESC, r.votes DESC, r.id DESC
         LIMIT 300`,
      )
      .bind(`-${DONE_DAYS} days`, month)
      .all<PublicRow>();
    const now = Date.now();
    return results.map(({ created_at, ...r }) => ({ ...r, ago: formatAgo(now - parseDbTime(created_at).getTime()) }));
  },
  ["requests-list-v3"],
  // Website / admin se kuch badla toh tag turant naya karata hai. 30 min sirf Discord ke votes aur "3h ago" ke liye:
  // har minute naya page banana Workers Free ki CPU kha jaata tha (26 Dec)
  { tags: [REQUESTS_TAG], revalidate: 1800 },
);

export type RequestListItem = Awaited<ReturnType<typeof listRequests>>[number];

/* ---------------- Member: request + vote ---------------- */

export type { AddResult, NewRequest } from "@/lib/request-core";

/** Website se nayi request (asli kaam request-core.ts mein, Discord bot bhi wahi chalata hai) */
export async function addRequest(actor: Actor, raw: NewRequest): Promise<AddResult> {
  const db = await getDb();
  return addRequestCore(db, actor.id, raw, { priority: await isPremium(actor.id) });
}

/** +1 lagao / hatao. Sirf Queued request pe. Jawab: nayi ginti. */
export async function setVote(actor: Actor, id: unknown, on: boolean): Promise<number> {
  return setVoteCore(await getDb(), actor.id, id, on);
}

/** Member ne kin par +1 kiya hai, aur kaunsi requests uski hain (queue mein button bhara dikhe) */
export async function myRequestState(userId: string) {
  const db = await getDb();
  const [votes, mine] = await db.batch([
    db.prepare("SELECT v.request_id AS id FROM request_votes v JOIN requests r ON r.id = v.request_id WHERE v.user_id = ?1 AND r.status IN ('open', 'in-progress')").bind(userId),
    db.prepare("SELECT id FROM requests WHERE user_id = ?1 AND created_at > datetime('now', '-90 days')").bind(userId),
  ]);
  return { voted: (votes.results as { id: number }[]).map((r) => r.id), mine: (mine.results as { id: number }[]).map((r) => r.id) };
}

/* ---------------- Admin (/admin/requests) ---------------- */

function manager(actor: Actor) {
  if (!can(actor, "request.manage")) throw new ActionError("forbidden", "You don't have permission to manage requests.");
}

export const REQUESTS_PER_PAGE = 25;
export type RequestFilter = RequestStatus | "all";

export type AdminRequest = {
  id: number;
  title: string;
  source: string;
  category: string | null;
  kind: RequestKind;
  details: string;
  votes: number;
  status: RequestStatus;
  priority: number;
  rejectReason: string | null;
  packId: number | null;
  fromDiscord: number;
  userId: string | null;
  user: string | null;
  userImage: string | null;
  handledBy: string | null;
  at: string;
  /** "3h ago" (server pe bana: render mein Date.now() nahi) */
  ago: string;
  doneAt: string | null;
};

export async function listAdminRequests(actor: Actor, opts: { status: RequestFilter; q: string; page: number }) {
  manager(actor);
  const db = await getDb();
  const status = opts.status === "all" ? null : opts.status;
  const [rows, counts] = await db.batch([
    db
      .prepare(
        `SELECT r.id, r.title, r.source_name AS source, c.label AS category, r.kind, r.details, r.votes, r.status, r.priority,
                r.reject_reason AS rejectReason, r.pack_id AS packId, r.from_discord AS fromDiscord, r.user_id AS userId,
                u.name AS user, u.image AS userImage, h.name AS handledBy, r.created_at AS at, r.done_at AS doneAt,
                count(*) OVER () AS total
         FROM requests r
         LEFT JOIN categories c ON c.id = r.category_id
         LEFT JOIN users u ON u.id = r.user_id
         LEFT JOIN users h ON h.id = r.handled_by
         WHERE (?1 IS NULL OR r.status = ?1)
           AND (?2 = '' OR instr(lower(r.title), ?2) > 0 OR instr(lower(r.source_name), ?2) > 0 OR instr(lower(coalesce(u.name, '')), ?2) > 0)
         ORDER BY CASE r.status WHEN 'open' THEN 0 WHEN 'in-progress' THEN 1 ELSE 2 END, r.priority DESC, r.votes DESC, r.id DESC
         LIMIT ?3 OFFSET ?4`,
      )
      .bind(status, opts.q.toLowerCase(), REQUESTS_PER_PAGE, (opts.page - 1) * REQUESTS_PER_PAGE),
    db.prepare("SELECT status, count(*) AS n FROM requests GROUP BY status"),
  ]);
  const list = rows.results as (AdminRequest & { total: number })[];
  const n = (s: RequestStatus) => (counts.results as { status: RequestStatus; n: number }[]).find((c) => c.status === s)?.n ?? 0;
  const byStatus = { open: n("open"), "in-progress": n("in-progress"), done: n("done"), rejected: n("rejected") };
  const now = Date.now();
  return {
    items: list.map(({ at, doneAt, ...r }) => {
      const time = parseDbTime(at);
      return { ...r, total: undefined, at: time.toISOString(), ago: formatAgo(now - time.getTime()), doneAt: doneAt ? parseDbTime(doneAt).toISOString() : null };
    }) as AdminRequest[],
    total: list[0]?.total ?? 0,
    counts: { ...byStatus, all: byStatus.open + byStatus["in-progress"] + byStatus.done + byStatus.rejected },
  };
}

/** Overview ke liye: kitni requests intezaar mein */
export async function openRequestCount() {
  const db = await getDb();
  return (await db.prepare("SELECT count(*) AS n FROM requests WHERE status = 'open'").first<{ n: number }>())?.n ?? 0;
}

/**
 * Status badlo. Rejected = wajah zaroori (member ko dikhegi, Discord DM D4 mein). Done = pack ka link optional
 * (queue mein "Get it" seedha us pack pe). Reopen = done / rejected wapas Queued.
 */
export async function setRequestStatus(actor: Actor, id: unknown, status: unknown, opts: { reason?: unknown; pack?: unknown } = {}) {
  manager(actor);
  if (!Number.isInteger(id) || (id as number) <= 0) throw invalid("That request doesn't exist.");
  if (!isRequestStatus(status)) throw invalid("Choose a status.");
  const db = await getDb();
  const req = await db
    .prepare("SELECT id, title, source_name, status, user_id FROM requests WHERE id = ?1")
    .bind(id)
    .first<{ id: number; title: string; source_name: string; status: RequestStatus; user_id: string | null }>();
  if (!req) throw invalid("That request doesn't exist any more.");

  const reason = status === "rejected" ? text(opts.reason, "The reason", 300) : null;
  let packId: number | null = null;
  if (status === "done" && typeof opts.pack === "string" && opts.pack.trim()) {
    packId = packIdFrom(opts.pack);
    if (!packId) throw invalid("Paste the pack link (l4packs.com/pack/123) or its number.");
    if (!(await db.prepare("SELECT 1 AS x FROM packs WHERE id = ?1 AND status = 'published' AND deleted_at IS NULL").bind(packId).first()))
      throw invalid("That pack isn't on the site. Check the link.");
  }

  await db.batch([
    db
      .prepare(
        `UPDATE requests SET status = ?2, reject_reason = ?3, pack_id = ?4, handled_by = ?5, updated_at = CURRENT_TIMESTAMP,
                done_at = CASE WHEN ?2 = 'done' THEN coalesce(done_at, CURRENT_TIMESTAMP) ELSE NULL END
         WHERE id = ?1`,
      )
      .bind(id, status, reason, packId, actor.id),
    auditAfterChange(db, actor, {
      action: "request.status",
      targetType: "request",
      targetId: String(req.id),
      targetLabel: `${req.title}${req.source_name ? ` (${req.source_name})` : ""}`,
      details: { before: statusLabel[req.status], after: statusLabel[status], ...(reason && { reason }), ...(packId && { pack: packId }) },
    }),
    // Discord DM (D4): maangne wale ko, "done" pe +1 walon ko bhi. Status wahi raha toh DM nahi
    ...(req.status === status ? [] : queueRequestDms(db, { id: req.id, title: req.title, source: req.source_name, userId: req.user_id }, status, { reason, packId })),
  ]);
}

/** Spam / galat request hatao (votes bhi) */
export async function deleteRequest(actor: Actor, id: unknown) {
  manager(actor);
  if (!Number.isInteger(id) || (id as number) <= 0) throw invalid("That request doesn't exist.");
  const db = await getDb();
  const req = await db.prepare("SELECT id, title, source_name FROM requests WHERE id = ?1").bind(id).first<{ id: number; title: string; source_name: string }>();
  if (!req) return;
  await db.batch([
    db.prepare("DELETE FROM requests WHERE id = ?1").bind(id),
    auditAfterChange(db, actor, {
      action: "request.delete",
      targetType: "request",
      targetId: String(req.id),
      targetLabel: `${req.title}${req.source_name ? ` (${req.source_name})` : ""}`,
      details: {},
    }),
  ]);
}
