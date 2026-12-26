"use server";

import { approveApplication, rejectApplication } from "@/db/queries/applications";
import { runAction, type ActionResult } from "@/lib/admin-action";
import type { Permission } from "@/lib/permissions";

// Approve = permissions dena, isliye users wale actions ki tarah fresh login (30 min) chahiye. Reject nahi.

export async function approve(id: number, permissions: readonly Permission[]): Promise<ActionResult> {
  return runAction("applications", { fresh: true }, async (actor) => {
    const { name } = await approveApplication(actor, id, permissions);
    return `${name} can upload now`;
  });
}

export async function reject(id: number, reason: string): Promise<ActionResult> {
  return runAction("applications", { fresh: false, touches: "admin" }, async (actor) => {
    const name = await rejectApplication(actor, id, reason);
    return `Rejected. ${name} sees your reason on the apply page`;
  });
}
