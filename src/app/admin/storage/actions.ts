"use server";

import { deleteLooseFiles, saveStorageLimits, type LoosePick } from "@/db/queries/uploads";
import { runAction, type ActionResult } from "@/lib/admin-action";
import type { StorageLimits } from "@/lib/upload-rules";

// Sirf owner: check db/queries/uploads.ts mein

export async function saveLimits(limits: StorageLimits): Promise<ActionResult> {
  return runAction("storage", { fresh: false, touches: "admin" }, async (actor) => {
    await saveStorageLimits(actor, limits);
    return "Saved";
  });
}

export async function deleteFiles(pick: LoosePick): Promise<ActionResult> {
  return runAction("storage", { fresh: false, touches: "admin" }, (actor) => deleteLooseFiles(actor, pick));
}
