"use server";

import { saveSiteSettings } from "@/db/queries/site-settings";
import { runAction, type ActionResult } from "@/lib/admin-action";

// Announcement: owner + content.manage, baaki sirf owner (check db/queries/site-settings.ts mein).
// runAction catalog cache purana karta hai: har page agli visit pe naye settings ke saath.
export async function saveSettings(section: string, raw: Record<string, unknown>): Promise<ActionResult> {
  return runAction("settings", { fresh: false }, async (actor) => {
    await saveSiteSettings(actor, section, raw);
    return "Saved. The site shows it on the next page load.";
  });
}
