"use server";

import { setDownloadBlock } from "@/db/queries/downloads";
import { runAction, type ActionResult } from "@/lib/admin-action";

// Sirf owner: check db/queries/downloads.ts mein

export async function blockDownloads(userId: string, reason: string): Promise<ActionResult> {
  return runAction("downloads", { fresh: false, touches: "admin" }, async (actor) => {
    await setDownloadBlock(actor, userId, true, reason);
    return "Downloads turned off";
  });
}

export async function unblockDownloads(userId: string): Promise<ActionResult> {
  return runAction("downloads", { fresh: false, touches: "admin" }, async (actor) => {
    await setDownloadBlock(actor, userId, false, "");
    return "Downloads turned back on";
  });
}
