"use server";

import { saveSiteSettings } from "@/db/queries/site-settings";
import { runAction, type ActionResult } from "@/lib/admin-action";

// Announcement: owner + content.manage, baaki sirf owner (check db/queries/site-settings.ts mein).
// Maintenance turant, baaki settings har page ki ek visit ke baad.
export async function saveSettings(section: string, raw: Record<string, unknown>): Promise<ActionResult> {
  return runAction("settings", { fresh: false, touches: section === "maintenance" ? "site-now" : "site" }, async (actor) => {
    await saveSiteSettings(actor, section, raw);
    return "Saved. The site shows it in a minute.";
  });
}
