"use server";

import { logoutUser, setUserAccess, setUserStatus } from "@/db/queries/users";
import { ActionError, requireFresh, requireUser, type Actor } from "@/lib/guard";
import type { Permission, Role } from "@/lib/permissions";

/**
 * Users section ke server actions. Inhe koi bhi seedha call kar sakta hai, isliye har action login +
 * fresh login check karta hai, aur kaun kis pe kya kar sakta hai woh db/queries/users.ts check karta hai.
 */

export type ActionResult = { ok: true; message: string } | { ok: false; code: string; message: string };

async function run(job: (actor: Actor) => Promise<string>): Promise<ActionResult> {
  try {
    const actor = await requireUser();
    requireFresh(actor);
    return { ok: true, message: await job(actor) };
  } catch (e) {
    if (e instanceof ActionError) return { ok: false, code: e.code, message: e.message };
    // Andar ki galti (SQL wagairah) browser ko nahi batate, log mein jaati hai
    console.error("[admin/users]", e);
    return { ok: false, code: "failed", message: "Something went wrong and nothing was saved. Try again." };
  }
}

export async function saveAccess(userId: string, next: { role: Role; permissions: readonly Permission[] }) {
  return run(async (actor) => {
    await setUserAccess(actor, userId, next);
    return "Access saved";
  });
}

const DAY = 86_400_000;

/** `days`: suspension kitne din ki. null = jab tak hataya na jaye */
export async function suspendUser(userId: string, days: number | null, reason: string) {
  return run(async (actor) => {
    if (days !== null && !(Number.isInteger(days) && days > 0 && days <= 365)) throw new ActionError("invalid", "Invalid length.");
    await setUserStatus(actor, userId, { status: "suspended", reason, until: days ? new Date(Date.now() + days * DAY) : null });
    return "User suspended";
  });
}

export async function banUser(userId: string, reason: string) {
  return run(async (actor) => {
    await setUserStatus(actor, userId, { status: "banned", reason });
    return "User banned";
  });
}

/** Suspension hatao / unban */
export async function reactivateUser(userId: string) {
  return run(async (actor) => {
    await setUserStatus(actor, userId, { status: "active" });
    return "Account is active again";
  });
}

export async function logoutEverywhere(userId: string) {
  return run(async (actor) => {
    const n = await logoutUser(actor, userId);
    return n === 0 ? "No other devices were logged in" : n === 1 ? "Logged out 1 device" : `Logged out ${n} devices`;
  });
}
