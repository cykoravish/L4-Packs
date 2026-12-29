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

// Packs: har category ki alag permission (client, 15 Dec), scenepack + clip pack dono ke liye.
// Key ka aakhri hissa = category id (categories table)
export const packPermissions = {
  "upload.pack.anime": "Anime",
  "upload.pack.movie": "Movies",
  "upload.pack.series": "TV series",
  "upload.pack.game": "Games",
  "upload.pack.manga": "Manga",
  "upload.pack.sports": "Sports",
  "upload.pack.streamer": "Streamers",
  "upload.pack.kpop": "K-Pop",
  "upload.pack.actor": "Actors",
  "upload.pack.celebrity": "Celebrities",
} as const;

// Naya resource type aaye toh bas yahan ek line jodo
export const resourcePermissions = {
  "upload.music": "Music",
  "upload.sfx": "SFX",
  "upload.voice-line": "Voice lines",
  "upload.picture": "Pictures",
  "upload.overlay": "Overlays",
  "upload.tutorial": "Tutorials",
} as const;

export const uploadPermissions = { ...packPermissions, ...resourcePermissions } as const;

/**
 * Upload karne walon ke do alag haq (client, 27 Dec). Kahan upload kar sakte hain woh upar wali permissions hi tay karti hain.
 * publish.direct: bina owner ke approve kiye live. Owner Settings se sabke liye band bhi kar sakta hai (db/queries/publish.ts).
 */
export const trustPermissions = {
  "publish.direct": "Publish without approval",
  "upload.bulk": "Upload in bulk",
} as const;

export const staffPermissions = {
  "content.manage": "Manage content",
  "request.manage": "Manage requests",
  "report.manage": "Manage reports",
  "ticket.manage": "Handle support tickets",
  "user.manage": "Manage users",
  // Discord staff commands (client, 22 Dec). Moderate = ban, kick, timeout, warn, purge, lock, lockdown, antiraid…
  // Manage = syncroles, announce, health. Owner ko sab.
  "discord.moderate": "Discord moderation",
  "discord.manage": "Discord management",
} as const;

export type PackPermission = keyof typeof packPermissions;
export type ResourcePermission = keyof typeof resourcePermissions;
export type UploadPermission = PackPermission | ResourcePermission;
export type StaffPermission = keyof typeof staffPermissions;
export type TrustPermission = keyof typeof trustPermissions;
export type Permission = UploadPermission | TrustPermission | StaffPermission;

export const isPermission = (p: unknown): p is Permission =>
  typeof p === "string" && (Object.hasOwn(uploadPermissions, p) || Object.hasOwn(trustPermissions, p) || Object.hasOwn(staffPermissions, p));

const allPacks = Object.keys(packPermissions) as PackPermission[];

/**
 * DB / audit log ki list → asli permissions. 15 Dec se pehle saare packs ki ek hi permission thi
 * ("upload.pack"): purani rows mein mile toh matlab har category.
 */
export const parsePermissions = (list: unknown): Permission[] =>
  Array.isArray(list) ? [...new Set(list.flatMap((p) => (p === "upload.pack" ? allPacks : isPermission(p) ? [p] : [])))] : [];

/** Dikhane wale naam. Pack categories ek hi naam mein: "Upload all packs" ya "Upload packs (Anime, Movies)". */
export function permissionLabels(permissions: readonly Permission[]): string[] {
  const packs = allPacks.filter((p) => permissions.includes(p));
  const labels: string[] = [];
  if (packs.length) labels.push(packs.length === allPacks.length ? "Upload all packs" : `Upload packs (${packs.map((p) => packPermissions[p]).join(", ")})`);
  for (const p of permissions) {
    if (p in resourcePermissions) labels.push(`Upload ${resourcePermissions[p as ResourcePermission].toLowerCase()}`.replace("sfx", "SFX"));
    else if (p in trustPermissions) labels.push(trustPermissions[p as TrustPermission]);
    else if (p in staffPermissions) labels.push(staffPermissions[p as StaffPermission]);
  }
  return labels;
}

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
    permissions: role === "user" ? [] : parsePermissions(list),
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

/** Is category (anime, movie…) mein pack upload kar sakta hai? Anjaan category = nahi (owner ko chhod ke). */
export const canUploadPack = (u: Access, categoryId: string) => can(u, `upload.pack.${categoryId}` as PackPermission);
/** Kam se kam ek category mein pack upload kar sakta hai */
export const canUploadAnyPack = (u: Access) => allPacks.some((p) => can(u, p));

/**
 * Is category mein naya title jod sakta hai? (client, 17 Dec: creators apni categories mein.) Voice lines aur pictures
 * ki permission har category ke liye hai. Site pe owner ke approve karne ke baad (db/queries/sources.ts).
 */
export const canAddTitle = (u: Access, categoryId: string) =>
  can(u, "content.manage") || can(u, "upload.voice-line") || can(u, "upload.picture") || canUploadPack(u, categoryId);
export const canAddTitles = (u: Access) => canUploadAnyPack(u) || canAddTitle(u, "");

/** /admin khol sakta hai? Owner, ya jiske paas kam se kam ek permission ho. Andar kya dikhe: lib/admin-nav.ts */
export const canOpenAdmin = (u: Access) => isOwner(u) || (isActive(u) && u.permissions.some((p) => !(p in trustPermissions)));

/** Kya `actor` is bande ko suspend / ban kar sakta hai? Creators + staff sirf owner ke haath mein. */
export function canModerate(actor: Access & { id: string }, target: { id: string; role: Role }): boolean {
  if (actor.id === target.id || target.role === "owner") return false;
  return isOwner(actor) || (can(actor, "user.manage") && target.role === "user");
}
