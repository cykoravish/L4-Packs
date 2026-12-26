"use server";

import { hideContent, purgeContent, restoreContent, showContent } from "@/db/queries/content";
import { saveFeatured, searchFeatured, toggleSpotlight } from "@/db/queries/featured";
import { runAction, type ActionResult } from "@/lib/admin-action";
import type { FeaturedItem, FeaturedSlot } from "@/lib/content-rules";

// All content + homepage. Kaun kya kar sakta hai: db/queries/{content,featured}.ts. Trash mein daalna: uploads/actions.ts

const soft = { fresh: false };
const read = { fresh: false, touches: "read" } as const;

export async function hide(refs: string[]): Promise<ActionResult> {
  return runAction("content/hide", soft, (actor) => hideContent(actor, refs));
}

export async function show(refs: string[], allowDuplicate = false): Promise<ActionResult> {
  return runAction("content/show", soft, (actor) => showContent(actor, refs, allowDuplicate === true));
}

export async function restore(refs: string[]): Promise<ActionResult> {
  return runAction("content/restore", soft, (actor) => restoreContent(actor, refs));
}

/** null = poora trash. Wapas nahi aata, isliye taaza login bhi chahiye */
export async function deleteForever(refs: string[] | null): Promise<ActionResult> {
  return runAction("content/purge", { fresh: true }, (actor) => purgeContent(actor, refs === null ? null : refs));
}

export async function findFeatured(slot: FeaturedSlot, q: string): Promise<ActionResult<FeaturedItem[]>> {
  return runAction("featured/search", read, async (actor) => ({ message: "", value: await searchFeatured(actor, slot, q) }));
}

export async function saveHomepage(slot: FeaturedSlot, ids: number[]): Promise<ActionResult> {
  return runAction("featured/save", soft, (actor) => saveFeatured(actor, slot, ids));
}

export async function setSpotlight(characterId: number, on: boolean): Promise<ActionResult> {
  return runAction("featured/toggle", soft, (actor) => toggleSpotlight(actor, characterId, on === true));
}
