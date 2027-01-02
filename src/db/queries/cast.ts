import "server-only";
import type { Actor } from "@/lib/guard";
import { searchTmdb, tmdbCharacters } from "@/lib/lookup";
import type { CastList } from "@/lib/pack-rules";
import { findSameTitle, refProvider } from "@/lib/source-info";
import { getDb } from "../d1";
import { mustUse, uploadSource } from "./upload-common";

// Upload form ka character box: title ke characters TMDB se (client, 1 Jan). Yahan kuch save nahi hota, chuna hua naam
// upload ke saath naye character ki tarah jaata hai (creator ka approval ke baad banta hai).

/** Itne tak: chhote role bhi search se milein */
const MAX = 60;
/** Kisi ka naam nahi hai */
const NOBODY = /^(self|himself|herself|themselves|additional voices?|various( voices)?|narrator|extra)\b/i;

/** null = is title ke characters bahar se nahi aate (games, asli log). AniList browser se hi chalta hai, isliye uska sirf pata */
export async function castFor(actor: Actor, rawUse: unknown, sourceId: unknown): Promise<CastList | null> {
  const s = await uploadSource(await getDb(), actor, mustUse(actor, rawUse), sourceId);
  if (s.people) return null;
  const from = refProvider(s.ref);
  if (from === "anilist" || (!from && (s.categoryId === "anime" || s.categoryId === "manga")))
    return { from: "anilist", ref: s.ref, title: s.title, year: s.year, kind: s.categoryId === "manga" ? "manga" : "anime" };

  let ref = from === "tmdb" ? s.ref : null;
  if (!from && (s.categoryId === "movie" || s.categoryId === "series")) {
    // Purane titles mein TMDB ki id nahi: naam aur saal se dhoondo
    const found = await searchTmdb(s.title, s.categoryId === "movie" ? "movie" : "tv");
    if (!found.ok) return { from: "tmdb", items: [], failed: true };
    ref = findSameTitle(found.items, s.title, s.year)?.ref ?? null;
  }
  if (!ref || ref.startsWith("tmdb:person")) return null;
  const cast = await tmdbCharacters(ref, MAX);
  return cast.ok ? { from: "tmdb", items: cast.items.filter((c) => !NOBODY.test(c.name)), failed: false } : { from: "tmdb", items: [], failed: true };
}
