// Request bhejna + vote ka asli kaam. Website (/api/requests) aur Discord bot (/request, vote button) dono yahi
// chalate hain, isliye koi next / server-only import nahi. Login + active check bulane wala karta hai.

import { invalid, text } from "./action-error";
import {
  isRequestKind,
  REQUEST_DETAILS_MAX,
  REQUEST_SOURCE_MAX,
  REQUEST_TITLE_MAX,
  requestKey,
  REQUESTS_PER_DAY,
  type RequestKind,
  type RequestStatus,
} from "./request-rules";

export type NewRequest = { title?: unknown; source?: unknown; category?: unknown; kind?: unknown; details?: unknown };
export type AddResult = { id: number; merged: boolean; votes: number };

/**
 * Nayi request. Wahi character + title pehle se queue mein ho toh nayi nahi banti, member ka +1 lag jaata hai.
 * 24 ghante mein REQUESTS_PER_DAY; ginti INSERT ke andar (ek saath kai click se bhi paar nahi).
 * `priority`: Premium ya server booster (client, 14 Dec), bulane wala decide karta hai.
 */
export async function addRequestCore(db: D1Database, userId: string, raw: NewRequest, opts: { priority: boolean; fromDiscord?: boolean }): Promise<AddResult> {
  const title = text(raw.title, "Who you need", REQUEST_TITLE_MAX);
  const source = text(raw.source, "The title", REQUEST_SOURCE_MAX);
  const details = text(raw.details, "The note", REQUEST_DETAILS_MAX, false);
  const kind: RequestKind = isRequestKind(raw.kind) ? raw.kind : "either";
  const category = typeof raw.category === "string" && raw.category ? raw.category : null;
  if (category && !(await db.prepare("SELECT 1 AS x FROM categories WHERE id = ?1").bind(category).first())) throw invalid("Choose a category from the list.");

  // Same request? (D1 ka lower() sirf ASCII samajhta hai, isliye milana JS mein; khuli requests kam hi hoti hain)
  const { results: open } = await db
    .prepare("SELECT id, title, source_name FROM requests WHERE status IN ('open', 'in-progress') ORDER BY id DESC LIMIT 3000")
    .all<{ id: number; title: string; source_name: string }>();
  const key = `${requestKey(title)}|${requestKey(source)}`;
  const twin = open.find((r) => `${requestKey(r.title)}|${requestKey(r.source_name)}` === key);
  if (twin) return { id: twin.id, merged: true, votes: await setVoteCore(db, userId, twin.id, true) };

  const [inserted] = await db.batch([
    db
      .prepare(
        `INSERT INTO requests (title, source_name, category_id, kind, details, votes, priority, user_id, from_discord)
         SELECT ?1, ?2, ?3, ?4, ?5, 1, ?6, ?7, ?8
         WHERE (SELECT count(*) FROM requests WHERE user_id = ?7 AND created_at > datetime('now', '-1 day')) < ${REQUESTS_PER_DAY}`,
      )
      .bind(title, source, category, kind, details, opts.priority ? 1 : 0, userId, opts.fromDiscord ? 1 : 0),
    // Maangne wale ka apna +1 (upar row bani ho tabhi)
    db.prepare("INSERT INTO request_votes (request_id, user_id) SELECT last_insert_rowid(), ?1 WHERE changes() = 1").bind(userId),
  ]);
  if (!inserted.meta.changes) throw invalid(`You can send ${REQUESTS_PER_DAY} requests a day. +1 the ones already in the queue, or try again tomorrow.`);
  return { id: Number(inserted.meta.last_row_id), merged: false, votes: 1 };
}

/** +1 lagao / hatao. Sirf Queued request pe. Jawab: nayi ginti. */
export async function setVoteCore(db: D1Database, userId: string, id: unknown, on: boolean): Promise<number> {
  if (!Number.isInteger(id) || (id as number) <= 0) throw invalid("That request doesn't exist.");
  const req = await db.prepare("SELECT status FROM requests WHERE id = ?1").bind(id).first<{ status: RequestStatus }>();
  if (!req) throw invalid("That request doesn't exist any more.");
  if (req.status !== "open") throw invalid("Votes are closed: this one is already being cut or done.");
  const [, , row] = await db.batch([
    on
      ? db.prepare("INSERT INTO request_votes (request_id, user_id) VALUES (?1, ?2) ON CONFLICT DO NOTHING").bind(id, userId)
      : db.prepare("DELETE FROM request_votes WHERE request_id = ?1 AND user_id = ?2").bind(id, userId),
    db.prepare("UPDATE requests SET votes = (SELECT count(*) FROM request_votes WHERE request_id = ?1) WHERE id = ?1").bind(id),
    db.prepare("SELECT votes FROM requests WHERE id = ?1").bind(id),
  ]);
  return (row.results[0] as { votes: number } | undefined)?.votes ?? 0;
}
