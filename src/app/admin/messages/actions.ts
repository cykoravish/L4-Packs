"use server";

import { deleteMessage, setMessageStatus, type MessageStatus } from "@/db/queries/messages";
import { runAction, type ActionResult } from "@/lib/admin-action";

const soft = { fresh: false, touches: "admin" } as const;

export async function markMessage(id: number, status: MessageStatus): Promise<ActionResult> {
  return runAction("messages", soft, async (actor) => {
    await setMessageStatus(actor, id, status);
    return status === "done" ? "Marked as done" : "Moved back to new";
  });
}

export async function removeMessage(id: number): Promise<ActionResult> {
  return runAction("messages", soft, async (actor) => {
    await deleteMessage(actor, id);
    return "Message deleted";
  });
}
