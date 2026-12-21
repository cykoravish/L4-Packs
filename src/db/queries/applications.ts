import "server-only";
import { ActionError, type Actor } from "@/lib/guard";
import {
  ABOUT_MAX,
  applicationKinds,
  isApplicationKind,
  isPackCategory,
  isUrl,
  MAX_LINKS,
  REAPPLY_DAYS,
  REASON_MAX,
  type ApplicationInput,
  type ApplicationKind,
  type ApplicationPace,
  type ApplicationStatus,
  type MyApplication,
} from "@/lib/application-rules";
import { isActive, isOwner, isPermission, parsePermissions, permissionLabels, toAccess, uploadPermissions, type Permission, type Role } from "@/lib/permissions";
import { getDb } from "../d1";
import { parseDbTime } from "../types";
import { auditAfterChange } from "./audit";
import { queueSync } from "@/lib/discord/sync";
import { invalid, text } from "./clean";

// Creator applications (Phase 3). Site se koi bhi logged-in user bhejta hai, sirf owner dekhta / decide karta hai.

const DAY = 86_400_000;
const PER_DAY = 100; // poori site pe ek din mein, spam se list na bhare

const uploadsOf = (u: { role: Role; permissions: readonly Permission[] }) =>
  permissionLabels(u.permissions.filter((p) => p in uploadPermissions)).map((l) => l.replace(/^Upload /, ""));

/** Apply page ke liye: yeh banda abhi bhej sakta hai ya nahi, aur kyon */
export async function myApplication(actor: Actor): Promise<MyApplication> {
  if (actor.role === "owner") return { state: "owner" };
  const db = await getDb();
  const last = await db
    .prepare("SELECT kind, status, reason, created_at, decided_at FROM creator_applications WHERE user_id = ?1 ORDER BY id DESC LIMIT 1")
    .bind(actor.id)
    .first<{ kind: ApplicationKind; status: ApplicationStatus; reason: string | null; created_at: string; decided_at: string | null }>();
  const uploads = uploadsOf(actor);
  if (last?.status === "pending") return { state: "pending", kind: last.kind, at: parseDbTime(last.created_at).toISOString(), uploads };
  if (last?.status === "rejected") {
    const again = Date.parse(last.decided_at ?? "") + REAPPLY_DAYS * DAY;
    if (again > Date.now()) return { state: "wait", reason: last.reason ?? "", again: new Date(again).toISOString(), uploads };
    return { state: "open", uploads, rejected: { reason: last.reason ?? "" } };
  }
  return { state: "open", uploads, rejected: null };
}

function clean(raw: ApplicationInput) {
  if (!raw || typeof raw !== "object") throw invalid("Fill in the form first.");
  if (!isApplicationKind(raw.kind)) throw invalid("Choose what you make.");
  const categories = raw.kind === "packs" ? [...new Set(Array.isArray(raw.categories) ? raw.categories : [])] : [];
  if (raw.kind === "packs" && (!categories.length || !categories.every(isPackCategory))) throw invalid("Pick the categories you cut.");
  const links = (Array.isArray(raw.links) ? raw.links : []).map((l) => text(l, "A link", 300, false)).filter(Boolean);
  if (!links.length) throw invalid("Add at least one link to your work.");
  if (links.length > MAX_LINKS || !links.every(isUrl)) throw invalid("One of your links doesn't look right.");
  const sample = text(raw.sample, "The sample link", 300);
  if (!isUrl(sample)) throw invalid("The sample link doesn't look right.");
  if (typeof raw.pace !== "string" || !["weekly", "monthly", "sometimes"].includes(raw.pace)) throw invalid("Choose how often you can upload.");
  const about = text(raw.about, "About you", ABOUT_MAX, false);
  return { kind: raw.kind, categories, links, sample, pace: raw.pace as ApplicationPace, about };
}

/** Site ka form. Login zaroori (application Discord account se judti hai). */
export async function submitApplication(actor: Actor, raw: ApplicationInput) {
  if (!isActive(actor)) throw new ActionError("forbidden", "Your account can't apply right now.");
  const now = await myApplication(actor);
  if (now.state === "owner") throw invalid("You're the owner, you can already upload everything.");
  if (now.state === "pending") throw invalid("Your application is already waiting. You hear back soon.");
  if (now.state === "wait") throw invalid(`You can apply again after ${REAPPLY_DAYS} days.`);
  const a = clean(raw);

  const db = await getDb();
  try {
    const saved = await db
      .prepare(
        `INSERT INTO creator_applications (user_id, kind, categories, links, sample, pace, about)
         SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7
         WHERE (SELECT count(*) FROM creator_applications WHERE created_at > datetime('now', '-1 day')) < ${PER_DAY}`,
      )
      .bind(actor.id, a.kind, JSON.stringify(a.categories), JSON.stringify(a.links), a.sample, a.pace, a.about)
      .run();
    if (!saved.meta.changes) throw invalid("Too many applications today. Please try again tomorrow.");
  } catch (e) {
    // Do tab se ek saath bheja: unique index (ek waiting application) ne roka
    if (String((e as Error)?.message).includes("UNIQUE")) throw invalid("Your application is already waiting. You hear back soon.");
    throw e;
  }
  return a;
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
  from_discord: number;
  status: ApplicationStatus;
  reason: string | null;
  granted: string | null;
  decided_name: string | null;
  decided_at: string | null;
  created_at: string;
};

const COLUMNS = `ap.id, ap.user_id, u.name, u.image, u.role, u.permissions, u.status AS status_user, u.suspended_until,
  ap.kind, ap.categories, ap.links, ap.sample, ap.pace, ap.about, ap.from_discord, ap.status, ap.reason, ap.granted,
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

function toApplication(r: Row) {
  const access = toAccess({ role: r.role, permissions: r.permissions, status: r.status_user, suspendedUntil: r.suspended_until });
  return {
    id: r.id,
    user: { id: r.user_id, name: r.name, image: r.image, role: access.role, permissions: access.permissions, active: isActive(access), status: access.status },
    kind: r.kind,
    kindLabel: applicationKinds[r.kind].label,
    categories: parseList(r.categories),
    links: parseList(r.links),
    sample: r.sample,
    pace: r.pace,
    about: r.about,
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
      kindLabel: applicationKinds[e.kind].label,
      status: e.status,
      at: parseDbTime(e.created_at).toISOString(),
    })),
  };
}

/**
 * Approve: chuni hui upload permissions user ki purani permissions mein JUD jaati hain (kuch hatta nahi).
 * Member → Creator; staff / creator ka role waisa hi. Sab ek batch mein: user badla, application approved, audit.
 */
export async function approveApplication(actor: Actor, id: number, picked: readonly Permission[]) {
  ownerOnly(actor);
  if (!Array.isArray(picked) || !picked.every(isPermission) || !picked.every((p) => p in uploadPermissions)) throw invalid("Invalid permission.");
  if (!picked.length) throw invalid("Turn on at least one upload permission, or reject the application.");
  const app = await getApplication(actor, Number(id));
  if (!app) throw invalid("Application not found.");
  if (app.status !== "pending") throw invalid("This application was already decided.");
  if (app.user.role === "owner") throw invalid("The owner can already upload everything.");
  if (app.user.status === "banned") throw invalid("This account is banned. Unban it first.");

  const db = await getDb();
  // DB ki asli value: neeche UPDATE isi se match karta hai (beech mein kisi ne badla toh kuch nahi hota)
  const raw = await db.prepare("SELECT role, permissions FROM users WHERE id = ?1").bind(app.user.id).first<{ role: string; permissions: string }>();
  if (!raw) throw invalid("User not found.");
  const current = toAccess(raw);
  const before = { role: current.role, permissions: current.permissions };
  const permissions = [...new Set([...before.permissions, ...picked])].sort();
  const role: Role = before.role === "user" ? "creator" : before.role;
  const at = new Date().toISOString();
  const [user, application] = await db.batch([
    // Permissions beech mein kisi ne badli ho toh kuch nahi hota (purani value se match)
    db
      .prepare(
        `UPDATE users SET role = ?2, permissions = ?3, updated_at = ?4
         WHERE id = ?1 AND role <> 'owner' AND role = ?5 AND permissions = ?6
           AND EXISTS (SELECT 1 FROM creator_applications WHERE id = ?7 AND status = 'pending')`,
      )
      .bind(app.user.id, role, JSON.stringify(permissions), at, raw.role, raw.permissions, app.id),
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
  ]);
  if (done.meta.changes !== 1) throw invalid("This application was already decided.");
  return app.user.name;
}
