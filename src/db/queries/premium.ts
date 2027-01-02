import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { ActionError, type Actor } from "@/lib/guard";
import { connectionHealth, connectPage, readPremium, type PatreonEnv } from "@/lib/patreon";
import { parsePremium, PREMIUM_SQL, type PremiumSettings, type PremiumState } from "@/lib/premium-rules";
import { isOwner } from "@/lib/permissions";
import { queueSync } from "@/lib/discord/sync";
import { getDb } from "../d1";
import { parseDbTime } from "../types";
import { auditAfterChange } from "./audit";

// L4 Premium (Phase 8): admin panel (plan, tiers, members, haath se dena) + account page ka haal.
// Patreon ki saari baat lib/patreon.ts mein.

export const getPatreonEnv = async () => (await getCloudflareContext({ async: true })).env as unknown as PatreonEnv;

const ownerOnly = (actor: Actor) => {
  if (!isOwner(actor)) throw new ActionError("forbidden", "Only the owner can change this.");
};
const iso = (t: string | null) => (t ? parseDbTime(t).toISOString() : null);

/* ---------------- Settings ---------------- */

export async function getPremiumAdmin() {
  const env = await getPatreonEnv();
  const [settings, health] = await Promise.all([readPremium(env.DB), connectionHealth(env)]);
  return { settings, health };
}

/** Overview ki chetavani: Patreon juda tha par connection kharab hai */
export async function premiumProblem() {
  return (await connectionHealth(await getPatreonEnv())).error;
}

/** Browser se aane wale fields. Page aur tiers ki list yahan se nahi badalti (woh Patreon se aati hai) */
export type PremiumInput = Pick<PremiumSettings, "open" | "usd" | "inr" | "period" | "benefits" | "tierIds">;

export async function savePremium(actor: Actor, raw: PremiumInput) {
  ownerOnly(actor);
  const db = await getDb();
  const before = await readPremium(db);
  const next = parsePremium({ ...raw, page: before.page });
  if (next.open && !(next.page && next.tierIds.length)) throw new ActionError("invalid", "Connect the Patreon page and choose a Premium tier first.");
  await db.batch([
    db
      .prepare(
        `INSERT INTO settings (key, value) VALUES ('premium', ?1)
         ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP WHERE value <> excluded.value`,
      )
      .bind(JSON.stringify(next)),
    auditAfterChange(db, actor, {
      action: "settings.premium",
      targetType: "settings",
      targetId: "premium",
      targetLabel: "Premium",
      details: {
        open: next.open,
        price: `${next.usd} / ${next.inr}`,
        tiers: next.page?.tiers.filter((t) => next.tierIds.includes(t.id)).map((t) => t.title).join(", ") ?? "",
      },
    }),
    // Tiers badle: sabka active dobara. Jo ab Premium hain unhe cron turant Patreon se check karega
    db
      .prepare(
        `UPDATE patreon_links SET active = 1 - active, next_check = CASE WHEN active = 0 THEN CURRENT_TIMESTAMP ELSE NULL END
         WHERE active <> (status <> 'declined_patron' AND EXISTS (
           SELECT 1 FROM json_each(patreon_links.tier_ids) t WHERE t.value IN (SELECT value FROM json_each(?1))))`,
      )
      .bind(JSON.stringify(next.tierIds)),
  ]);
}

/** Owner Patreon se wapas aaya (/api/patreon/callback) */
export async function connectPatreonPage(actor: Actor, code: string) {
  ownerOnly(actor);
  const env = await getPatreonEnv();
  const { page } = await connectPage(env, code);
  // connectPage ne abhi settings likhi hain; record alag se (changes() is batch ki apni query ka)
  await env.DB.batch([
    env.DB.prepare("UPDATE settings SET updated_at = CURRENT_TIMESTAMP WHERE key = 'premium'"),
    auditAfterChange(env.DB, actor, { action: "premium.page", targetType: "settings", targetId: "premium", targetLabel: page.name, details: {} }),
  ]);
}

/* ---------------- Members ---------------- */

export const PREMIUM_PAGE = 30;
export type PremiumView = "active" | "linked";
type MemberRow = {
  id: string;
  name: string;
  image: string | null;
  patreon: string | null;
  tier: string | null;
  status: string | null;
  active: number | null;
  cancelled: number | null;
  nextCharge: string | null;
  gift: number;
  giftUntil: string | null;
  premium: number;
  total: number;
};

/** active = abhi Premium, linked = Patreon juda ya diya gaya (khatam wale bhi) */
export async function listPremium({ view, q, page }: { view: PremiumView; q: string; page: number }) {
  const db = await getDb();
  const { results } = await db
    .prepare(
      `SELECT * , count(*) OVER () AS total FROM (
         SELECT u.id, u.name, u.image, l.name AS patreon, l.tier, l.status, l.active, l.cancelled, l.next_charge AS nextCharge,
                g.user_id IS NOT NULL AS gift, g.until AS giftUntil, ${PREMIUM_SQL("u.id")} AS premium
         FROM users u LEFT JOIN patreon_links l ON l.user_id = u.id LEFT JOIN premium_grants g ON g.user_id = u.id
         WHERE (l.user_id IS NOT NULL OR g.user_id IS NOT NULL)
           AND (?1 = '' OR instr(lower(u.name), lower(?1)) > 0 OR instr(lower(l.name), lower(?1)) > 0))
       WHERE ?2 = 'linked' OR premium = 1
       ORDER BY premium DESC, name COLLATE NOCASE LIMIT ?3 OFFSET ?4`,
    )
    .bind(q, view, PREMIUM_PAGE, (page - 1) * PREMIUM_PAGE)
    .all<MemberRow>();
  return {
    total: results[0]?.total ?? 0,
    items: results.map((r) => ({ ...r, nextCharge: iso(r.nextCharge), giftUntil: iso(r.giftUntil) })),
  };
}
export type PremiumMember = Awaited<ReturnType<typeof listPremium>>["items"][number];

export async function premiumTotals() {
  const db = await getDb();
  const row = await db
    .prepare(
      `SELECT (SELECT count(*) FROM users u WHERE ${PREMIUM_SQL("u.id")}) AS premium,
              (SELECT count(*) FROM patreon_links WHERE active = 1 AND valid_until > CURRENT_TIMESTAMP) AS paying,
              (SELECT count(*) FROM premium_grants WHERE until IS NULL OR until > CURRENT_TIMESTAMP) AS gifts,
              (SELECT count(*) FROM patreon_links) AS linked`,
    )
    .first<{ premium: number; paying: number; gifts: number; linked: number }>();
  return row!;
}

/** Ek member ka haal: account page aur admin ka user page */
export async function premiumState(userId: string): Promise<PremiumState & { gift: { until: string | null; note: string } | null }> {
  const db = await getDb();
  const row = await db
    .prepare(
      `SELECT ${PREMIUM_SQL("?1")} AS premium, l.user_id AS linked, l.name, l.tier, l.status, l.active, l.cancelled, l.next_charge AS nextCharge,
              g.user_id AS gift, g.until, g.note
       FROM (SELECT 1) LEFT JOIN patreon_links l ON l.user_id = ?1
       LEFT JOIN premium_grants g ON g.user_id = ?1 AND (g.until IS NULL OR g.until > CURRENT_TIMESTAMP)`,
    )
    .bind(userId)
    .first<{ premium: number; linked: string | null; name: string; tier: string; status: string; active: number; cancelled: number; nextCharge: string | null; gift: string | null; until: string | null; note: string }>();
  return {
    premium: row?.premium === 1,
    patreon: row?.linked ? { name: row.name, tier: row.tier, status: row.status, active: row.active === 1, cancelled: row.cancelled === 1, nextCharge: iso(row.nextCharge) } : null,
    gift: row?.gift ? { until: iso(row.until), note: row.note } : null,
  };
}

/** Member khud Patreon hataye: Premium turant band (Patreon pe subscription chalti rehti hai) */
export async function disconnectPatreon(userId: string) {
  const db = await getDb();
  await db.batch([db.prepare("DELETE FROM patreon_links WHERE user_id = ?1").bind(userId), queueSync(db, userId)]);
}

const DAY = 86_400_000;

/** Owner haath se Premium de. `days` null = koi end date nahi. Pehle se diya ho toh naya wala chalta hai */
export async function grantPremium(actor: Actor, userId: string, days: number | null, note: string) {
  ownerOnly(actor);
  if (days !== null && !(Number.isInteger(days) && days >= 1 && days <= 3650)) throw new ActionError("invalid", "Choose how long.");
  const db = await getDb();
  const user = await db.prepare("SELECT name, role FROM users WHERE id = ?1").bind(userId).first<{ name: string; role: string }>();
  if (!user) throw new ActionError("invalid", "User not found.");
  if (user.role === "owner") throw new ActionError("invalid", "The owner already has unlimited downloads.");
  const until = days === null ? null : new Date(Date.now() + days * DAY).toISOString().slice(0, 19).replace("T", " ");
  const why = typeof note === "string" ? note.trim().slice(0, 300) : "";
  await db.batch([
    db
      .prepare(
        `INSERT INTO premium_grants (user_id, until, note, granted_by) VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT (user_id) DO UPDATE SET until = ?2, note = ?3, granted_by = ?4, created_at = CURRENT_TIMESTAMP`,
      )
      .bind(userId, until, why, actor.id),
    auditAfterChange(db, actor, { action: "premium.grant", targetType: "user", targetId: userId, targetLabel: user.name, details: { until: iso(until), note: why } }),
    queueSync(db, userId),
  ]);
}

export async function revokePremium(actor: Actor, userId: string) {
  ownerOnly(actor);
  const db = await getDb();
  const user = await db.prepare("SELECT name FROM users WHERE id = ?1").bind(userId).first<{ name: string }>();
  if (!user) throw new ActionError("invalid", "User not found.");
  await db.batch([
    db.prepare("DELETE FROM premium_grants WHERE user_id = ?1").bind(userId),
    auditAfterChange(db, actor, { action: "premium.revoke", targetType: "user", targetId: userId, targetLabel: user.name, details: {} }),
    queueSync(db, userId),
  ]);
}
