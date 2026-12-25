"use server";

import { grantPremium, revokePremium, savePremium, type PremiumInput } from "@/db/queries/premium";
import { runAction, type ActionResult } from "@/lib/admin-action";

// Sirf owner: check db/queries/premium.ts mein

export async function savePremiumSettings(input: PremiumInput): Promise<ActionResult> {
  return runAction("premium", { fresh: true }, async (actor) => {
    await savePremium(actor, input);
    return "Saved. The site uses it from the next visit.";
  });
}

export async function givePremium(userId: string, days: number | null, note: string): Promise<ActionResult> {
  return runAction("premium", { fresh: true }, async (actor) => {
    await grantPremium(actor, userId, days, note);
    return "Premium is on";
  });
}

export async function removePremium(userId: string): Promise<ActionResult> {
  return runAction("premium", { fresh: true }, async (actor) => {
    await revokePremium(actor, userId);
    return "Removed";
  });
}
