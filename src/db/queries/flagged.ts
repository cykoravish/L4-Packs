import "server-only";
import { ActionError, type Actor } from "@/lib/guard";
import { isOwner } from "@/lib/permissions";
import { parseDbTime } from "../types";
import { getDb } from "../d1";
import { auditAfterChange } from "./audit";

// Flagged downloads (client, 18 Dec): ek network se ek upload pe IP_LIMIT se zyada accounts. Reject nahi hote, owner
// yahan dekh ke tay karta hai: gino (valid) ya mat gino. Ek group = ek upload + ek network + ek din (IST).

export type FlaggedGroup = {
  /** Browser ko group ki pehchaan (asli IP kabhi save hi nahi hota, yeh uska HMAC hai) */
  key: { kind: "pack" | "resource"; id: number; ip: string; day: string };
  title: string;
  /** Upload ka admin page; delete ho chuka toh null */
  href: string | null;
  creator: string | null;
  flagged: number;
  /** Usi network se usi din kitne pehle hi gine gaye (IP_LIMIT tak) */
  counted: number;
  names: string[];
  at: string;
  /** Network ka chhota naam, sirf pehchaan ke liye: "Network 3fa2" */
  network: string;
};

type Row = { kind: "pack" | "resource"; id: number; ip: string; day: string; n: number; counted: number; names: string | null; last: string; title: string | null; live: number; creator: string | null };

const GROUPS = 100;

export async function listFlagged(): Promise<FlaggedGroup[]> {
  const db = await getDb();
  const { results } = await db
    .prepare(
      `SELECT e.item_kind AS kind, e.item_id AS id, e.ip_hash AS ip, e.day, count(*) AS n, max(e.created_at) AS last,
              group_concat(coalesce(u.name, 'Deleted account'), char(31)) AS names, max(cu.name) AS creator,
              (SELECT count(*) FROM download_events v WHERE v.item_kind = e.item_kind AND v.item_id = e.item_id AND v.ip_hash = e.ip_hash
                 AND v.day = e.day AND v.valid = 1) AS counted,
              CASE e.item_kind
                WHEN 'pack' THEN (SELECT coalesce(c.name, p.new_character, 'No character') || ' · ' || s.title FROM packs p
                                  JOIN sources s ON s.id = p.source_id LEFT JOIN characters c ON c.id = p.character_id WHERE p.id = e.item_id)
                ELSE (SELECT r.title FROM resources r WHERE r.id = e.item_id) END AS title,
              CASE e.item_kind WHEN 'pack' THEN EXISTS (SELECT 1 FROM packs WHERE id = e.item_id)
                ELSE EXISTS (SELECT 1 FROM resources WHERE id = e.item_id) END AS live
       FROM download_events e
       LEFT JOIN users u ON u.id = e.user_id
       LEFT JOIN users cu ON cu.id = e.creator_id
       WHERE e.flagged = 1
       GROUP BY e.item_kind, e.item_id, e.ip_hash, e.day
       ORDER BY last DESC
       LIMIT ?1`,
    )
    .bind(GROUPS)
    .all<Row>();
  return results.map((r) => ({
    key: { kind: r.kind, id: r.id, ip: r.ip, day: r.day },
    title: r.title ?? "Deleted upload",
    href: r.live ? `/admin/content/${r.kind === "pack" ? "pack" : "kit"}-${r.id}` : null,
    creator: r.creator,
    flagged: r.n,
    counted: r.counted,
    names: (r.names ?? "").split("\u001f").filter(Boolean),
    at: parseDbTime(r.last).toISOString(),
    network: `Network ${r.ip.slice(0, 4)}`,
  }));
}

/** Overview + Creators page ka notice */
export async function flaggedCount() {
  const db = await getDb();
  const row = await db.prepare("SELECT count(*) AS n FROM download_events WHERE flagged = 1").first<{ n: number }>();
  return row?.n ?? 0;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Ek group ka faisla. `count`: true = valid gino (din ke total mein bhi +), false = flag hatao, invalid hi rahe.
 * Din ka total pehle badalta hai (wo flagged rows gin ke), phir rows: dono ek batch = ek transaction.
 */
export async function reviewFlagged(actor: Actor, key: FlaggedGroup["key"], count: boolean) {
  if (!isOwner(actor)) throw new ActionError("forbidden", "Only the owner can do this.");
  const kind = key?.kind === "pack" || key?.kind === "resource" ? key.kind : null;
  const id = Number(key?.id);
  if (!kind || !Number.isSafeInteger(id) || typeof key.ip !== "string" || !key.ip || typeof key.day !== "string" || !DAY.test(key.day))
    throw new ActionError("invalid", "Reload the page and try again.");

  const db = await getDb();
  const where = "flagged = 1 AND item_kind = ?1 AND item_id = ?2 AND ip_hash = ?3 AND day = ?4";
  const head = await db
    .prepare(
      `SELECT count(*) AS n, CASE ?1 WHEN 'pack' THEN (SELECT coalesce(c.name, p.new_character, 'No character') || ' · ' || s.title FROM packs p
         JOIN sources s ON s.id = p.source_id LEFT JOIN characters c ON c.id = p.character_id WHERE p.id = ?2)
         ELSE (SELECT title FROM resources WHERE id = ?2) END AS title
       FROM download_events WHERE ${where}`,
    )
    .bind(kind, id, key.ip, key.day)
    .first<{ n: number; title: string | null }>();
  if (!head?.n) throw new ActionError("invalid", "These downloads were already reviewed. Reload the page.");

  const [table, column] = kind === "pack" ? ["pack_downloads", "pack_id"] : ["resource_downloads", "resource_id"];
  const at = new Date().toISOString();
  const [, events] = await db.batch([
    // Gino tabhi din ke total mein valid badhta hai. Na gino: total waise hi sahi hai (flagged kabhi valid gina nahi tha)
    db
      .prepare(`UPDATE ${table} SET valid = valid + (SELECT count(*) FROM download_events WHERE ${where}) WHERE ?5 AND ${column} = ?2 AND day = ?4`)
      .bind(kind, id, key.ip, key.day, count ? 1 : 0),
    db
      .prepare(
        `UPDATE download_events SET flagged = 0, valid = ?5, reason = CASE WHEN ?5 = 1 THEN NULL ELSE reason END, reviewed_by = ?6, reviewed_at = ?7
         WHERE ${where}`,
      )
      .bind(kind, id, key.ip, key.day, count ? 1 : 0, actor.id, at),
    auditAfterChange(db, actor, {
      action: count ? "download.count" : "download.skip",
      targetType: kind,
      targetId: String(id),
      targetLabel: head.title ?? "Deleted upload",
      details: { downloads: head.n, day: key.day },
    }),
  ]);
  return { n: events.meta.changes, title: head.title ?? "this upload" };
}
