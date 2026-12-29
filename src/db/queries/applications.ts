import "server-only";
import { ActionError, type Actor } from "@/lib/guard";
import { kindLabel, REAPPLY_DAYS, REASON_MAX, type ApplicationInput, type ApplicationKind, type ApplicationPace, type ApplicationStatus, type ModeratorAnswers, type MyApplication } from "@/lib/application-rules";
import { myApplicationCore, submitApplicationCore } from "@/lib/application-core";
import { isActive, isOwner, isPermission, parsePermissions, staffPermissions, toAccess, trustPermissions, uploadPermissions, type Permission, type Role } from "@/lib/permissions";
import { getDb } from "../d1";
import { parseDbTime } from "../types";
import { auditAfterChange } from "./audit";
import { queueSync } from "@/lib/discord/sync";
import { queueApplicationDm } from "@/lib/discord/notify";
import { readTeam, teamReady } from "@/lib/discord/team";
import { invalid, text } from "./clean";

// Creator applications (Phase 3). Site se koi bhi logged-in user bhejta hai, sirf owner dekhta / decide karta hai.

/** Apply page ke liye: yeh banda abhi bhej sakta hai ya nahi, aur kyon (asli kaam lib/application-core.ts) */
export async function myApplication(actor: Actor): Promise<MyApplication> {
  return myApplicationCore(await getDb(), actor);
}

/** Site ka form. Login zaroori (application Discord account se judti hai). */
export async function submitApplication(actor: Actor, raw: ApplicationInput) {
  return submitApplicationCore(await getDb(), actor, raw);
}

function ownerOnly(actor: Actor) {
  if (!isOwner(actor)) throw new ActionError("forbidden", "Only the owner can do this.");
}

type Row = {
  id: number;
  user_id: string;
  name: string;
  image: string | null;
  role: string;
  permissions: string;
  status_user: string;
  suspended_until: string | null;
  kind: ApplicationKind;
  categories: string;
  links: string;
  sample: string;
  pace: ApplicationPace;
  about: string;
  answers: string;
  from_discord: number;
  status: ApplicationStatus;
  reason: string | null;
  granted: string | null;
  decided_name: string | null;
  decided_at: string | null;
  created_at: string;
};

const COLUMNS = `ap.id, ap.user_id, u.name, u.image, u.role, u.permissions, u.status AS status_user, u.suspended_until,
  ap.kind, ap.categories, ap.links, ap.sample, ap.pace, ap.about, ap.answers, ap.from_discord, ap.status, ap.reason, ap.granted,
  d.name AS decided_name, ap.decided_at, ap.created_at`;
const FROM = `FROM creator_applications ap JOIN users u ON u.id = ap.user_id LEFT JOIN users d ON d.id = ap.decided_by`;

const parseList = (v: string | null) => {
  try {
    const list = JSON.parse(v ?? "[]");
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
};

function parseAnswers(v: string | null): ModeratorAnswers | null {
  try {
    const a = JSON.parse(v ?? "{}") as Partial<ModeratorAnswers>;
    return typeof a.why === "string" ? { timezone: String(a.timezone ?? ""), experience: String(a.experience ?? ""), why: a.why } : null;
  } catch {
    return null;
  }
}

function toApplication(r: Row) {
  const access = toAccess({ role: r.role, permissions: r.permissions, status: r.status_user, suspendedUntil: r.suspended_until });
  return {
    id: r.id,
    user: { id: r.user_id, name: r.name, image: r.image, role: access.role, permissions: access.permissions, active: isActive(access), status: access.status },
    kind: r.kind,
    kindLabel: kindLabel(r.kind),
    categories: parseList(r.categories),
    links: parseList(r.links),
    sample: r.sample,
    pace: r.pace,
    about: r.about,
    answers: parseAnswers(r.answers),
    fromDiscord: r.from_discord === 1,
    status: r.status,
    reason: r.reason,
    granted: parsePermissions(parseList(r.granted)),
    decidedBy: r.decided_name,
    decidedAt: r.decided_at,
    at: parseDbTime(r.created_at).toISOString(),
  };
}
export type Application = ReturnType<typeof toApplication>;

export const APPLICATIONS_PER_PAGE = 25;

export async function listApplications(actor: Actor, { status, q, page }: { status: ApplicationStatus; q: string; page: number }) {
  ownerOnly(actor);
  const db = await getDb();
  const [rows, counts] = await db.batch([
    db
      .prepare(
        `SELECT ${COLUMNS}, count(*) OVER () AS total ${FROM}
         WHERE ap.status = ?1 AND (?2 = '' OR instr(lower(u.name), lower(?2)) > 0)
         ORDER BY ${status === "pending" ? "ap.id ASC" : "ap.id DESC"} LIMIT ?3 OFFSET ?4`,
      )
      .bind(status, q, APPLICATIONS_PER_PAGE, (page - 1) * APPLICATIONS_PER_PAGE),
    db.prepare("SELECT status, count(*) AS n FROM creator_applications GROUP BY status"),
  ]);
  const list = rows.results as (Row & { total: number })[];
  const count = (s: ApplicationStatus) => (counts.results as { status: string; n: number }[]).find((c) => c.status === s)?.n ?? 0;
  return {
    items: list.map(toApplication),
    total: list[0]?.total ?? 0,
    counts: { pending: count("pending"), approved: count("approved"), rejected: count("rejected") },
  };
}

/** Overview ke liye */
export async function waitingApplications() {
  const db = await getDb();
  const row = await db.prepare("SELECT count(*) AS n FROM creator_applications WHERE status = 'pending'").first<{ n: number }>();
  return row?.n ?? 0;
}

export async function getApplication(actor: Actor, id: number) {
  ownerOnly(actor);
  if (!Number.isSafeInteger(id) || id < 1) return null;
  const db = await getDb();
  const [one, earlier] = await db.batch([
    db.prepare(`SELECT ${COLUMNS} ${FROM} WHERE ap.id = ?1`).bind(id),
    // Isi bande ki baaki applications (purane reject wagairah)
    db.prepare("SELECT id, kind, status, created_at FROM creator_applications WHERE user_id = (SELECT user_id FROM creator_applications WHERE id = ?1) AND id <> ?1 ORDER BY id DESC LIMIT 10").bind(id),
  ]);
  const row = one.results[0] as Row | undefined;
  if (!row) return null;
  return {
    ...toApplication(row),
    earlier: (earlier.results as { id: number; kind: ApplicationKind; status: ApplicationStatus; created_at: string }[]).map((e) => ({
      id: e.id,
      kindLabel: kindLabel(e.kind),
      status: e.status,
      at: parseDbTime(e.created_at).toISOString(),
    })),
  };
}

/**
 * Approve: chuni hui permissions (creator = upload, moderator = staff wali) user ki purani permissions mein JUD jaati hain (kuch hatta nahi).
 * Member → Creator; staff / creator ka role waisa hi. Sab ek batch mein: user badla, application approved, audit.
 */
export async function approveApplication(actor: Actor, id: number, picked: readonly Permission[]) {
  ownerOnly(actor);
  const app = await getApplication(actor, Number(id));
  if (!app) throw invalid("Application not found.");
  const mod = app.kind === "moderator";
  // Moderator application = staff permissions, creator = upload permissions (galti se ulta na ho)
  const allowed: Record<string, string> = mod ? staffPermissions : { ...uploadPermissions, ...trustPermissions };
  if (!Array.isArray(picked) || !picked.every(isPermission) || !picked.every((p) => p in allowed)) throw invalid("Invalid permission.");
  if (!picked.length) throw invalid(`Turn on at least one ${mod ? "" : "upload "}permission, or reject the application.`);
  if (app.status !== "pending") throw invalid("This application was already decided.");
  if (app.user.role === "owner") throw invalid("The owner can already upload everything.");
  if (app.user.status === "banned") throw invalid("This account is banned. Unban it first.");

  const db = await getDb();
  const team = teamReady(await readTeam(db));
  // DB ki asli value: neeche UPDATE isi se match karta hai (beech mein kisi ne badla toh kuch nahi hota)
  const raw = await db.prepare("SELECT role, permissions FROM users WHERE id = ?1").bind(app.user.id).first<{ role: string; permissions: string }>();
  if (!raw) throw invalid("User not found.");
  const current = toAccess(raw);
  const before = { role: current.role, permissions: current.permissions };
  const permissions = [...new Set([...before.permissions, ...picked])].sort();
  if (!mod && !permissions.some((p) => p in uploadPermissions)) throw invalid("Turn on at least one upload permission.");
  // Moderator → staff (creator ke uploads rehte hain). Creator: member → creator, baaki waisa
  const role: Role = mod ? (before.role === "owner" ? "owner" : "staff") : before.role === "user" ? "creator" : before.role;
  const at = new Date().toISOString();
  const [user, application] = await db.batch([
    // Permissions beech mein kisi ne badli ho toh kuch nahi hota (purani value se match)
    db
      .prepare(
        `UPDATE users SET role = ?2, permissions = ?3, updated_at = ?4, discord_title = CASE WHEN ?8 = 1 THEN 'moderator' ELSE discord_title END
         WHERE id = ?1 AND role <> 'owner' AND role = ?5 AND permissions = ?6
           AND EXISTS (SELECT 1 FROM creator_applications WHERE id = ?7 AND status = 'pending')`,
      )
      .bind(app.user.id, role, JSON.stringify(permissions), at, raw.role, raw.permissions, app.id, mod ? 1 : 0),
    db
      .prepare("UPDATE creator_applications SET status = 'approved', granted = ?2, decided_by = ?3, decided_at = ?4 WHERE id = ?1 AND status = 'pending' AND changes() > 0")
      .bind(app.id, JSON.stringify([...picked].sort()), actor.id, at),
    auditAfterChange(db, actor, {
      action: "application.approve",
      targetType: "user",
      targetId: app.user.id,
      targetLabel: app.user.name,
      details: { application: app.id, kind: app.kind, granted: [...picked].sort(), before, after: { role, permissions } },
    }),
    // Discord pe Creator role (D2)
    queueSync(db, app.user.id),
    // Discord DM (D4)
    queueApplicationDm(db, { id: app.id, userId: app.user.id, kindLabel: app.kindLabel, moderator: app.kind === "moderator", team }, { approved: true }),
  ]);
  if (user.meta.changes !== 1 || application.meta.changes !== 1) throw invalid("Their account changed meanwhile. Reload the page and try again.");
  return { name: app.user.name, role };
}

export async function rejectApplication(actor: Actor, id: number, rawReason: string) {
  ownerOnly(actor);
  const reason = text(rawReason, "The reason", REASON_MAX);
  const app = await getApplication(actor, Number(id));
  if (!app) throw invalid("Application not found.");
  if (app.status !== "pending") throw invalid("This application was already decided.");
  const db = await getDb();
  const [done] = await db.batch([
    db
      .prepare("UPDATE creator_applications SET status = 'rejected', reason = ?2, decided_by = ?3, decided_at = ?4 WHERE id = ?1 AND status = 'pending'")
      .bind(app.id, reason, actor.id, new Date().toISOString()),
    auditAfterChange(db, actor, {
      action: "application.reject",
      targetType: "user",
      targetId: app.user.id,
      targetLabel: app.user.name,
      details: { application: app.id, kind: app.kind, reason },
    }),
    queueApplicationDm(db, { id: app.id, userId: app.user.id, kindLabel: app.kindLabel, moderator: app.kind === "moderator" }, { approved: false, reason, reapplyDays: REAPPLY_DAYS }),
  ]);
  if (done.meta.changes !== 1) throw invalid("This application was already decided.");
  return app.user.name;
}
