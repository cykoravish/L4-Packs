"use server";

import {
  addCharacters,
  createSource,
  deleteCharacter,
  deleteSource,
  fillFacts,
  canEditSource,
  orderCategories,
  reviewSource,
  sourceByRef,
  titlesWithoutFacts,
  updateCategory,
  updateCharacter,
  updateSource,
  type CategoryInput,
  type CharacterInput,
  type SourceInput,
} from "@/db/queries/sources";
import { deletePerson, listPeople, mergePeople, renamePerson, type PersonRow } from "@/db/queries/people";
import { runAction, type ActionResult } from "@/lib/admin-action";
import { ActionError, requireUser } from "@/lib/guard";
import { searchSteam, searchTmdb, steamDetails, steamFacts, tmdbCharacters, tmdbFacts } from "@/lib/lookup";
import { canAddTitles } from "@/lib/permissions";
import { isRef, type FoundCharacter, type FoundTitle, type Lookup, type TitleFacts } from "@/lib/source-info";

// Sources, characters aur categories ke server actions. Permission db/queries/sources.ts check karta hai.

const soft = { fresh: false };

/** slug null = naya source (`characters` sirf tab). `value` = uska slug. */
export async function saveSource(slug: string | null, input: SourceInput, characters: CharacterInput[] = []): Promise<ActionResult<string>> {
  return runAction<string>("sources", soft, async (actor) => {
    if (slug === null) return { message: "Title added", value: await createSource(actor, input, characters) };
    await updateSource(actor, slug, input);
    return { message: "Saved", value: slug };
  });
}

/** Creator ka naya title: site pe daalo ya chhupa rehne do */
export async function decideSource(slug: string, approve: boolean): Promise<ActionResult> {
  return runAction("sources", soft, async (actor) => {
    await reviewSource(actor, slug, approve);
    return approve ? "Approved, it's on the site" : "Kept hidden";
  });
}

export async function listMissingFacts(): Promise<ActionResult<Awaited<ReturnType<typeof titlesWithoutFacts>>>> {
  return runAction<Awaited<ReturnType<typeof titlesWithoutFacts>>>("sources/missing", { fresh: false, touches: "read" }, async (actor) => ({ message: "", value: await titlesWithoutFacts(actor) }));
}

/** Backfill ek ek title bhejta hai. Site ka cache sirf aakhri pe hilta hai, warna har title pe saare pages dobara bante */
export async function saveFacts(slug: string, ref: string | null, facts: TitleFacts, last: boolean): Promise<ActionResult> {
  return runAction("sources/facts", { fresh: false, touches: last ? "site" : "admin" }, async (actor) => {
    await fillFacts(actor, slug, ref, facts);
    return "Saved";
  });
}

export async function findPeople(q: string): Promise<ActionResult<PersonRow[]>> {
  return runAction<PersonRow[]>("people/find", { fresh: false, touches: "read" }, async (actor) => ({ message: "", value: (await listPeople(actor, { q: String(q).trim().slice(0, 80), page: 1, twins: false })).people }));
}
export async function changePerson(id: number, name: string): Promise<ActionResult> {
  return runAction("people", soft, async (actor) => {
    await renamePerson(actor, id, name);
    return "Name saved";
  });
}
export async function joinPeople(from: number, into: number): Promise<ActionResult> {
  return runAction("people", soft, async (actor) => {
    await mergePeople(actor, from, into);
    return "Profiles merged";
  });
}
export async function removePerson(id: number): Promise<ActionResult> {
  return runAction("people", soft, async (actor) => {
    await deletePerson(actor, id);
    return "Deleted";
  });
}

export async function removeSource(slug: string): Promise<ActionResult> {
  return runAction("sources", soft, async (actor) => {
    await deleteSource(actor, slug);
    return "Title deleted";
  });
}

export async function saveNewCharacters(slug: string, list: CharacterInput[]): Promise<ActionResult> {
  return runAction("characters", soft, async (actor) => {
    const n = await addCharacters(actor, slug, list);
    return n === 1 ? "1 added" : `${n} added`;
  });
}

export async function saveCharacter(id: number, input: CharacterInput): Promise<ActionResult> {
  return runAction("characters", soft, async (actor) => {
    await updateCharacter(actor, id, input);
    return "Saved";
  });
}

export async function removeCharacter(id: number): Promise<ActionResult> {
  return runAction("characters", soft, async (actor) => {
    await deleteCharacter(actor, id);
    return "Deleted";
  });
}

export async function saveCategory(id: string, input: CategoryInput): Promise<ActionResult> {
  return runAction("categories", soft, async (actor) => {
    await updateCategory(actor, id, input);
    return "Saved";
  });
}

export async function saveCategoryOrder(ids: string[]): Promise<ActionResult> {
  return runAction("categories", soft, async (actor) => {
    await orderCategories(actor, ids);
    return "Order saved";
  });
}

/* ---------- Auto info (TMDB + Steam; AniList browser se, lib/anilist.ts) ---------- */

/** Jo title jod sakta hai (content manager, ya apni category wala creator) */
async function requireTitles() {
  const actor = await requireUser();
  if (!canAddTitles(actor)) throw new ActionError("forbidden", "You don't have permission to do this.");
  return actor;
}

async function lookup<T>(job: () => Promise<Lookup<T>>): Promise<Lookup<T>> {
  try {
    await requireTitles();
    return await job();
  } catch (e) {
    if (e instanceof ActionError) return { ok: false, message: e.message };
    console.error("[admin/lookup]", e);
    return { ok: false, message: "The search didn't work. Try again." };
  }
}

export async function findTitles(query: string, kind: "movie" | "tv" | "person" | "game"): Promise<Lookup<FoundTitle>> {
  return lookup<FoundTitle>(async () => {
    const q = String(query).trim().slice(0, 100);
    if (q && kind === "game") return searchSteam(q);
    if (q && (kind === "movie" || kind === "tv" || kind === "person")) return searchTmdb(q, kind);
    return { ok: true, items: [] };
  });
}

/** Yeh title pehle se add hai? `slug`: khol sakte ho tabhi. `hidden`: upload form mein bhi nahi milega */
export async function findExisting(ref: string): Promise<{ slug: string | null; title: string; hidden: boolean } | null> {
  const actor = await requireTitles();
  const s = await sourceByRef(String(ref));
  return s && { slug: canEditSource(actor, s) ? s.slug : null, title: s.title, hidden: !s.published && !s.pending };
}

/** Steam ke search result mein saal + description nahi hote, chunne ke baad alag se aate hain */
export async function gameDetails(ref: string): Promise<{ year: number | null; description: string } | null> {
  const r = await lookup(async () => ({ ok: true, items: isRef(String(ref)) && ref.startsWith("steam:") ? [await steamDetails(ref)] : [] }));
  return r.ok ? (r.items[0] ?? null) : null;
}

/** TMDB aur Steam ke genres + cast (AniList browser se, lib/anilist.ts) */
export async function findFacts(ref: string): Promise<Lookup<TitleFacts>> {
  return lookup<TitleFacts>(async () => {
    if (!isRef(String(ref))) return { ok: true, items: [] };
    return ref.startsWith("tmdb:") ? tmdbFacts(ref) : ref.startsWith("steam:") ? steamFacts(ref) : { ok: true, items: [] };
  });
}

export async function findCharacters(ref: string): Promise<Lookup<FoundCharacter>> {
  return lookup<FoundCharacter>(async () => (isRef(String(ref)) && ref.startsWith("tmdb:") ? tmdbCharacters(ref) : { ok: true, items: [] }));
}
