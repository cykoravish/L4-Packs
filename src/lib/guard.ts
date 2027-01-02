import "server-only";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { ActionError } from "./action-error";
import { hasAdminAccess, type AdminAccess } from "./admin-nav";
import { getAuth } from "./auth";
import { can, canOpenAdmin, isActive, isOwner, toAccess, type Access, type Permission } from "./permissions";

/**
 * Server ke guards. Har admin page, server action aur route ki pehli line inme se ek honi chahiye:
 * browser mein button chhupana security nahi hai.
 */

/** `name` = Discord ka naam (audit log), `credit` = jo naam site pe uploads ke saath dikhta hai */
export type Actor = Access & { id: string; name: string; credit: string; sessionId: string; loginAt: number };

// ActionError ab action-error.ts mein (Discord bot bhi use karta hai, wahan next import nahi chalta)
export { ActionError };

/**
 * Abhi ka user, seedha D1 se (koi cookie cache kabhi on ho jaye tab bhi):
 * permission hatate hi agla hi action ruk jaaye. Ek request mein ek hi baar chalta hai.
 */
export const getActor = cache(async (): Promise<Actor | null> => {
  // headers() pehle: build ke waqt page yahin "dynamic" ho jaata hai. Warna bina .dev.vars wale computer pe auth secret maangta aur build rukta
  const h = await headers();
  const auth = await getAuth();
  const session = await auth.api.getSession({ headers: h, query: { disableCookieCache: true } });
  if (!session) return null;
  const access = toAccess(session.user);
  // Ban ke waqt sessions delete hote hain; yeh doosri rok hai
  if (access.status === "banned") return null;
  return {
    id: session.user.id,
    name: session.user.name,
    credit: (session.user.displayName || session.user.name).slice(0, 40),
    sessionId: session.session.id,
    loginAt: new Date(session.session.createdAt).getTime(),
    ...access,
  };
});

/** Login + suspended nahi */
export async function requireUser(): Promise<Actor> {
  const actor = await getActor();
  if (!actor) throw new ActionError("login-required", "Please log in first.");
  if (!isActive(actor)) throw new ActionError("suspended", "Your account is suspended.");
  return actor;
}

export async function requirePermission(permission: Permission): Promise<Actor> {
  const actor = await requireUser();
  if (!can(actor, permission)) throw new ActionError("forbidden", "You don't have permission to do this.");
  return actor;
}

/** Upload approval, sensitive settings, roles + permissions */
export async function requireOwner(): Promise<Actor> {
  const actor = await requireUser();
  if (!isOwner(actor)) throw new ActionError("forbidden", "Only the owner can do this.");
  return actor;
}

/**
 * Sensitive badlav (permissions, suspend / ban, log out) se pehle: login 30 min se purana ho toh Discord se
 * dobara confirm. Kisi ne 30 din purani session cookie chura li ho tab bhi woh kuch badal nahi sakta.
 */
const FRESH_MS = 30 * 60_000;
export const isFresh = (actor: Actor) => Date.now() - actor.loginAt < FRESH_MS;
export function requireFresh(actor: Actor) {
  if (!isFresh(actor)) throw new ActionError("fresh-login", "Confirm it's you with Discord, then try again.");
}

/**
 * Admin PAGES ke liye (actions / routes upar wale guards use karein). Guest → login card, login ke baad
 * wapas /admin. Jise access nahi → 404, taaki pata bhi na chale ki yahan kuch hai.
 */
export async function requireAdmin(access: AdminAccess = "panel"): Promise<Actor> {
  const actor = await getActor();
  if (!actor) redirect("/account?from=admin");
  if (!canOpenAdmin(actor) || !hasAdminAccess(actor, access)) notFound();
  return actor;
}
