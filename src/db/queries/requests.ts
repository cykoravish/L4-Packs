import "server-only";
import { unstable_cache } from "next/cache";
import { ActionError, type Actor } from "@/lib/guard";
import { can } from "@/lib/permissions";
import {
  DONE_DAYS,
  isRequestKind,
  isRequestStatus,
  packIdFrom,
  REQUEST_DETAILS_MAX,
  REQUEST_SOURCE_MAX,
  REQUEST_TITLE_MAX,
  requestKey,
  REQUESTS_PER_DAY,
  statusLabel,
  type RequestKind,
  type RequestStatus,
} from "@/lib/request-rules";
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
  created_at: string;
};

/** Queued + Cutting now (saari), Just dropped (pichle DONE_DAYS din). Priority pehle, phir votes. */
export const listRequests = unstable_cache(
  async () => {
    const db = await getDb();
    const { results } = await db
      .prepare(
        `SELECT r.id, r.title, r.source_name, c.label AS category_label, r.kind, r.votes, r.status, r.priority, r.pack_id, r.created_at
         FROM requests r LEFT JOIN categories c ON c.id = r.category_id
         WHERE r.status IN ('open', 'in-progress') OR (r.status = 'done' AND r.done_at >= datetime('now', ?1))
         ORDER BY r.priority DESC, r.votes DESC, r.id DESC
         LIMIT 300`,
      )
      .bind(`-${DONE_DAYS} days`)
      .all<PublicRow>();
    const now = Date.now();
    return results.map(({ created_at, ...r }) => ({ ...r, ago: formatAgo(now - parseDbTime(created_at).getTime()) }));
  },
  ["requests-list-v2"],
  { tags: [REQUESTS_TAG], revalidate: 60 },
);

export type RequestListItem = Awaited<ReturnType<typeof listRequests>>[number];

/* ---------------- Member: request + vote ---------------- */

export type NewRequest = { title?: unknown; source?: unknown; category?: unknown; kind?: unknown; details?: unknown };
export type AddResult = { id: number; merged: boolean; votes: number };

/**
 * Nayi request. Wahi character + title pehle se queue mein ho toh nayi nahi banti, member ka +1 lag jaata hai.
 * 24 ghante mein REQUESTS_PER_DAY; ginti INSERT ke andar (ek saath kai click se bhi paar nahi).
 */
export async function addRequest(actor: Actor, raw: NewRequest): Promise<AddResult> {
  const title = text(raw.title, "Who you need", REQUEST_TITLE_MAX);
  const source = text(raw.source, "The title", REQUEST_SOURCE_MAX);
  const details = text(raw.details, "The note", REQUEST_DETAILS_MAX, false);
  const kind: RequestKind = isRequestKind(raw.kind) ? raw.kind : "either";
  const db = await getDb();
  const category = typeof raw.category === "string" && raw.category ? raw.category : null;
  if (category && !(await db.prepare("SELECT 1 AS x FROM categories WHERE id = ?1").bind(category).first())) throw invalid("Choose a category from the list.");

  // Same request? (D1 ka lower() sirf ASCII samajhta hai, isliye milana JS mein; khuli requests kam hi hoti hain)
  const { results: open } = await db
    .prepare("SELECT id, title, source_name FROM requests WHERE status IN ('open', 'in-progress') ORDER BY id DESC LIMIT 3000")
    .all<{ id: number; title: string; source_name: string }>();
  const key = `${requestKey(title)}|${requestKey(source)}`;
  const twin = open.find((r) => `${requestKey(r.title)}|${requestKey(r.source_name)}` === key);
  if (twin) return { id: twin.id, merged: true, votes: await setVote(actor, twin.id, true) };

  const priority = (await isPremium(actor.id)) ? 1 : 0;
  const [inserted] = await db.batch([
    db
      .prepare(
        `INSERT INTO requests (title, source_name, category_id, kind, details, votes, priority, user_id)
         SELECT ?1, ?2, ?3, ?4, ?5, 1, ?6, ?7
         WHERE (SELECT count(*) FROM requests WHERE user_id = ?7 AND created_at > datetime('now', '-1 day')) < ${REQUESTS_PER_DAY}`,
      )
      .bind(title, source, category, kind, details, priority, actor.id),
    // Maangne wale ka apna +1 (upar row bani ho tabhi)
    db.prepare("INSERT INTO request_votes (request_id, user_id) SELECT last_insert_rowid(), ?1 WHERE changes() = 1").bind(actor.id),
  ]);
  if (!inserted.meta.changes) throw invalid(`You can send ${REQUESTS_PER_DAY} requests a day. +1 the ones already in the queue, or try again tomorrow.`);
  return { id: Number(inserted.meta.last_row_id), merged: false, votes: 1 };
}

/** +1 lagao / hatao. Sirf Queued request pe. Jawab: nayi ginti. */
export async function setVote(actor: Actor, id: unknown, on: boolean): Promise<number> {
  if (!Number.isInteger(id) || (id as number) <= 0) throw invalid("That request doesn't exist.");
  const db = await getDb();
  const req = await db.prepare("SELECT status FROM requests WHERE id = ?1").bind(id).first<{ status: RequestStatus }>();
  if (!req) throw invalid("That request doesn't exist any more.");
  if (req.status !== "open") throw invalid("Votes are closed: this one is already being cut or done.");
  const [, , row] = await db.batch([
    on
      ? db.prepare("INSERT INTO request_votes (request_id, user_id) VALUES (?1, ?2) ON CONFLICT DO NOTHING").bind(id, actor.id)
      : db.prepare("DELETE FROM request_votes WHERE request_id = ?1 AND user_id = ?2").bind(id, actor.id),
    db.prepare("UPDATE requests SET votes = (SELECT count(*) FROM request_votes WHERE request_id = ?1) WHERE id = ?1").bind(id),
    db.prepare("SELECT votes FROM requests WHERE id = ?1").bind(id),
  ]);
  return (row.results[0] as { votes: number } | undefined)?.votes ?? 0;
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
  const req = await db.prepare("SELECT id, title, source_name, status FROM requests WHERE id = ?1").bind(id).first<{ id: number; title: string; source_name: string; status: RequestStatus }>();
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
