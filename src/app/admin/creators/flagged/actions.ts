"use server";

import { reviewFlagged, type FlaggedGroup } from "@/db/queries/flagged";
import { runAction, type ActionResult } from "@/lib/admin-action";

// Paisa wale numbers badalte hain (valid downloads), isliye fresh login (30 min), users wale actions ki tarah
export async function review(key: FlaggedGroup["key"], count: boolean): Promise<ActionResult> {
  return runAction("flagged", { fresh: true, touches: "admin" }, async (actor) => {
    const { n } = await reviewFlagged(actor, key, count);
    const what = n === 1 ? "1 download" : `${n} downloads`;
    return count ? `${what} now count as valid` : `${what} stay out of the valid count`;
  });
}
