import "server-only";
import { isPackType, typeLabel } from "@/lib/catalog";
import { ActionError, type Actor } from "@/lib/guard";
import { can, isOwner } from "@/lib/permissions";
import {
  isReportReason,
  isReportStatus,
  NOTICE_DETAILS_MAX,
  NOTICE_LINKS_MAX,
  reasonLabel,
  REPORT_DETAILS_MAX,
  REPORT_NOTE_MAX,
  reportStatusLabel,
  type ReportKind,
  type ReportReason,
  type ReportStatus,
} from "@/lib/report-rules";
import { formatAgo } from "@/lib/utils";
import { getDb } from "../d1";
import { parseDbTime } from "../types";
import { auditAfterChange } from "./audit";
import { invalid, text } from "./clean";

// Reports (Phase 6 step 2): pack page ka "Report a problem" + /dmca ka copyright notice.
// Dono guest bhi bhej sakta hai, isliye spam ki rok: per IP hash limit + poori site ki din ki limit.

const PER_HOUR = 5;
const PER_DAY = 300;
const NOTICES_PER_HOUR = 3;
const NOTICES_PER_DAY = 50;

/** "Denji · Chainsaw Man S1 (Scenepack)": pack delete ho jaye tab bhi report mein naam dikhe */
async function packLabel(db: D1Database, id: number) {
  return db
    .prepare(
      `SELECT p.id, p.host, coalesce(ch.name, p.new_character, '') AS character, s.title, p.season_label AS season, p.type
       FROM packs p
       JOIN sources s ON s.id = p.source_id
       LEFT JOIN characters ch ON ch.id = p.character_id
       WHERE p.id = ?1 AND p.status = 'published' AND p.deleted_at IS NULL`,
    )
    .bind(id)
    .first<{ id: number; host: string; character: string; title: string; season: string | null; type: string }>()
    .then((p) =>
      p ? { ...p, label: `${[p.character, [p.title, p.season].filter(Boolean).join(" ")].filter(Boolean).join(" · ")} (${isPackType(p.type) ? typeLabel[p.type] : p.type})` } : null,
    );
}

/** Purane IP hash mita do (sirf ek din ke liye chahiye the) */
const forgetSenders = (db: D1Database) =>
  db.prepare("UPDATE reports SET sender_hash = NULL WHERE sender_hash IS NOT NULL AND created_at < datetime('now', '-1 day')");

/* ---------------- Site se aane wale ---------------- */

export async function addProblemReport(actor: Actor | null, senderHash: string, body: Record<string, unknown>) {
  const packId = Number(body.pack);
  if (!Number.isInteger(packId) || packId < 1) throw invalid("That pack can't be reported.");
  const reason = body.reason;
  if (!isReportReason(reason) || reason === "copyright") throw invalid("Choose what is wrong.");
  const details = text(body.details, "Details", REPORT_DETAILS_MAX, reason === "other");
  if (reason === "other" && details.length < 4) throw invalid("Tell us a little more about the problem.");

  const db = await getDb();
  const pack = await packLabel(db, packId);
  if (!pack) throw invalid("This pack isn't on the site anymore.");
  if (reason === "link" && pack.host === "r2") throw invalid("Choose what is wrong.");

  const userId = actor?.id ?? null;
  const [, saved] = await db.batch([
    forgetSenders(db),
    // Limit aur "pehle se khuli report" dono INSERT ke andar: ek saath kai click / request bhi limit nahi todte
    db
      .prepare(
        `INSERT INTO reports (kind, pack_id, item_label, reason, details, user_id, sender_hash)
         SELECT 'problem', ?1, ?2, ?3, ?4, ?5, ?6
         WHERE (SELECT count(*) FROM reports WHERE sender_hash = ?6 AND created_at > datetime('now', '-1 hour')) < ${PER_HOUR}
           AND (SELECT count(*) FROM reports WHERE created_at > datetime('now', '-1 day')) < ${PER_DAY}
           AND NOT EXISTS (SELECT 1 FROM reports WHERE pack_id = ?1 AND status = 'open' AND kind = 'problem'
                             AND (sender_hash = ?6 OR (?5 IS NOT NULL AND user_id = ?5)))`,
      )
      .bind(packId, pack.label, reason, details, userId, senderHash),
  ]);
  if (saved.meta.changes) return { already: false };
  // Kuch nahi bana: ya toh isne pehle hi report kiya hai (koi baat nahi, "ok"), ya limit
  const mine = await db
    .prepare("SELECT 1 FROM reports WHERE pack_id = ?1 AND status = 'open' AND kind = 'problem' AND (sender_hash = ?2 OR (?3 IS NOT NULL AND user_id = ?3))")
    .bind(packId, senderHash, userId)
    .first();
  if (mine) return { already: true };
  throw invalid("Too many reports were sent from here. Please try again in an hour.");
}

export type NoticeSaved = { name: string; email: string; work: string; links: string; details: string; label: string };

export async function addCopyrightNotice(actor: Actor | null, senderHash: string, body: Record<string, unknown>): Promise<NoticeSaved> {
  const name = text(body.name, "Your name", 120).replace(/\s+/g, " ");
  const email = text(body.email, "Your email", 200);
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)) throw invalid("That email address doesn't look right.");
  const work = text(body.work, "The work you own", 200);
  const links = typeof body.links === "string" ? body.links.trim().replace(/\r\n/g, "\n") : "";
  if (!links) throw invalid("Add the l4packs.com links you want removed.");
  if (links.length > NOTICE_LINKS_MAX) throw invalid(`The links are too long (max ${NOTICE_LINKS_MAX} characters).`);
  if (!/l4packs\.com/i.test(links)) throw invalid("Add at least one l4packs.com link.");
  const details = typeof body.details === "string" ? body.details.trim() : "";
  if (details.length > NOTICE_DETAILS_MAX) throw invalid(`The extra details are too long (max ${NOTICE_DETAILS_MAX} characters).`);
  const signature = text(body.signature, "Your signature", 120).replace(/\s+/g, " ");
  if (body.goodFaith !== true || body.accurate !== true) throw invalid("Please confirm both statements.");

  const db = await getDb();
  // Pehla /pack/<id> link: admin seedha us pack pe ja sake
  const m = /\/pack\/(\d{1,9})/.exec(links);
  const pack = m ? await packLabel(db, Number(m[1])) : null;
  const label = pack?.label ?? work;

  const [, saved] = await db.batch([
    forgetSenders(db),
    db
      .prepare(
        `INSERT INTO reports (kind, pack_id, item_label, reason, details, contact_name, contact_email, work, links, signature, user_id, sender_hash)
         SELECT 'copyright', ?1, ?2, 'copyright', ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10
         WHERE (SELECT count(*) FROM reports WHERE kind = 'copyright' AND sender_hash = ?10 AND created_at > datetime('now', '-1 hour')) < ${NOTICES_PER_HOUR}
           AND (SELECT count(*) FROM reports WHERE kind = 'copyright' AND created_at > datetime('now', '-1 day')) < ${NOTICES_PER_DAY}`,
      )
      .bind(pack?.id ?? null, label, details, name, email, work, links, signature, actor?.id ?? null, senderHash),
  ]);
  if (!saved.meta.changes) throw invalid("Too many notices were sent. Please try again later, or email us instead.");
  return { name, email, work, links, details, label };
}

/* ---------------- Admin panel ---------------- */

function manager(actor: Actor) {
  if (!can(actor, "report.manage")) throw new ActionError("forbidden", "You don't have permission to do this.");
}

export const REPORTS_PER_PAGE = 25;
export type ReportFilter = ReportStatus | "all";
export type ReportKindFilter = ReportKind | "all";

type Row = {
  id: number;
  kind: ReportKind;
  reason: ReportReason;
  packId: number | null;
  itemLabel: string;
  details: string;
  contactName: string | null;
  contactEmail: string | null;
  work: string | null;
  links: string | null;
  signature: string | null;
  status: ReportStatus;
  note: string | null;
  userId: string | null;
  user: string | null;
  userImage: string | null;
  handledBy: string | null;
  at: string;
  handledAt: string | null;
  /** Pack abhi site pe hai? (published + trash mein nahi) */
  packLive: number;
  /** Is pack ki kul reports (yeh bhi): "history" */
  packReports: number;
  total: number;
};
export type AdminReport = Omit<Row, "total" | "at" | "handledAt"> & { at: string; ago: string; handledAgo: string | null };

/**
 * Copyright notices (naam, email = personal data, aur legal faisla) sirf owner ko.
 * `report.manage` wala staff sirf "problem" reports dekhta hai.
 */
export async function listReports(actor: Actor, opts: { status: ReportFilter; kind: ReportKindFilter; q: string; page: number; pack: number | null }) {
  manager(actor);
  const owner = isOwner(actor);
  const kind = owner ? (opts.kind === "all" ? null : opts.kind) : "problem";
  const status = opts.status === "all" ? null : opts.status;
  const db = await getDb();
  const [rows, counts] = await db.batch([
    db
      .prepare(
        `SELECT r.id, r.kind, r.reason, r.pack_id AS packId, r.item_label AS itemLabel, r.details,
                r.contact_name AS contactName, r.contact_email AS contactEmail, r.work, r.links, r.signature,
                r.status, r.note, r.user_id AS userId, u.name AS user, u.image AS userImage, h.name AS handledBy,
                r.created_at AS at, r.handled_at AS handledAt,
                (p.id IS NOT NULL AND p.status = 'published' AND p.deleted_at IS NULL) AS packLive,
                CASE WHEN r.pack_id IS NULL THEN 1 ELSE (SELECT count(*) FROM reports x WHERE x.pack_id = r.pack_id AND (?5 IS NULL OR x.kind = ?5)) END AS packReports,
                count(*) OVER () AS total
         FROM reports r
         LEFT JOIN packs p ON p.id = r.pack_id
         LEFT JOIN users u ON u.id = r.user_id
         LEFT JOIN users h ON h.id = r.handled_by
         WHERE (?1 IS NULL OR r.status = ?1)
           AND (?5 IS NULL OR r.kind = ?5)
           AND (?6 IS NULL OR r.pack_id = ?6)
           AND (?2 = '' OR instr(lower(r.item_label), ?2) > 0 OR instr(lower(r.details), ?2) > 0
                OR instr(lower(coalesce(r.contact_name, '')), ?2) > 0 OR instr(lower(coalesce(u.name, '')), ?2) > 0)
         ORDER BY CASE r.status WHEN 'open' THEN 0 ELSE 1 END, r.id DESC
         LIMIT ?3 OFFSET ?4`,
      )
      .bind(status, opts.q.toLowerCase(), REPORTS_PER_PAGE, (opts.page - 1) * REPORTS_PER_PAGE, kind, opts.pack),
    db.prepare("SELECT status, count(*) AS n FROM reports WHERE (?1 IS NULL OR kind = ?1) AND (?2 IS NULL OR pack_id = ?2) GROUP BY status").bind(kind, opts.pack),
  ]);
  const list = rows.results as Row[];
  const n = (s: ReportStatus) => (counts.results as { status: ReportStatus; n: number }[]).find((c) => c.status === s)?.n ?? 0;
  const byStatus = { open: n("open"), resolved: n("resolved"), dismissed: n("dismissed") };
  const now = Date.now();
  const ago = (t: string) => formatAgo(now - parseDbTime(t).getTime());
  return {
    items: list.map<AdminReport>(({ at, handledAt, ...r }) => ({
      ...r,
      at: parseDbTime(at).toISOString(),
      ago: ago(at),
      handledAgo: handledAt ? ago(handledAt) : null,
    })),
    total: list[0]?.total ?? 0,
    counts: { ...byStatus, all: byStatus.open + byStatus.resolved + byStatus.dismissed },
  };
}

/** Overview / sidebar ke liye: kitni khuli reports (staff ko sirf problem wali) */
export async function openReportCount(actor: Actor) {
  if (!can(actor, "report.manage")) return 0;
  const db = await getDb();
  const row = await db
    .prepare("SELECT count(*) AS n FROM reports WHERE status = 'open' AND (?1 = 1 OR kind = 'problem')")
    .bind(isOwner(actor) ? 1 : 0)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

async function findReport(actor: Actor, id: unknown) {
  manager(actor);
  const n = Number(id);
  if (!Number.isInteger(n) || n < 1) throw invalid("That report doesn't exist anymore.");
  const db = await getDb();
  const r = await db.prepare("SELECT id, kind, reason, item_label, status FROM reports WHERE id = ?1").bind(n).first<{ id: number; kind: ReportKind; reason: ReportReason; item_label: string; status: ReportStatus }>();
  if (!r || (r.kind === "copyright" && !isOwner(actor))) throw invalid("That report doesn't exist anymore.");
  return { db, r, label: `${r.item_label || "Report"} (${reasonLabel[r.reason]})` };
}

export async function setReportStatus(actor: Actor, id: unknown, status: unknown, rawNote?: unknown) {
  if (!isReportStatus(status)) throw invalid("That can't be saved.");
  const { db, r, label } = await findReport(actor, id);
  const note = text(rawNote ?? "", "The note", REPORT_NOTE_MAX, false) || null;
  if (r.status === status && !note) return;
  const open = status === "open";
  await db.batch([
    db
      .prepare(
        `UPDATE reports SET status = ?2, note = CASE WHEN ?5 = 1 THEN note ELSE ?3 END,
                handled_by = CASE WHEN ?5 = 1 THEN NULL ELSE ?4 END,
                handled_at = CASE WHEN ?5 = 1 THEN NULL ELSE CURRENT_TIMESTAMP END
         WHERE id = ?1`,
      )
      .bind(r.id, status, note, actor.id, open ? 1 : 0),
    auditAfterChange(db, actor, {
      action: "report.status",
      targetType: "report",
      targetId: String(r.id),
      targetLabel: label,
      details: { before: reportStatusLabel[r.status], after: reportStatusLabel[status], ...(note && !open ? { note } : {}) },
    }),
  ]);
}

export async function deleteReport(actor: Actor, id: unknown) {
  const { db, r, label } = await findReport(actor, id);
  await db.batch([
    db.prepare("DELETE FROM reports WHERE id = ?1").bind(r.id),
    auditAfterChange(db, actor, { action: "report.delete", targetType: "report", targetId: String(r.id), targetLabel: label, details: {} }),
  ]);
}
