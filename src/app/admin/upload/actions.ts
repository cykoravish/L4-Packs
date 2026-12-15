"use server";

import { createPack, findDuplicates, searchUploadSources, uploadCharacters } from "@/db/queries/packs";
import { runAction, type ActionResult } from "@/lib/admin-action";
import type { DuplicatePack, DuplicateQuery, PackInput, SourceMatches, UploadCharacter } from "@/lib/pack-rules";

// Pack upload form ke server actions. Permission (category ke hisaab se) db/queries/packs.ts check karta hai.

const soft = { fresh: false };

export async function findUploadSources(q: string): Promise<ActionResult<SourceMatches>> {
  return runAction<SourceMatches>("upload/sources", soft, async (actor) => ({ message: "", value: await searchUploadSources(actor, q) }));
}

export async function findUploadCharacters(sourceId: number): Promise<ActionResult<UploadCharacter[]>> {
  return runAction<UploadCharacter[]>("upload/characters", soft, async (actor) => ({ message: "", value: await uploadCharacters(actor, sourceId) }));
}

export async function checkDuplicates(query: DuplicateQuery): Promise<ActionResult<DuplicatePack[]>> {
  return runAction<DuplicatePack[]>("upload/duplicates", soft, async (actor) => ({ message: "", value: await findDuplicates(actor, query) }));
}

export async function savePack(input: PackInput): Promise<ActionResult<{ id: number; status: "published" | "pending" }>> {
  return runAction<{ id: number; status: "published" | "pending" }>("upload/pack", soft, async (actor) => ({ message: "Saved", value: await createPack(actor, input) }));
}
