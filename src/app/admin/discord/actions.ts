"use server";

import {
  chooseServer,
  retryAnnouncement,
  retryFailedMembers,
  runAutoModSetup,
  runBotAvatar,
  runOnboarding,
  runRemoveOld,
  runPostPanels,
  saveRules,
  runRegisterCommands,
  runServerSetup,
  setDiscordSwitch,
  setStaffLog,
  syncEveryone,
  type DiscordSwitch,
} from "@/db/queries/discord";
import { runAction, type ActionResult } from "@/lib/admin-action";
import { countOf } from "@/lib/utils";

// Sirf owner: check db/queries/discord.ts mein. Server ke roles / channels badalte hain, isliye fresh login.

export async function pickServer(guildId: string): Promise<ActionResult> {
  // Login card ka "Join the server" tick isi pe chalta hai: public site badalti hai
  return runAction("discord", { fresh: true }, async (actor) => {
    await chooseServer(actor, String(guildId));
    return "Server connected";
  });
}

export async function setUpServer(): Promise<ActionResult> {
  return runAction("discord", { fresh: true, touches: "admin" }, async (actor) => {
    const r = await runServerSetup(actor);
    const parts = [r.created.length && `created ${countOf(r.created.length, "item")}`, r.updated.length && `updated ${countOf(r.updated.length, "item")}`].filter(Boolean);
    const msg = parts.length ? parts.join(", ").replace(/^./, (c) => c.toUpperCase()) : "Everything was already there";
    if (!r.done) return `${msg}. Discord's limit per click was reached: press Continue setup to finish.`;
    return r.leftovers.length ? `${msg}. Old items you can remove below: ${r.leftovers.join(", ")}` : msg;
  });
}

export async function setUpAutoMod(): Promise<ActionResult> {
  return runAction("discord", { fresh: true, touches: "admin" }, async (actor) => {
    const r = await runAutoModSetup(actor);
    return r.created.length ? `Added ${countOf(r.created.length, "rule")}` : "All rules were already there";
  });
}

export async function updateCommands(): Promise<ActionResult> {
  return runAction("discord", { fresh: false, touches: "admin" }, async (actor) => {
    const list = await runRegisterCommands(actor);
    return `Commands updated: ${list.map((c) => `/${c.name}`).join(", ")}`;
  });
}

export async function toggleStaffLog(on: boolean): Promise<ActionResult> {
  return runAction("discord", { fresh: false, touches: "admin" }, async (actor) => {
    await setStaffLog(actor, on === true);
    return on ? "Staff log is on" : "Staff log is off";
  });
}

// ---------- D2 ----------
export async function toggleDiscord(key: DiscordSwitch, on: boolean): Promise<ActionResult> {
  return runAction("discord", { fresh: false, touches: key === "autoJoin" ? "site" : "admin" }, async (actor) => {
    await setDiscordSwitch(actor, key, on === true);
    return on ? "Turned on" : "Turned off";
  });
}

export async function syncAllMembers(): Promise<ActionResult> {
  return runAction("discord", { fresh: false, touches: "admin" }, async (actor) => {
    const r = await syncEveryone(actor);
    const left = Math.max(0, r.queued - r.done - r.away - r.errors);
    return `Synced ${countOf(r.done, "member")} now${left ? `, ${left} more in the next minutes` : ""}`;
  });
}

export async function retryMembers(): Promise<ActionResult> {
  return runAction("discord", { fresh: false, touches: "admin" }, async (actor) => {
    const r = await retryFailedMembers(actor);
    if (!r.retried) return "Nothing to retry";
    return r.errors ? `Retried ${countOf(r.retried, "member")}, ${r.errors} still failing` : `Retried ${countOf(r.retried, "member")}`;
  });
}

export async function removeOld(): Promise<ActionResult> {
  return runAction("discord", { fresh: true, touches: "admin" }, async (actor) => {
    const r = await runRemoveOld(actor);
    return r.length ? `Removed ${r.join(", ")}` : "Nothing left to remove";
  });
}

export async function setUpOnboarding(): Promise<ActionResult> {
  return runAction("discord", { fresh: true, touches: "admin" }, async (actor) => {
    await runOnboarding(actor);
    return "Onboarding is set: software and ping questions";
  });
}

export async function useLogoAvatar(): Promise<ActionResult> {
  return runAction("discord", { fresh: false, touches: "admin" }, async (actor) => {
    await runBotAvatar(actor);
    return "The bot uses the L4 logo now";
  });
}

export async function retryTitlePost(sourceId: number): Promise<ActionResult> {
  return runAction("discord", { fresh: false, touches: "admin" }, async (actor) => {
    await retryAnnouncement(actor, Number(sourceId));
    return "Tried again";
  });
}

// ---------- Layout 2: panels, rules ----------
export async function postPanels(): Promise<ActionResult> {
  return runAction("discord", { fresh: false, touches: "admin" }, async (actor) => {
    const r = await runPostPanels(actor);
    return [r.posted && `Posted ${countOf(r.posted, "panel")}`, r.updated && `updated ${countOf(r.updated, "panel")}`].filter(Boolean).join(", ") || "Nothing to post";
  });
}

export async function updateRules(text: string): Promise<ActionResult> {
  return runAction("discord", { fresh: false, touches: "admin" }, async (actor) => {
    await saveRules(actor, String(text ?? ""));
    return "Rules saved";
  });
}
