// Website → Discord roles (D2). Kis member ko hamare kaunse roles milne chahiye. Sirf rules, koi DB / Discord call nahi
// (browser, Next aur worker.ts teeno use karte hain).
//
// Hamare "managed" roles = Staff, Creator, Premium, Member + category creator roles. Bot sirf inhe deta / hatata hai.
// Ping roles (Drops / Updates) member khud chunta hai, Discord ke apne roles (Nitro booster, server ke apne) bot nahi chhoota.

import { canUploadPack, isActive, packPermissions, type Access, type PackPermission } from "../permissions";
import type { DiscordSettings } from "./settings";

/** Category creator roles ka naam: "Anime creator", "Movies creator"… (category id = permission ka aakhri hissa) */
export const categoryRoleNames: { id: string; name: string }[] = (Object.keys(packPermissions) as PackPermission[]).map((p) => ({
  id: p.slice("upload.pack.".length),
  name: `${packPermissions[p]} creator`,
}));

export type WantedKey = "staff" | "creator" | "premium" | "member" | `cat:${string}`;

/**
 * Member ke roles:
 * - Member: website pe login kiya hua har active account
 * - Staff: owner + staff
 * - Creator: jo kuch bhi upload kar sakta hai (pack ya creator kit)
 * - "<Category> creator": us category ke packs upload kar sakta hai (owner ko nahi: woh sab kar sakta hai, list lambi ho jaati)
 * - Premium: Phase 8 (Patreon) tak koi nahi
 * Banned / suspended = hamara koi role nahi.
 */
export function wantedKeys(access: Access, premium: boolean): WantedKey[] {
  if (!isActive(access)) return [];
  const keys: WantedKey[] = ["member"];
  if (access.role === "owner" || access.role === "staff") keys.push("staff");
  if (access.role !== "owner" && access.permissions.some((p) => p.startsWith("upload."))) keys.push("creator");
  if (premium) keys.push("premium");
  if (access.role !== "owner") for (const c of categoryRoleNames) if (canUploadPack(access, c.id)) keys.push(`cat:${c.id}`);
  return keys;
}

/** Key → server ki role id (jo role abhi bana hi nahi woh chhoot jaata hai) */
export function roleIdFor(key: WantedKey, s: Pick<DiscordSettings, "roles" | "categoryRoles">): string | undefined {
  if (key.startsWith("cat:")) return s.categoryRoles[key.slice(4)];
  return s.roles[key as "staff" | "creator" | "premium" | "member"];
}

/** Hamare saare roles ki ids (inke alawa member ka koi role nahi badalta) */
export function managedRoleIds(s: Pick<DiscordSettings, "roles" | "categoryRoles">): string[] {
  const ids = [s.roles.staff, s.roles.creator, s.roles.premium, s.roles.member, ...Object.values(s.categoryRoles)];
  return [...new Set(ids.filter((x): x is string => Boolean(x)))];
}

/**
 * Member ke abhi ke roles + jo chahiye → naye roles. Hamare roles mein se jo nahi chahiye woh hatte hain, baaki sab waisa.
 * `null` = kuch badalna nahi.
 */
export function nextRoles(current: string[], wantedIds: string[], managed: string[]): string[] | null {
  const keep = current.filter((id) => !managed.includes(id));
  const next = [...new Set([...keep, ...wantedIds])];
  const same = next.length === current.length && next.every((id) => current.includes(id));
  return same ? null : next;
}
