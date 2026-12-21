"use server";

import { chooseServer, runAutoModSetup, runPingPicker, runRegisterCommands, runServerSetup, setStaffLog } from "@/db/queries/discord";
import { runAction, type ActionResult } from "@/lib/admin-action";
import { countOf } from "@/lib/utils";

// Sirf owner: check db/queries/discord.ts mein. Server ke roles / channels badalte hain, isliye fresh login.

export async function pickServer(guildId: string): Promise<ActionResult> {
  return runAction("discord", { fresh: true }, async (actor) => {
    await chooseServer(actor, String(guildId));
    return "Server connected";
  });
}

export async function setUpServer(): Promise<ActionResult> {
  return runAction("discord", { fresh: true }, async (actor) => {
    const r = await runServerSetup(actor);
    return r.created.length ? `Created ${countOf(r.created.length, "item")}` : "Everything was already there";
  });
}

export async function setUpAutoMod(): Promise<ActionResult> {
  return runAction("discord", { fresh: true }, async (actor) => {
    const r = await runAutoModSetup(actor);
    return r.created.length ? `Added ${countOf(r.created.length, "rule")}` : "All rules were already there";
  });
}

export async function postPings(): Promise<ActionResult> {
  return runAction("discord", { fresh: false }, async (actor) => {
    const r = await runPingPicker(actor);
    return r.updated ? "Ping picker updated" : "Ping picker posted in #welcome";
  });
}

export async function updateCommands(): Promise<ActionResult> {
  return runAction("discord", { fresh: false }, async (actor) => {
    const list = await runRegisterCommands(actor);
    return `Commands updated: ${list.map((c) => `/${c.name}`).join(", ")}`;
  });
}

export async function toggleStaffLog(on: boolean): Promise<ActionResult> {
  return runAction("discord", { fresh: false }, async (actor) => {
    await setStaffLog(actor, on === true);
    return on ? "Staff log is on" : "Staff log is off";
  });
}
