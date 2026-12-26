"use server";

import { chooseTeamServer, postTeamPanels, runTeamSetup, saveTeamRules, setTeamSwitch, type TeamSwitch } from "@/db/queries/team";
import { runAction, type ActionResult } from "@/lib/admin-action";
import { countOf } from "@/lib/utils";

// Sirf owner: check db/queries/team.ts mein.

export async function pickTeamServer(guildId: string): Promise<ActionResult> {
  return runAction("discord", { fresh: true, touches: "admin" }, async (actor) => {
    await chooseTeamServer(actor, String(guildId));
    return "Team server connected";
  });
}

export async function setUpTeam(): Promise<ActionResult> {
  return runAction("discord", { fresh: true, touches: "admin" }, async (actor) => {
    const r = await runTeamSetup(actor);
    const parts = [r.created.length && `created ${countOf(r.created.length, "item")}`, r.updated.length && `fixed ${countOf(r.updated.length, "channel")}`].filter(Boolean);
    const msg = parts.length ? parts.join(", ").replace(/^./, (c) => c.toUpperCase()) : "Everything is in place";
    return r.done ? msg : `${msg}. Discord's limit per click was reached: press Continue setup to finish.`;
  });
}

export async function postPanels(): Promise<ActionResult> {
  return runAction("discord", { fresh: false, touches: "admin" }, async (actor) => `Posted ${countOf(await postTeamPanels(actor), "message")}`);
}

export async function updateTeamRules(text: string): Promise<ActionResult> {
  return runAction("discord", { fresh: false, touches: "admin" }, async (actor) => {
    await saveTeamRules(actor, String(text ?? ""));
    return "Rules saved";
  });
}

export async function toggleTeam(key: TeamSwitch, on: boolean): Promise<ActionResult> {
  // Access + kick logon ko andar / bahar karte hain: taaza login
  return runAction("discord", { fresh: key !== "posts", touches: "admin" }, async (actor) => {
    await setTeamSwitch(actor, key, on === true);
    return on ? "Turned on" : "Turned off";
  });
}
