// Creator application bhejne ka asli kaam. Website (/creators/apply) aur Discord bot (/apply, "Apply as creator")
// dono yahi chalate hain, isliye koi next / server-only import nahi.

import { ActionError, invalid, text } from "./action-error";
import {
  ABOUT_MAX,
  isApplicationKind,
  isPackCategory,
  isUrl,
  kindLabel,
  MAX_LINKS,
  MOD_ANSWER_MAX,
  moderatorPaces,
  paceLabel,
  type ModeratorAnswers,
  REAPPLY_DAYS,
  type ApplicationInput,
  type ApplicationKind,
  type ApplicationPace,
  type ApplicationStatus,
  type MyApplication,
} from "./application-rules";
import { parseDbTime } from "../db/types";
import { can, isActive, packPermissions, permissionLabels, uploadPermissions, type Access } from "./permissions";

const DAY = 86_400_000;
const PER_DAY = 100; // poori site pe ek din mein, spam se list na bhare

export type Applicant = Access & { id: string };

const uploadsOf = (u: Access) => permissionLabels(u.permissions.filter((p) => p in uploadPermissions)).map((l) => l.replace(/^Upload /, ""));

/** Yeh banda abhi bhej sakta hai ya nahi, aur kyon */
export async function myApplicationCore(db: D1Database, user: Applicant): Promise<MyApplication> {
  if (user.role === "owner") return { state: "owner" };
  const last = await db
    .prepare("SELECT kind, status, reason, created_at, decided_at FROM creator_applications WHERE user_id = ?1 ORDER BY id DESC LIMIT 1")
    .bind(user.id)
    .first<{ kind: ApplicationKind; status: ApplicationStatus; reason: string | null; created_at: string; decided_at: string | null }>();
  const uploads = uploadsOf(user);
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

/** Application save. Login zaroori (application Discord account se judti hai). */
export async function submitApplicationCore(db: D1Database, user: Applicant, raw: ApplicationInput, opts: { fromDiscord?: boolean } = {}) {
  if (!isActive(user)) throw new ActionError("forbidden", "Your account can't apply right now.");
  const now = await myApplicationCore(db, user);
  if (now.state === "owner") throw invalid("You're the owner, you can already upload everything.");
  if (now.state === "pending") throw invalid("Your application is already waiting. You hear back soon.");
  if (now.state === "wait") throw invalid(`You can apply again after ${REAPPLY_DAYS} days.`);
  const a = clean(raw);
  try {
    const saved = await db
      .prepare(
        `INSERT INTO creator_applications (user_id, kind, categories, links, sample, pace, about, from_discord)
         SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8
         WHERE (SELECT count(*) FROM creator_applications WHERE created_at > datetime('now', '-1 day')) < ${PER_DAY}`,
      )
      .bind(user.id, a.kind, JSON.stringify(a.categories), JSON.stringify(a.links), a.sample, a.pace, a.about, opts.fromDiscord ? 1 : 0)
      .run();
    if (!saved.meta.changes) throw invalid("Too many applications today. Please try again tomorrow.");
  } catch (e) {
    // Do tab se ek saath bheja: unique index (ek waiting application) ne roka
    if (String((e as Error)?.message).includes("UNIQUE")) throw invalid("Your application is already waiting. You hear back soon.");
    throw e;
  }
  return a;
}

/**
 * Moderator application (sirf Discord ka form). Wahi rules: ek waiting application, reject ke 7 din baad. Jiske paas
 * "Discord moderation" pehle se hai woh apply nahi karta.
 */
export async function submitModeratorApplicationCore(db: D1Database, user: Applicant, raw: { pace: string; links: string[] } & ModeratorAnswers) {
  if (!isActive(user)) throw new ActionError("forbidden", "Your account can't apply right now.");
  if (can(user, "discord.moderate")) throw invalid("You can already moderate the server.");
  const now = await myApplicationCore(db, user);
  if (now.state === "owner") throw invalid("You're the owner, you can already moderate.");
  if (now.state === "pending") throw invalid("Your application is already waiting. You hear back soon.");
  if (now.state === "wait") throw invalid(`You can apply again after ${REAPPLY_DAYS} days.`);
  if (!Object.hasOwn(moderatorPaces, raw.pace)) throw invalid("Choose how active you can be.");
  const answers: ModeratorAnswers = {
    timezone: text(raw.timezone, "Your timezone", 100),
    experience: text(raw.experience, "Your experience", MOD_ANSWER_MAX),
    why: text(raw.why, "Why you", MOD_ANSWER_MAX),
  };
  const links = (raw.links ?? []).map((l) => l.trim()).filter(Boolean);
  if (links.length > MAX_LINKS || !links.every(isUrl)) throw invalid("One of your links doesn't look right.");
  try {
    const saved = await db
      .prepare(
        `INSERT INTO creator_applications (user_id, kind, links, pace, answers, from_discord)
         SELECT ?1, 'moderator', ?2, ?3, ?4, 1
         WHERE (SELECT count(*) FROM creator_applications WHERE created_at > datetime('now', '-1 day')) < ${PER_DAY}`,
      )
      .bind(user.id, JSON.stringify(links), raw.pace, JSON.stringify(answers))
      .run();
    if (!saved.meta.changes) throw invalid("Too many applications today. Please try again tomorrow.");
  } catch (e) {
    if (String((e as Error)?.message).includes("UNIQUE")) throw invalid("Your application is already waiting. You hear back soon.");
    throw e;
  }
  return { kind: "moderator" as const, categories: [] as string[], links, sample: "", pace: raw.pace as ApplicationPace, about: "", answers };
}

type MailApplication = { kind: ApplicationKind; categories: string[]; sample: string; pace: ApplicationPace; answers?: ModeratorAnswers };

/** Client ke Gmail ki chhoti khabar (website + Discord dono). Asli list admin panel mein hai */
export function applicationMail(name: string, a: MailApplication, fromDiscord = false) {
  const cats = a.categories.map((c) => packPermissions[`upload.pack.${c}` as keyof typeof packPermissions]).join(", ");
  const mod = a.kind === "moderator";
  return {
    to: "l4packs.admin@gmail.com",
    from: { name: "L4Packs website", email: "noreply@l4packs.com" },
    subject: `New ${mod ? "moderator" : "creator"} application: ${name}`,
    text: [
      `${name} applied as a ${mod ? "moderator" : "creator"}${fromDiscord ? " (from Discord)" : ""}.`,
      mod ? `Timezone: ${a.answers?.timezone ?? ""}` : `Makes: ${kindLabel(a.kind)}${cats ? ` (${cats})` : ""}`,
      `${mod ? "Active" : "Uploads"}: ${paceLabel(a.kind, a.pace)}`,
      mod ? `Why: ${(a.answers?.why ?? "").slice(0, 300)}` : `Sample: ${a.sample}`,
      "",
      "Approve or reject it at https://l4packs.com/admin/applications",
    ].join("\n"),
  };
}
