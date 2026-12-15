import "server-only";
import { headers } from "next/headers";
import { cache } from "react";
import { getAuth } from "./auth";
import { can, isActive, isOwner, toAccess, type Access, type Permission } from "./permissions";

/**
 * Server ke guards. Har admin page, server action aur route ki pehli line inme se ek honi chahiye:
 * browser mein button chhupana security nahi hai.
 */

export type Actor = Access & { id: string; name: string };

export class AccessError extends Error {
  constructor(
    readonly code: "login-required" | "suspended" | "forbidden",
    message: string,
  ) {
    super(message);
    this.name = "AccessError";
  }
  get status() {
    return this.code === "login-required" ? 401 : 403;
  }
}

/**
 * Abhi ka user, seedha D1 se. getSession() 5 min purani cookie se padh sakta hai, par yahan nahi:
 * permission hatate hi agla hi action ruk jaaye. Ek request mein ek hi baar chalta hai.
 */
export const getActor = cache(async (): Promise<Actor | null> => {
  const auth = await getAuth();
  const session = await auth.api.getSession({ headers: await headers(), query: { disableCookieCache: true } });
  if (!session) return null;
  const access = toAccess(session.user);
  // Ban ke waqt sessions delete hote hain; yeh doosri rok hai
  if (access.status === "banned") return null;
  return { id: session.user.id, name: session.user.name, ...access };
});

/** Login + suspended nahi */
export async function requireUser(): Promise<Actor> {
  const actor = await getActor();
  if (!actor) throw new AccessError("login-required", "Please log in first.");
  if (!isActive(actor)) throw new AccessError("suspended", "Your account is suspended.");
  return actor;
}

export async function requirePermission(permission: Permission): Promise<Actor> {
  const actor = await requireUser();
  if (!can(actor, permission)) throw new AccessError("forbidden", "You don't have permission to do this.");
  return actor;
}

/** Upload approval, sensitive settings, roles + permissions */
export async function requireOwner(): Promise<Actor> {
  const actor = await requireUser();
  if (!isOwner(actor)) throw new AccessError("forbidden", "Only the owner can do this.");
  return actor;
}
