"use server";

import { backupNow } from "@/db/queries/backups";
import { runAction, type ActionResult } from "@/lib/admin-action";

// Sirf owner: check db/queries/backups.ts mein. Fresh login nahi chahiye: backup banana kuch badalta nahi.

export async function makeBackup(): Promise<ActionResult> {
  return runAction("backups", { fresh: false, touches: "admin" }, async (actor) => {
    await backupNow(actor);
    return "Backup saved";
  });
}
