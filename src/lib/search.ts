import { typeLabel, type CharacterEntry, type Pack, type Source } from "./catalog";
import { processingLabel } from "./pack-meta";
import { matchRank, parseQuery } from "./text-match";

/**
 * Search: sirf titles aur packs (client, 29 Dec; Creator Kit apne pages pe). Character ka naam likho toh uske titles aur packs
 * milte hain. /search page aur request box browser mein chalate hain, ek index pe:
 * `/api/search-index` (cached JSON, admin change pe naya) → `useSearchIndex()` (components/site/search-index.ts).
 * Prefix match pehle, phir downloads. Galat spelling, accents, short naam: lib/text-match.ts.
 */

export type SearchIndex = {
  /** Sirf wo titles jinke packs hain */
  titles: Source[];
  /** Request box: "yeh character pehle se L4 pe hai" */
  characters: CharacterEntry[];
  packs: Pack[];
};

const packName = (p: Pack) => `${p.cast.map((c) => c.name).join(" ")} ${p.sourceTitle} ${p.title}`;
/** Naam ke alawa jis se dhoondh sakte ho: "4k", "clip pack", "upscaled", "s1 ep2" */
const packTags = (p: Pack) => [typeLabel[p.type], p.customType, p.quality, p.season, processingLabel(p), p.fps ? `${p.fps}fps` : ""].filter(Boolean).join(" ");
/** Lists ke filter box ke liye: naam + tags ek saath ("gojo 4k") */
export const packText = (p: Pack) => `${packName(p)} ${packTags(p)}`;
const titleText = (s: Source) => `${s.title} ${s.characters.join(" ")} ${s.genres.join(" ")}`;

/**
 * Titles aur packs ek hi faisla maante hain: kahin bhi seedha match ho toh galat spelling wale nahi, warna "yuki" pe "Yuji"
 * ke packs bhi aa jaate. Aakhri jawab yaad (teen baar bulate hain, ek hi query).
 */
let last: { index: SearchIndex; query: string; fuzzy: boolean } | null = null;
function isFuzzy(index: SearchIndex, query: string): boolean {
  if (last && last.index === index && last.query === query) return last.fuzzy;
  const q = parseQuery(query);
  const hit = (t: string) => matchRank(t, q!, false) !== null;
  const fuzzy = q !== null && !index.titles.some((s) => hit(titleText(s))) && !index.packs.some((p) => hit(packText(p)));
  last = { index, query, fuzzy };
  return fuzzy;
}

/** Sirf galat spelling wale results? Page "Did you mean" jaisa line dikhata hai */
export const onlySimilar = (index: SearchIndex, query: string) => isFuzzy(index, query);

/** Jo mile, sabse sahi pehle, phir sabse zyada downloads. `moreOf`: naam + tags; sirf inse mila toh naam wale ke neeche */
function find<T extends { downloads: number }>(index: SearchIndex, items: T[], query: string, textOf: (item: T) => string, moreOf: (item: T) => string): T[] {
  const q = parseQuery(query);
  if (!q) return [];
  const fuzzy = isFuzzy(index, query);
  return items
    .map((item) => {
      const rank = matchRank(textOf(item), q, fuzzy);
      if (rank !== null) return { item, rank };
      const more = matchRank(moreOf(item), q, fuzzy);
      return { item, rank: more === null ? null : more + 4 };
    })
    .filter((r): r is { item: T; rank: number } => r.rank !== null)
    .sort((a, b) => a.rank - b.rank || b.item.downloads - a.item.downloads)
    .map((r) => r.item);
}

/** Titles: naam wale pehle, phir jinme is naam ka character hai ("gojo" → Jujutsu Kaisen), ya genre */
export function searchTitles(index: SearchIndex, query: string): Source[] {
  return find(index, index.titles, query, (s) => s.title, titleText);
}

/** Packs: character ya title ke naam pe, phir tags pe (quality, type, season) */
export function searchPacks(index: SearchIndex, query: string): Pack[] {
  return find(index, index.packs, query, packName, packText);
}

/** Search box ke "popular" chips: is hafte ke top characters ke naam (ek naam ek baar) */
export function popularNames(characters: CharacterEntry[], n: number) {
  return [...new Set(characters.map((c) => c.name))].slice(0, n);
}
