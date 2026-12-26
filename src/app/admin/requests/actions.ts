"use server";

import { revalidateTag } from "next/cache";
import { deleteRequest, REQUESTS_TAG, setRequestStatus } from "@/db/queries/requests";
import { runAction, type ActionResult } from "@/lib/admin-action";
import { statusLabel, type RequestStatus } from "@/lib/request-rules";

// Kaun kar sakta hai: `request.manage` (check db/queries/requests.ts mein)
const soft = { fresh: false, touches: "admin" } as const;

export async function changeRequest(id: number, status: RequestStatus, opts: { reason?: string; pack?: string } = {}): Promise<ActionResult> {
  return runAction("requests", soft, async (actor) => {
    await setRequestStatus(actor, id, status, opts);
    revalidateTag(REQUESTS_TAG, "max");
    return `Moved to ${statusLabel[status] ?? status}`;
  });
}

export async function removeRequest(id: number): Promise<ActionResult> {
  return runAction("requests", soft, async (actor) => {
    await deleteRequest(actor, id);
    revalidateTag(REQUESTS_TAG, "max");
    return "Request deleted";
  });
}
