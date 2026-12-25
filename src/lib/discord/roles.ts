// Website → Discord roles. Kis member ko hamare kaunse roles milne chahiye. Sirf rules, koi DB / Discord call nahi
// (browser, Next aur worker.ts teeno use karte hain).
//
// Layout 3 (client, 22 Dec): bot sirf "synced" roles deta / hatata hai: Moderator, Creator Manager, Paid / Volunteer /
// Audio Creator, L4 Premium, Member. Owner / Server Manager / Administrator hamesha haath se (bot ke upar).
// Onboarding ke roles (pings, software) member khud chunta hai, Discord ke apne roles (Server Booster) bot nahi chhoota.

import { isActive, resourcePermissions, type Access } from "../permissions";
import { blueprintRoles, type RoleKey } from "./blueprint";
import type { DiscordSettings } from "./settings";

export type DiscordTitle = "moderator" | "creator-manager";
export type CreatorPlan = "volunteer" | "paid";
export const discordTitles: Record<DiscordTitle, string> = { moderator: "Moderator", "creator-manager": "Creator Manager" };
export const creatorPlans: Record<CreatorPlan, string> = { volunteer: "Volunteer Creator", paid: "Paid Creator" };

export type WantedKey = Extract<RoleKey, "moderator" | "creatorManager" | "paidCreator" | "volunteerCreator" | "audioCreator" | "premium" | "member">;
export const syncedKeys = blueprintRoles.filter((r) => r.kind === "synced").map((r) => r.key) as WantedKey[];

/** Audio uploads (Audio Creator role). Baaki uploads (packs, pictures, tutorials) = Paid / Volunteer Creator */
const AUDIO: string[] = ["upload.music", "upload.sfx", "upload.voice-line"] satisfies (keyof typeof resourcePermissions)[];

export type MemberInfo = Access & { title: string; plan: string; premium: boolean };

/**
 * Member ke roles:
 * - Member: website pe login kiya hua har active account
 * - Moderator: website pe staff + "Discord moderation" permission (title Moderator)
 * - Creator Manager: website pe staff, user page ka "Discord title" = Creator Manager
 * - Paid / Volunteer Creator: packs, pictures ya tutorials upload kar sakta hai (user page ka "Creator plan")
 * - Audio Creator: music, SFX ya voice lines
 * - L4 Premium: Patreon tier ya owner ka diya hua (lib/premium-rules.ts)
 * Owner ko sirf Member (Owner role haath se). Banned / suspended = hamara koi role nahi.
 */
export function wantedKeys(u: MemberInfo): WantedKey[] {
  if (!isActive(u)) return [];
  const keys: WantedKey[] = ["member"];
  if (u.premium) keys.push("premium");
  if (u.role === "owner") return keys;
  if (u.role === "staff") {
    if (u.title === "creator-manager") keys.push("creatorManager");
    // Moderator role ke paas Discord ke apne Ban / Kick / Timeout hain: sirf jise website pe "Discord moderation" mila ho
    else if (u.permissions.includes("discord.moderate")) keys.push("moderator");
  }
  const uploads = u.permissions.filter((p) => p.startsWith("upload."));
  if (uploads.some((p) => !AUDIO.includes(p))) keys.push(u.plan === "paid" ? "paidCreator" : "volunteerCreator");
  if (uploads.some((p) => AUDIO.includes(p))) keys.push("audioCreator");
  return keys;
}

/** Key → server ki role id (jo role abhi bana hi nahi woh chhoot jaata hai) */
export const roleIdFor = (key: WantedKey, s: Pick<DiscordSettings, "roles">) => s.roles[key];

/** Hamare synced roles ki ids (inke alawa member ka koi role nahi badalta) */
export function managedRoleIds(s: Pick<DiscordSettings, "roles">): string[] {
  return [...new Set(syncedKeys.map((k) => s.roles[k]).filter((x): x is string => Boolean(x)))];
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

/** Role ka dikhne wala naam (DM / admin) */
export const roleLabel = (k: WantedKey) => blueprintRoles.find((r) => r.key === k)?.name ?? k;
