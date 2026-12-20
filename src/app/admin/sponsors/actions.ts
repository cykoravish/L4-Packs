"use server";

import { deletePromo, movePromo, saveGatewaySponsor, saveSitePromo, setPromoEnabled } from "@/db/queries/promos";
import { runAction, type ActionResult } from "@/lib/admin-action";
import type { PromoKind } from "@/lib/promo-rules";

// Sirf owner (check db/queries/promos.ts mein). runAction catalog cache purana karta hai: site pe turant naya card.
const soft = { fresh: false };

export async function saveSite(raw: Record<string, unknown>): Promise<ActionResult<number>> {
  return runAction("sponsors", soft, async (actor) => ({ message: "Card saved", value: await saveSitePromo(actor, raw) }));
}

export async function saveGateway(raw: Record<string, unknown>): Promise<ActionResult<number>> {
  return runAction("sponsors", soft, async (actor) => ({ message: "Sponsor saved", value: await saveGatewaySponsor(actor, raw) }));
}

export async function togglePromo(k: PromoKind, id: number, on: boolean): Promise<ActionResult> {
  return runAction("sponsors", soft, async (actor) => {
    await setPromoEnabled(actor, k, id, on);
    return on ? "Turned on" : "Turned off";
  });
}

export async function moveCard(id: number, dir: "up" | "down"): Promise<ActionResult> {
  return runAction("sponsors", soft, async (actor) => {
    await movePromo(actor, id, dir);
    return "Order saved";
  });
}

export async function removePromo(k: PromoKind, id: number): Promise<ActionResult> {
  return runAction("sponsors", soft, async (actor) => {
    await deletePromo(actor, k, id);
    return "Deleted";
  });
}
