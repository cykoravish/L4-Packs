import { can, canAddTitles, canUploadAnyPack, isOwner, resourcePermissions, uploadPermissions, type Access, type Permission, type ResourcePermission, type UploadPermission } from "./permissions";

/**
 * Admin panel ka sidebar (client spec §19). Kaun sa item kise dikhta hai `access` tay karta hai.
 * Yeh sirf dikhane ke liye hai: har page khud requireAdmin() se check karta hai.
 * Naya section bane: page banao, phir yahan `ready: true`. Tab tak "Soon" dikhta hai, link nahi banta.
 */

// "panel" = jo bhi panel khol sakta hai, "upload.pack" = kam se kam ek category mein pack upload kar sakta hai,
// "upload.any" = kuch bhi upload kar sakta hai (My uploads), "title.add" = naya title jod sakta hai
export type AdminAccess = Permission | "owner" | "panel" | "upload.pack" | "upload.any" | "title.add";

type Item = { key: string; label: string; href: string; access: AdminAccess; ready?: boolean };

const groups = [
  { title: "", items: [{ key: "overview", label: "Overview", href: "/admin", access: "panel", ready: true }] },
  {
    title: "Content",
    items: [
      { key: "upload", label: "Upload", href: "/admin/upload/pack", access: "owner", ready: true },
      { key: "content", label: "All content", href: "/admin/content", access: "content.manage", ready: true },
      { key: "sources", label: "Sources & categories", href: "/admin/sources", access: "content.manage", ready: true },
      { key: "genres", label: "Genres & folders", href: "/admin/genres", access: "content.manage", ready: true },
      { key: "approvals", label: "Upload approvals", href: "/admin/approvals", access: "owner", ready: true },
      { key: "requests", label: "Requests", href: "/admin/requests", access: "request.manage", ready: true },
      { key: "reports", label: "Reports", href: "/admin/reports", access: "report.manage", ready: true },
    ],
  },
  {
    title: "Community",
    items: [
      { key: "users", label: "Users", href: "/admin/users", access: "user.manage", ready: true },
      { key: "creators", label: "Creators", href: "/admin/creators", access: "owner", ready: true },
      { key: "applications", label: "Applications", href: "/admin/applications", access: "owner", ready: true },
      { key: "roles", label: "Roles & permissions", href: "/admin/roles", access: "owner", ready: true },
      { key: "messages", label: "Messages", href: "/admin/messages", access: "owner", ready: true },
      { key: "tickets", label: "Support tickets", href: "/admin/tickets", access: "ticket.manage", ready: true },
    ],
  },
  {
    title: "Monetization",
    items: [
      { key: "downloads", label: "Downloads", href: "/admin/downloads", access: "owner", ready: true },
      { key: "premium", label: "Premium", href: "/admin/premium", access: "owner", ready: true },
      { key: "sponsors", label: "Sponsors & ads", href: "/admin/sponsors", access: "owner", ready: true },
      { key: "gateway", label: "Download gateway", href: "/admin/gateway", access: "owner", ready: true },
    ],
  },
  {
    title: "System",
    items: [
      { key: "analytics", label: "Analytics", href: "/admin/analytics", access: "owner", ready: true },
      { key: "storage", label: "Storage", href: "/admin/storage", access: "owner", ready: true },
      { key: "usage", label: "Cloudflare usage", href: "/admin/usage", access: "owner", ready: true },
      { key: "backups", label: "Backups", href: "/admin/backups", access: "owner", ready: true },
      { key: "discord", label: "Discord", href: "/admin/discord", access: "owner", ready: true },
      { key: "audit", label: "Audit log", href: "/admin/audit", access: "owner", ready: true },
      { key: "settings", label: "Settings", href: "/admin/settings", access: "content.manage", ready: true },
    ],
  },
] as const satisfies { title: string; items: readonly Item[] }[];

export type AdminKey = (typeof groups)[number]["items"][number]["key"] | "upload.pack" | ResourcePermission | "my-uploads" | "my-stats";
/** Sidebar ke item pe chhoti ginti: kitni cheezein admin ka intezaar kar rahi hain */
export type Waiting = Partial<Record<AdminKey, number>>;
export type AdminNavItem = { key: AdminKey; label: string; href: string; ready: boolean };
export type AdminNavGroup = { title: string; items: AdminNavItem[] };

/** Kuch bhi upload kar sakta hai (owner ko chhod ke yahi "creator panel" hai) */
export const canUploadAny = (u: Access) => (Object.keys(uploadPermissions) as UploadPermission[]).some((p) => can(u, p));
export const hasAdminAccess = (u: Access, access: AdminAccess) =>
  access === "panel" ? true : access === "owner" ? isOwner(u) : access === "upload.pack" ? canUploadAnyPack(u) : access === "upload.any" ? canUploadAny(u) : access === "title.add" ? canAddTitles(u) : can(u, access);

export type UploadSection = { key: "upload.pack" | ResourcePermission; label: string; href: string };
/** Yeh banda kya-kya upload kar sakta hai. Pack ki category form ke andar chunte hain, isliye packs ka ek hi. */
export function uploadSections(u: Access): UploadSection[] {
  const kit = (Object.keys(resourcePermissions) as ResourcePermission[]).filter((p) => can(u, p));
  return [
    ...(canUploadAnyPack(u) ? [{ key: "upload.pack" as const, label: "Packs & intros", href: "/admin/upload/pack" }] : []),
    ...kit.map((key) => ({ key, label: resourcePermissions[key], href: `/admin/upload/${key.slice("upload.".length)}` })),
  ];
}

/** Is bande ka sidebar. Creator ko sirf uske upload sections + My uploads (client spec §5, §19). */
export function adminNav(u: Access): AdminNavGroup[] {
  const nav: AdminNavGroup[] = groups.map((g) => ({
    title: g.title,
    items: (g.items as readonly Item[])
      .filter((i) => hasAdminAccess(u, i.access))
      .map((i) => ({ key: i.key as AdminKey, label: i.label, href: i.href, ready: i.ready ?? false })),
  }));
  const uploads = uploadSections(u);
  // Owner ke liye ek hi "Upload" item hai (Content group mein), isliye yeh group use nahi dikhta
  if (!isOwner(u) && uploads.length) {
    // Client (18 Dec): Overview + My analytics ek hi page "My analytics", panel mein sabse upar (/admin)
    nav[0].items[0] = { key: "my-stats", label: "My analytics", href: "/admin", ready: true };
    nav.splice(1, 0, {
      title: "Upload",
      items: [
        ...uploads.map((s) => ({ ...s, ready: true })),
        { key: "my-uploads", label: "My uploads", href: "/admin/uploads", ready: true },
        // Content manager ke paas "Sources & categories" pehle se hai, wahi page
        ...(canAddTitles(u) && !can(u, "content.manage") ? [{ key: "sources" as const, label: "My titles", href: "/admin/sources", ready: true }] : []),
      ],
    });
  }
  return nav.filter((g) => g.items.length > 0);
}
