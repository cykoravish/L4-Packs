"use server";

import { updateKitItem } from "@/db/queries/kit";
import { updatePack } from "@/db/queries/packs";
import { approveUploads, deleteUploads, rejectUploads } from "@/db/queries/review";
import { runAction, type ActionResult } from "@/lib/admin-action";
import type { KitEditInput } from "@/lib/kit-rules";
import type { PackInput } from "@/lib/pack-rules";
import type { Pick } from "@/lib/review-rules";

// Approval queue + My uploads. Kaun kya kar sakta hai: db/queries/{review,packs,kit}.ts

const soft = { fresh: false };

export async function approve(picks: Pick[], allowDuplicate = false): Promise<ActionResult> {
  return runAction("uploads/approve", soft, (actor) => approveUploads(actor, picks, allowDuplicate === true));
}

export async function reject(picks: Pick[], reason: string): Promise<ActionResult> {
  return runAction("uploads/reject", { fresh: false, touches: "admin" }, (actor) => rejectUploads(actor, picks, reason));
}

export async function removeUploads(refs: string[]): Promise<ActionResult> {
  return runAction("uploads/delete", soft, (actor) => deleteUploads(actor, refs));
}

export async function editPack(input: PackInput): Promise<ActionResult> {
  return runAction("uploads/edit-pack", soft, async (actor) => {
    await updatePack(actor, input);
    return "Saved";
  });
}

export async function editKit(input: KitEditInput): Promise<ActionResult> {
  return runAction("uploads/edit-kit", soft, async (actor) => {
    await updateKitItem(actor, input);
    return "Saved";
  });
}
