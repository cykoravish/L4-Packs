"use server";

import { closeTicketAsAdmin } from "@/db/queries/tickets";
import { runAction, type ActionResult } from "@/lib/admin-action";

// `ticket.manage` ka check db/queries/tickets.ts mein
export async function closeTicket(id: number): Promise<ActionResult> {
  return runAction("tickets", { fresh: false, touches: "admin" }, async (actor) => {
    await closeTicketAsAdmin(actor, Number(id));
    return "Ticket closed, chat saved";
  });
}
