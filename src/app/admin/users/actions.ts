"use server";

import { logoutUser, setDiscordProfile, setUserAccess, setUserStatus } from "@/db/queries/users";
import type { CreatorPlan, DiscordTitle } from "@/lib/discord/roles";
import { runAction, type ActionResult, type Touches } from "@/lib/admin-action";
import { ActionError, type Actor } from "@/lib/guard";
import type { Permission, Role } from "@/lib/permissions";

/**
 * Users section ke server actions. Inhe koi bhi seedha call kar sakta hai, isliye har action login +
 * fresh login check karta hai, aur kaun kis pe kya kar sakta hai woh db/queries/users.ts check karta hai.
 */

/** `touches`: role public creator pages pe dikhta hai ("site"), baaki sab sirf admin ka */
const run = (job: (actor: Actor) => Promise<string>, touches: Touches = "admin"): Promise<ActionResult> => runAction("users", { fresh: true, touches }, job);

export async function saveAccess(userId: string, next: { role: Role; permissions: readonly Permission[] }) {
  return run(async (actor) => {
    await setUserAccess(actor, userId, next);
    return "Access saved";
  }, "site");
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

/** Discord pe staff = Moderator / Creator Manager, creator = Paid / Volunteer (sirf owner) */
export async function saveDiscordProfile(userId: string, next: { title: DiscordTitle; plan: CreatorPlan }) {
  return run(async (actor) => {
    await setDiscordProfile(actor, userId, next);
    return "Discord roles saved";
  });
}
