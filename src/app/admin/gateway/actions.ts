"use server";

import { saveDownloadSettings } from "@/db/queries/downloads";
import { runAction, type ActionResult } from "@/lib/admin-action";
import type { DownloadSettings } from "@/lib/download-rules";

// Sirf owner: check db/queries/downloads.ts mein

export async function saveSettings(settings: DownloadSettings): Promise<ActionResult> {
  return runAction("gateway", { fresh: false }, async (actor) => {
    await saveDownloadSettings(actor, settings);
    return "Saved. The site uses it from the next visit.";
  });
}
