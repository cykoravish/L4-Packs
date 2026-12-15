/**
 * Permission ke rules (client 14 Dec, docs/roadmap.md Phase 1). Yahan sirf rules hain, koi DB / server
 * code nahi, isliye browser bhi use karta hai (button chhupane ke liye). Asli rok server pe: lib/guard.ts.
 *
 * - Owner: sab kuch. Use flags ki zarurat nahi.
 * - Creator / staff: sirf jo flags owner ne on kiye. Role sirf naam hai, kisi flag ko apne aap nahi deta.
 * - Final upload approval, sensitive settings, roles + permissions: sirf owner (isOwner), iska flag hai hi
 *   nahi, toh galti se bhi kisi ko nahi diya ja sakta.
 */

export type Role = "user" | "creator" | "staff" | "owner";
export type UserStatus = "active" | "suspended" | "banned";

// Naya resource type aaye toh bas yahan ek line jodo
export const uploadPermissions = {
  "upload.pack": "Scenepacks & clip packs",
  "upload.music": "Music",
  "upload.sfx": "SFX",
  "upload.voice-line": "Voice lines",
  "upload.picture": "Pictures",
  "upload.tutorial": "Tutorials",
} as const;

export const staffPermissions = {
  "content.manage": "Manage content",
  "request.manage": "Manage requests",
  "report.manage": "Manage reports",
  "ticket.manage": "Handle support tickets",
  "user.manage": "Manage users",
} as const;

export type UploadPermission = keyof typeof uploadPermissions;
export type StaffPermission = keyof typeof staffPermissions;
export type Permission = UploadPermission | StaffPermission;

export const isPermission = (p: unknown): p is Permission =>
  typeof p === "string" && (Object.hasOwn(uploadPermissions, p) || Object.hasOwn(staffPermissions, p));

export const permissionLabel = (p: Permission) =>
  p in uploadPermissions ? `Upload ${uploadPermissions[p as UploadPermission].toLowerCase()}`.replace("sfx", "SFX") : staffPermissions[p as StaffPermission];

/** Role / permissions mein kya badla. Confirm popup aur audit log dono yahi dikhate hain. */
export function accessDiff(
  before: { role: Role; permissions: readonly Permission[] },
  after: { role: Role; permissions: readonly Permission[] },
) {
  return {
    roleChanged: before.role !== after.role,
    added: after.permissions.filter((p) => !before.permissions.includes(p)),
    removed: before.permissions.filter((p) => !after.permissions.includes(p)),
  };
}

/** Permission check ke liye user ki itni info chahiye */
export type Access = {
  role: Role;
  permissions: readonly Permission[];
  status: UserStatus;
  suspendedUntil: string | null;
};

type RawAccess = { role?: string | null; permissions?: string | null; status?: string | null; suspendedUntil?: string | null };

/** DB row / browser session (permissions JSON text hai) → Access. Kuch ajeeb mile toh kam se kam access. */
export function toAccess(u: RawAccess): Access {
  let list: unknown = [];
  try {
    list = JSON.parse(u.permissions ?? "[]");
  } catch {}
  const role: Role = u.role === "owner" || u.role === "staff" || u.role === "creator" ? u.role : "user";
  return {
    role,
    permissions: role === "user" || !Array.isArray(list) ? [] : list.filter(isPermission),
    status: u.status === "suspended" || u.status === "banned" ? u.status : "active",
    suspendedUntil: u.suspendedUntil ?? null,
  };
}

/** Suspension ka time nikal gaya toh banda apne aap active, koi cron nahi chahiye */
export function isActive(u: Access): boolean {
  if (u.status === "active") return true;
  return u.status === "suspended" && u.suspendedUntil !== null && Date.parse(u.suspendedUntil) <= Date.now();
}

export const isOwner = (u: Access) => u.role === "owner" && isActive(u);
export const can = (u: Access, p: Permission) => isActive(u) && (u.role === "owner" || u.permissions.includes(p));

/** /admin khol sakta hai? Owner, ya jiske paas kam se kam ek permission ho. Andar kya dikhe: lib/admin-nav.ts */
export const canOpenAdmin = (u: Access) => isOwner(u) || (isActive(u) && u.permissions.length > 0);

/** Kya `actor` is bande ko suspend / ban kar sakta hai? Creators + staff sirf owner ke haath mein. */
export function canModerate(actor: Access & { id: string }, target: { id: string; role: Role }): boolean {
  if (actor.id === target.id || target.role === "owner") return false;
  return isOwner(actor) || (can(actor, "user.manage") && target.role === "user");
}
