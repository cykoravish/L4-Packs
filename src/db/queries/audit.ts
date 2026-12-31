import "server-only";
import { creatorPlans, discordTitles, type CreatorPlan, type DiscordTitle } from "@/lib/discord/roles";
import type { Actor } from "@/lib/guard";
import { accessDiff, parsePermissions, permissionLabels, type Role } from "@/lib/permissions";
import { formatAgo, formatDay } from "@/lib/utils";
import { getDb } from "../d1";
import { parseDbTime } from "../types";

export type AuditEntry = {
  action: string;
  targetType: string;
  targetId: string;
  targetLabel: string;
  details: Record<string, unknown>;
};

/**
 * Audit ki INSERT, db.batch([...]) mein asli UPDATE / DELETE ke THEEK BAAD rakho.
 * batch = ek transaction, toh badlav aur uska record dono saath hote hain ya dono nahi.
 * changes() = pichhli query ne kitni rows badli: kuch nahi badla toh record bhi nahi banta.
 */
export function auditAfterChange(db: D1Database, actor: Pick<Actor, "id" | "name">, e: AuditEntry) {
  return db
    .prepare(
      `INSERT INTO audit_log (actor_id, actor_name, action, target_type, target_id, target_label, details)
       SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7 WHERE changes() > 0`,
    )
    .bind(actor.id, actor.name, e.action, e.targetType, e.targetId, e.targetLabel, JSON.stringify(e.details));
}

type AuditRow = {
  id: number;
  actor_id: string;
  actor_name: string;
  action: string;
  target_type: string;
  target_id: string;
  target_label: string;
  details: string;
  created_at: string;
  total: number;
};

// Filter chips → action. Browser se sirf naam aata hai (isAuditType)
const types = { all: null, access: "user.access", status: "user.status", logout: "user.logout", application: "application", content: "content", requests: "requests", sponsors: "sponsors" } as const;
export type AuditType = keyof typeof types;
export const isAuditType = (v: unknown): v is AuditType => typeof v === "string" && Object.hasOwn(types, v);

export const AUDIT_PER_PAGE = 50;
export type AuditItem = Awaited<ReturnType<typeof listAudit>>["items"][number];

type AuditFilter = { limit: number; page?: number; type?: AuditType; q?: string; userId?: string | null };

/** Naya pehle. `userId`: sirf us bande pe hue badlav. `q`: karne wale ya jis pe hua, dono mein se kisi ka naam. */
export async function listAudit({ limit, page = 1, type = "all", q = "", userId = null }: AuditFilter) {
  const db = await getDb();
  const { results } = await db
    .prepare(
      `SELECT id, actor_id, actor_name, action, target_type, target_id, target_label, details, created_at, count(*) OVER () AS total
       FROM audit_log
       WHERE (?1 IS NULL OR (target_type = 'user' AND target_id = ?1))
         AND (?2 IS NULL OR action = ?2 OR (?2 = 'user.access' AND action = 'user.discord') OR (?2 = 'application' AND action IN ('application.approve', 'application.reject')) OR (?2 = 'content' AND (target_type IN ('source', 'category', 'pack', 'resource') OR target_id = 'homepage')) OR (?2 = 'requests' AND target_type IN ('request', 'report')) OR (?2 = 'sponsors' AND target_type = 'sponsor'))
         AND (?3 = '' OR instr(lower(actor_name), lower(?3)) > 0 OR instr(lower(target_label), lower(?3)) > 0)
       ORDER BY id DESC LIMIT ?4 OFFSET ?5`,
    )
    .bind(userId, types[type], q, limit, (page - 1) * limit)
    .all<AuditRow>();
  return { items: results.map(toItem), total: results[0]?.total ?? 0 };
}

function toItem(r: Omit<AuditRow, "total">) {
  const time = parseDbTime(r.created_at);
  const self = r.target_type === "user" && r.actor_id === r.target_id;
  return {
    id: r.id,
    actorId: r.actor_id,
    actor: r.actor_name,
    targetHref: targetHref(r),
    // Khud pe kiya (apne devices logout): naam do baar nahi
    target: self ? null : r.target_label,
    at: time.toISOString(),
    when: formatAgo(Date.now() - time.getTime()),
    ...describe(r.action, JSON.parse(r.details), self),
  };
}

/** Discord #staff-log ke liye: `afterId` ke baad wale, purane pehle */
export async function listAuditAfter(afterId: number, limit: number) {
  const db = await getDb();
  const { results } = await db
    .prepare("SELECT id, actor_id, actor_name, action, target_type, target_id, target_label, details, created_at FROM audit_log WHERE id > ?1 ORDER BY id LIMIT ?2")
    .bind(afterId, limit)
    .all<Omit<AuditRow, "total">>();
  return results.map(toItem);
}

export async function lastAuditId() {
  const db = await getDb();
  return (await db.prepare("SELECT COALESCE(MAX(id), 0) AS id FROM audit_log").first<{ id: number }>())?.id ?? 0;
}

function targetHref(r: Omit<AuditRow, "total">) {
  if (r.target_type === "user") return `/admin/users/${r.target_id}`;
  if (r.action.startsWith("person.")) return r.action === "person.delete" ? null : `/admin/sources/people?q=${encodeURIComponent(r.target_label)}`;
  if (r.target_type === "category") return "/admin/sources/categories";
  if (r.target_id === "homepage") return "/admin/content/homepage";
  // Ek hi upload ka record: uska page (trash mein ho tab bhi). Hamesha ke liye delete hua toh link nahi
  if ((r.target_type === "pack" || r.target_type === "resource") && r.action !== "content.purge" && /^\d+$/.test(r.target_id)) return `/admin/content/${r.target_type === "pack" ? "pack" : "kit"}-${r.target_id}`;
  if (r.target_id === "storage" || r.target_type === "file") return "/admin/storage";
  if (r.target_type === "backup") return "/admin/backups";
  if (r.target_type === "discord") return "/admin/discord";
  if (r.target_type === "ticket") return `/admin/tickets/${r.target_id}`;
  if (r.target_id === "downloads") return "/admin/gateway";
  if (r.target_id === "premium") return "/admin/premium";
  if (r.target_type === "settings") return r.target_id === "site" ? "/admin/settings" : r.target_id === "downloads" ? "/admin/gateway" : null;
  if (r.target_type === "sponsor") return r.action === "sponsor.delete" || r.target_id.endsWith("-new") ? "/admin/sponsors" : `/admin/sponsors/${r.target_id}`;
  if (r.target_type === "report") return r.action === "report.delete" ? null : `/admin/reports?q=${encodeURIComponent(r.target_label.replace(/ \(.*\)$/, ""))}&status=all`;
  if (r.target_type === "request") return r.action === "request.delete" ? null : `/admin/requests?q=${encodeURIComponent(r.target_label.replace(/ \(.*\)$/, ""))}&status=all`;
  return r.target_type === "source" && r.action !== "source.delete" ? `/admin/sources/${r.target_id}` : null;
}

// Panel mein 'user' role ka naam "Member" hai (access-editor.tsx)
const roleName: Record<Role, string> = { user: "Member", creator: "Creator", staff: "Staff", owner: "Owner" };

/** Audit row → "{actor} {text} {target}" + neeche chhoti line (kya badla / wajah) */
function describe(action: string, d: Record<string, unknown>, self: boolean): { text: string; note: string | null } {
  if (action === "user.discord") {
    const b = (d.before ?? {}) as { title?: DiscordTitle; plan?: CreatorPlan }, a = (d.after ?? {}) as { title?: DiscordTitle; plan?: CreatorPlan };
    const notes = [
      a.title && b.title !== a.title && `Staff: ${discordTitles[a.title] ?? a.title}`,
      a.plan && b.plan !== a.plan && `Creator: ${creatorPlans[a.plan] ?? a.plan}`,
    ].filter(Boolean);
    return { text: "changed the Discord roles of", note: notes.join(" · ") || null };
  }
  if (action === "user.public-name") return { text: "changed the public name of", note: `${String(d.from)} to ${String(d.to)}` };
  if (action === "user.access") {
    const side = (v: unknown) => {
      const { role = "user", permissions = [] } = (v ?? {}) as { role?: Role; permissions?: unknown };
      return { role, permissions: parsePermissions(permissions) };
    };
    const before = side(d.before), after = side(d.after);
    const { roleChanged, added, removed } = accessDiff(before, after);
    const notes = [
      roleChanged && `${roleName[before.role]} to ${roleName[after.role]}`,
      added.length > 0 && `Added: ${permissionLabels(added).join(", ")}`,
      removed.length > 0 && `Removed: ${permissionLabels(removed).join(", ")}`,
    ].filter(Boolean);
    return { text: "changed the access of", note: notes.join(". ") || null };
  }
  if (action === "user.status") {
    const until = typeof d.until === "string" ? `Until ${formatDay(d.until)}` : null;
    const reason = typeof d.reason === "string" ? d.reason : null;
    const text = d.after === "banned" ? "banned" : d.after === "suspended" ? "suspended" : d.before === "banned" ? "unbanned" : "lifted the suspension of";
    return { text, note: [until, reason].filter(Boolean).join(". ") || null };
  }
  // Creator + moderator applications (queries/applications.ts)
  const applied = d.kind === "moderator" ? "moderator" : "creator";
  if (action === "application.approve") return { text: `approved the ${applied} application of`, note: `Gave: ${permissionLabels(parsePermissions(d.granted)).join(", ")}` };
  if (action === "application.reject") return { text: `rejected the ${applied} application of`, note: String(d.reason) };
  // Flagged downloads (queries/flagged.ts)
  if (action === "download.count" || action === "download.skip") {
    const n = Number(d.downloads);
    return { text: action === "download.count" ? "counted flagged downloads of" : "didn't count flagged downloads of", note: `${n === 1 ? "1 download" : `${n} downloads`} from one network on ${d.day}` };
  }
  if (action === "user.logout") return { text: self ? "logged out their other devices" : "logged out all devices of", note: null };
  // Sources, characters, categories (queries/sources.ts)
  const shown = d.published === true ? "Published" : d.published === false ? "Hidden" : null;
  if (action === "source.create") return { text: "added", note: d.waiting ? "Waiting for approval" : shown };
  if (action === "source.approve") return { text: "approved the title", note: d.upload ? "Together with its first upload" : null };
  if (action === "source.decline") return { text: "kept the title hidden:", note: null };
  if (action === "source.update") {
    const changed = Array.isArray(d.changed) && d.changed.length ? `Changed: ${d.changed.join(", ")}` : null;
    return { text: "edited", note: [shown, changed].filter(Boolean).join(". ") || null };
  }
  if (action === "source.delete") return { text: "deleted", note: null };
  if (action === "character.add") return { text: "added characters to", note: Array.isArray(d.names) ? d.names.join(", ") : null };
  if (action === "character.update") return { text: "edited a character in", note: d.to ? `${d.name} to ${d.to}` : String(d.name) };
  if (action === "character.delete") return { text: "deleted a character from", note: String(d.name) };
  // Packs (queries/packs.ts)
  if (action === "pack.create")
    return {
      text: d.status === "published" ? "published a pack:" : "sent a pack for approval:",
      note: [d.kind, d.duplicate && (d.status === "published" ? "Duplicate allowed" : "Duplicate, asked for an exception")].filter(Boolean).join(". "),
    };
  // Creator Kit (queries/kit.ts)
  if (action === "kit.create")
    return {
      text: d.status === "published" ? `published ${d.what}:` : `sent ${d.what} for approval:`,
      note: Number(d.duplicates) > 0 ? `${d.duplicates} ${d.status === "published" ? "allowed as duplicate" : "marked as duplicate"}` : null,
    };
  // Approval aur My uploads (queries/review.ts). `what`: ek saath kai ho toh "12 sounds"
  if (action === "upload.approve") return { text: `approved ${d.what}:`, note: d.duplicate ? "Duplicate allowed" : null };
  if (action === "upload.reject") return { text: `rejected ${d.what}:`, note: String(d.reason) };
  if (action === "upload.delete") return { text: `moved ${d.what} to the trash:`, note: null };
  if (action === "upload.edit") return { text: d.again ? "fixed and sent again:" : "edited", note: d.files ? "New files" : null };
  // All content + homepage (queries/content.ts, featured.ts)
  if (action === "content.hide") return { text: `hid ${d.what}:`, note: null };
  if (action === "content.show") return { text: `put ${d.what} back on the site:`, note: d.duplicate ? "Duplicate allowed" : null };
  if (action === "content.restore") return { text: `restored ${d.what} from the trash:`, note: null };
  if (action === "content.purge") return { text: `deleted ${d.what} for good:`, note: typeof d.size === "string" ? `${d.size} freed` : null };
  if (action === "featured.update") return { text: `changed the ${d.slot} on the`, note: String(d.change) };
  if (action === "person.update") return { text: "renamed", note: `Was: ${d.from}` };
  if (action === "person.merge") return { text: `merged ${d.from} into`, note: null };
  if (action === "person.delete") return { text: "deleted the cast profile", note: null };
  if (action === "kit.rename") return { text: `renamed the ${d.what}`, note: `Was: ${d.from}` };
  if (action === "kit.remove") return { text: `deleted the ${d.what}`, note: d.to ? `${d.moved} moved to ${d.to}` : null };
  if (action === "kit.group") return { text: `added the ${d.what}`, note: null };
  if (action === "category.update") return { text: "edited the category", note: null };
  if (action === "settings.storage") return { text: "changed the", note: `Total: ${d.total}` };
  if (action === "download.block") return { text: "turned off downloads for", note: typeof d.reason === "string" ? d.reason : null };
  if (action === "download.unblock") return { text: "turned downloads back on for", note: null };
  if (action === "settings.site") return { text: "changed the site settings:", note: [String(d.section), d.on === true ? "On" : d.on === false ? "Off" : null].filter(Boolean).join(". ") };
  if (action === "settings.downloads") return { text: "changed the", note: `Gateway ${d.gateway} · ${d.free}` };
  // Premium (queries/premium.ts)
  if (action === "settings.premium") return { text: "changed the plan:", note: [d.open ? "Open" : "Not open", d.price, d.tiers && `Tiers: ${d.tiers}`].filter(Boolean).join(" · ") };
  if (action === "premium.page") return { text: "connected the Patreon page", note: null };
  if (action === "premium.grant")
    return { text: "gave Premium to", note: [typeof d.until === "string" ? `Until ${formatDay(d.until)}` : "No end date", typeof d.note === "string" && d.note].filter(Boolean).join(". ") };
  if (action === "premium.revoke") return { text: "removed the given Premium of", note: null };
  if (action === "file.delete") return { text: Number(d.count) > 1 ? `deleted ${d.count} unused files:` : "deleted the file", note: `${d.size} freed` };
  // DB backups (queries/backups.ts)
  if (action === "backup.create") return { text: "made a database backup", note: String(d.size) };
  if (action === "backup.download") return { text: "downloaded the database backup", note: String(d.size) };
  // Discord (queries/discord.ts)
  if (action.startsWith("discord.")) {
    const note = typeof d.note === "string" ? d.note : null;
    if (action === "discord.server") return { text: "connected the Discord server", note };
    if (action === "discord.setup") return { text: "set up channels and roles on", note };
    if (action === "discord.automod") return { text: "set up AutoMod on", note };
    if (action === "discord.pings") return { text: "posted the ping picker on", note };
    if (action === "discord.panel") return { text: "posted the request panel on", note };
    if (action === "discord.commands") return { text: "updated the bot commands on", note };
    if (action === "discord.log") return { text: d.on ? "turned on the staff log on" : "turned off the staff log on", note };
    // D2
    if (action === "discord.switch") return { text: `turned ${d.on ? "on" : "off"} ${typeof d.what === "string" ? d.what : "a setting"} on`, note };
    if (action === "discord.sync") return { text: "synced member roles on", note };
    if (action === "discord.categories") return { text: "added category creator roles on", note };
    if (action === "discord.announce") return { text: "retried a title announcement on", note };
    if (action === "discord.panels") return { text: "posted the bot panels on", note };
    if (action === "discord.rules") return { text: "changed the server rules on", note };
  }
  if (action === "category.order") return { text: "changed the order of", note: null };
  // Requests (queries/requests.ts)
  if (action === "request.status")
    return { text: "moved the request", note: [`${d.before} to ${d.after}`, typeof d.reason === "string" && d.reason, d.pack && `Pack #${d.pack}`].filter(Boolean).join(". ") };
  if (action === "request.delete") return { text: "deleted the request", note: null };
  // Sponsors (queries/promos.ts)
  if (action.startsWith("sponsor.")) {
    const where = d.kind === "gateway" ? "gateway sponsor" : "site card";
    if (action === "sponsor.create") return { text: `added the ${where}`, note: d.enabled === false ? "Off for now" : null };
    if (action === "sponsor.update") return { text: `edited the ${where}`, note: d.enabled === false ? "Off" : null };
    if (action === "sponsor.toggle") return { text: d.enabled ? `turned on the ${where}` : `turned off the ${where}`, note: null };
    if (action === "sponsor.delete") return { text: `deleted the ${where}`, note: null };
  }
  // Reports (queries/reports.ts)
  if (action === "ticket.close") return { text: "closed a support ticket", note: typeof d.note === "string" ? d.note : null };
  if (action === "report.status") return { text: "moved the report on", note: [`${d.before} to ${d.after}`, typeof d.note === "string" && d.note].filter(Boolean).join(". ") };
  if (action === "report.delete") return { text: "deleted the report on", note: null };
  return { text: action, note: null };
}
