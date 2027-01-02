"use server";

import { addKitGroup, createKitItems, createTutorial, findKitDuplicates, readTutorial, removeKitGroup, renameKitGroup } from "@/db/queries/kit";
import { castFor } from "@/db/queries/cast";
import { createPack, findDuplicates } from "@/db/queries/packs";
import { searchUploadSources, uploadCharacters } from "@/db/queries/upload-common";
import { lookUpYoutube } from "@/db/queries/youtube";
import { runAction, type ActionResult } from "@/lib/admin-action";
import type { GroupKind, KitDuplicate, KitDuplicateQuery, KitGroup, KitInput, KitSaved, TutorialInfo, TutorialInput } from "@/lib/kit-rules";
import type { CastList, DuplicatePack, DuplicateQuery, PackInput, SourceMatches, UploadCharacter, UploadFor, YoutubeCredit } from "@/lib/pack-rules";

// Upload forms ke server actions. Kaun kya kar sakta hai: db/queries/{packs,kit,upload-common}.ts check karte hain.

const soft = { fresh: false };
// Type karte waqt baar baar chalte hain: public site ka cache inse na hile
const read = { fresh: false, touches: "read" } as const;

export async function findUploadSources(use: UploadFor, q: string): Promise<ActionResult<SourceMatches>> {
  return runAction<SourceMatches>("upload/sources", read, async (actor) => ({ message: "", value: await searchUploadSources(actor, use, q) }));
}

export async function findUploadCharacters(use: UploadFor, sourceId: number): Promise<ActionResult<UploadCharacter[]>> {
  return runAction<UploadCharacter[]>("upload/characters", read, async (actor) => ({ message: "", value: await uploadCharacters(actor, use, sourceId) }));
}

/** Title ke characters TMDB / AniList se, character box mein dikhane ko */
export async function findCast(use: UploadFor, sourceId: number): Promise<ActionResult<CastList | null>> {
  return runAction<CastList | null>("upload/cast", read, async (actor) => ({ message: "", value: await castFor(actor, use, sourceId) }));
}

/* ---------------- Packs ---------------- */

export async function checkDuplicates(query: DuplicateQuery): Promise<ActionResult<DuplicatePack[]>> {
  return runAction<DuplicatePack[]>("upload/duplicates", read, async (actor) => ({ message: "", value: await findDuplicates(actor, query) }));
}

export async function lookUpVideo(link: string): Promise<ActionResult<YoutubeCredit>> {
  return runAction<YoutubeCredit>("upload/youtube-info", read, async (actor) => ({ message: "", value: await lookUpYoutube(actor, link) }));
}

export async function savePack(input: PackInput): Promise<ActionResult<{ id: number; status: "published" | "pending" }>> {
  return runAction<{ id: number; status: "published" | "pending" }>("upload/pack", soft, async (actor) => ({ message: "Saved", value: await createPack(actor, input) }));
}

/* ---------------- Creator Kit ---------------- */

export async function checkKitDuplicates(query: KitDuplicateQuery): Promise<ActionResult<KitDuplicate[]>> {
  return runAction<KitDuplicate[]>("upload/kit-duplicates", read, async (actor) => ({ message: "", value: await findKitDuplicates(actor, query) }));
}

export async function saveKit(input: KitInput): Promise<ActionResult<KitSaved>> {
  return runAction<KitSaved>("upload/kit", soft, async (actor) => ({ message: "Saved", value: await createKitItems(actor, input) }));
}

export async function renameGroup(kind: GroupKind, id: string, label: string): Promise<ActionResult<KitGroup>> {
  return runAction<KitGroup>("upload/group-name", soft, async (actor) => ({ message: "Saved", value: await renameKitGroup(actor, kind, id, label) }));
}

/** Andar ki files `moveTo` mein jaati hain */
export async function deleteGroup(kind: GroupKind, id: string, moveTo: string | null): Promise<ActionResult> {
  return runAction("upload/group-delete", soft, (actor) => removeKitGroup(actor, kind, id, moveTo));
}

export async function newKitGroup(kind: GroupKind, label: string): Promise<ActionResult<KitGroup>> {
  return runAction<KitGroup>("upload/group", soft, async (actor) => ({ message: "Added", value: await addKitGroup(actor, kind, label) }));
}

export async function lookUpTutorial(link: string): Promise<ActionResult<TutorialInfo>> {
  return runAction<TutorialInfo>("upload/tutorial-info", read, async (actor) => ({ message: "", value: await readTutorial(actor, link) }));
}

export async function saveTutorial(input: TutorialInput): Promise<ActionResult<KitSaved>> {
  return runAction<KitSaved>("upload/tutorial", soft, async (actor) => ({ message: "Saved", value: await createTutorial(actor, input) }));
}
