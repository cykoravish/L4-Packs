"use server";

import { hideContent, purgeContent, restoreContent, showContent } from "@/db/queries/content";
import { nextPreview, savePreview, type PreviewJob } from "@/db/queries/previews";
import { saveFeatured, searchFeatured } from "@/db/queries/featured";
import { runAction, type ActionResult } from "@/lib/admin-action";
import type { FeaturedItem } from "@/lib/content-rules";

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

/** Bina preview wale packs, ek-ek karke (browser banata hai: components/admin/preview-backfill.tsx) */
export async function previewJob(skip: number[]): Promise<ActionResult<PreviewJob | null>> {
  return runAction<PreviewJob | null>("content/preview-job", read, async (actor) => ({ message: "", value: await nextPreview(actor, skip) }));
}

export async function finishPreview(packId: number, preview: string | null, clips: { n: number; src: string }[]): Promise<ActionResult> {
  return runAction("content/preview", soft, (actor) => savePreview(actor, packId, preview, clips));
}

export async function findFeatured(q: string): Promise<ActionResult<FeaturedItem[]>> {
  return runAction("featured/search", read, async (actor) => ({ message: "", value: await searchFeatured(actor, q) }));
}

export async function saveHomepage(ids: number[]): Promise<ActionResult> {
  return runAction("featured/save", soft, (actor) => saveFeatured(actor, ids));
}
