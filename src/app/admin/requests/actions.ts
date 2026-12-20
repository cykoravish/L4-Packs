"use server";

import { updateTag } from "next/cache";
import { deleteRequest, REQUESTS_TAG, setRequestStatus } from "@/db/queries/requests";
import { runAction, type ActionResult } from "@/lib/admin-action";
import { statusLabel, type RequestStatus } from "@/lib/request-rules";

// Kaun kar sakta hai: `request.manage` (check db/queries/requests.ts mein)
const soft = { fresh: false };

export async function changeRequest(id: number, status: RequestStatus, opts: { reason?: string; pack?: string } = {}): Promise<ActionResult> {
  return runAction("requests", soft, async (actor) => {
    await setRequestStatus(actor, id, status, opts);
    updateTag(REQUESTS_TAG);
    return `Moved to ${statusLabel[status] ?? status}`;
  });
}

export async function removeRequest(id: number): Promise<ActionResult> {
  return runAction("requests", soft, async (actor) => {
    await deleteRequest(actor, id);
    updateTag(REQUESTS_TAG);
    return "Request deleted";
  });
}
