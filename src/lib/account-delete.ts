// "Delete my account" (Account → Settings). Next import nahi: route + worker.ts ka raat wala cron.
//
// Turant nahi mitta: 7 din baad, aur beech mein login = cancel (auth.ts). Isse galti se / chori hui session se delete
// wapas liya ja sakta hai, aur koi delete + naya login karke roz ki free limit reset nahi kar sakta.
// Sirf seedhe members: team, uploads wale, suspended ya downloads band wale support se (record rehna chahiye).

import { invalid } from "./action-error";

export const DELETE_DAYS = 7;

/** Jo apna account khud delete kar sakta hai. `u` = users ka alias */
const ALLOWED = `u.role = 'user' AND u.status = 'active'
  AND NOT EXISTS (SELECT 1 FROM download_blocks b WHERE b.user_id = u.id)
  AND NOT EXISTS (SELECT 1 FROM packs p WHERE p.uploaded_by = u.id)
  AND NOT EXISTS (SELECT 1 FROM resources r WHERE r.uploaded_by = u.id)
  AND NOT EXISTS (SELECT 1 FROM sources s WHERE s.created_by = u.id)`;

export async function requestDelete(db: D1Database, userId: string) {
  const [marked] = await db.batch([
    db.prepare(`UPDATE users AS u SET delete_after = datetime('now', '+${DELETE_DAYS} days') WHERE u.id = ?1 AND ${ALLOWED}`).bind(userId),
    // Har device se logout. Mark hi na hua ho toh logout bhi nahi
    db.prepare("DELETE FROM sessions WHERE user_id = ?1 AND EXISTS (SELECT 1 FROM users WHERE id = ?1 AND delete_after IS NOT NULL)").bind(userId),
  ]);
  if (!marked.meta.changes) throw invalid("This account can't be deleted from here. Write to support and we do it for you.");
}

/** Raat ka cron: 7 din poore. Downloads ki ginti (creators ke liye) bina naam ke rehti hai */
export async function purgeDeleted(db: D1Database, limit = 50) {
  const due = `SELECT u.id FROM users u WHERE u.delete_after <= CURRENT_TIMESTAMP AND ${ALLOWED} ORDER BY u.delete_after LIMIT ${limit}`;
  const [, gone] = await db.batch([
    db.prepare(`UPDATE download_events SET ip_hash = '' WHERE user_id IN (${due})`),
    // RETURNING: changes() mein cascade wali rows bhi gini jaati hain
    db.prepare(`DELETE FROM users WHERE id IN (${due}) RETURNING id`),
  ]);
  return gone.results.length;
}
