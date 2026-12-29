import { sourceLine, type Category, type CharacterEntry, type Pack, type Source } from "./catalog";
import { matchRank, parseQuery } from "./text-match";
import { formatCount, formatGb } from "./utils";

/**
 * Search (Ctrl+K palette, /search page, hero search, request box). Browser mein chalta hai, ek index pe:
 * `/api/search-index` (cached JSON, admin change pe naya) → `useSearchIndex()` (components/site/search-index.ts).
 * Prefix match pehle, phir downloads. Galat spelling, accents, short naam: lib/text-match.ts.
 */

export type SearchIndex = {
  categories: Category[];
  /** Sirf wo titles jinke packs hain */
  titles: Source[];
  characters: CharacterEntry[];
  packs: Pack[];
};

export type SearchGroup = "Titles" | "Characters" | "Packs";

export type SearchResult = {
  id: string;
  group: SearchGroup;
  title: string;
  subtitle: string;
  image: string;
  href: string;
  meta?: string;
};

const packText = (p: Pack) => `${p.character} ${p.sourceTitle} ${p.title}`;

/**
 * Teeno groups (titles, characters, packs) ek hi faisla maante hain: kahin bhi seedha match ho toh galat spelling wale nahi,
 * warna "yuki" pe title mil jaata aur saath mein "Yuji" character bhi. Aakhri jawab yaad (teen baar bulate hain, ek hi query).
 */
let last: { index: SearchIndex; query: string; fuzzy: boolean } | null = null;
function isFuzzy(index: SearchIndex, query: string): boolean {
  if (last && last.index === index && last.query === query) return last.fuzzy;
  const q = parseQuery(query);
  const hit = (t: string) => matchRank(t, q!, false) !== null;
  const fuzzy = q !== null && !index.titles.some((s) => hit(s.title)) && !index.characters.some((c) => hit(c.name)) && !index.packs.some((p) => hit(packText(p)));
  last = { index, query, fuzzy };
  return fuzzy;
}

/** Sirf galat spelling wale results? Page "Did you mean" jaisa line dikhata hai */
export const onlySimilar = (index: SearchIndex, query: string) => isFuzzy(index, query);

/** Jo mile, sabse sahi pehle, phir sabse zyada downloads */
function find<T extends { downloads: number }>(index: SearchIndex, items: T[], query: string, textOf: (item: T) => string): T[] {
  const q = parseQuery(query);
  if (!q) return [];
  const fuzzy = isFuzzy(index, query);
  return items
    .map((item) => ({ item, rank: matchRank(textOf(item), q, fuzzy) }))
    .filter((r): r is { item: T; rank: number } => r.rank !== null)
    .sort((a, b) => a.rank - b.rank || b.item.downloads - a.item.downloads)
    .map((r) => r.item);
}

/** Titles, naam pe. Khaali query = is hafte ke top titles */
export function searchTitles(index: SearchIndex, query: string, limit = Infinity): Source[] {
  if (!query.trim()) return [...index.titles].sort((a, b) => b.week - a.week || b.downloads - a.downloads).slice(0, limit);
  return find(index, index.titles, query, (s) => s.title).slice(0, limit);
}

/**
 * Characters, naam pe: jo naam se shuru ho woh pehle, phir downloads.
 * Anime + manga dono mein same character (Gojo, Gon) ek hi baar: zyada downloads wala.
 */
export function searchCharacterEntries(index: SearchIndex, query: string): CharacterEntry[] {
  return find(index, index.characters, query, (c) => c.name).filter((c, i, list) => list.findIndex((o) => o.name === c.name && o.sourceTitle === c.sourceTitle) === i);
}

/** Packs, character ya title ke naam pe */
export function searchPacks(index: SearchIndex, query: string, limit = Infinity): Pack[] {
  return find(index, index.packs, query, packText).slice(0, limit);
}

/** Hero search ka dropdown: thode characters, titles, packs ek list mein */
export function quickSearch(index: SearchIndex, query: string, perGroup = 5): SearchResult[] {
  const categoryById = new Map(index.categories.map((c) => [c.id, c]));
  const titles = searchTitles(index, query, perGroup).map<SearchResult>((s) => {
    const c = categoryById.get(s.category);
    return {
      id: `t-${s.slug}`,
      group: "Titles",
      title: s.title,
      subtitle: c ? sourceLine(s, c) : "",
      image: s.poster,
      href: `/source/${s.slug}`,
      meta: `${s.packs} packs`,
    };
  });
  const characters = searchCharacterEntries(index, query)
    .slice(0, perGroup)
    .map<SearchResult>((c) => ({ id: `c-${c.key}`, group: "Characters", title: c.name, subtitle: c.sourceTitle, image: c.image, href: c.href, meta: `${c.packs} packs` }));
  const packs = searchPacks(index, query, perGroup).map<SearchResult>((p) => ({
    id: `p-${p.id}`,
    group: "Packs",
    title: p.title,
    subtitle: `${p.sourceTitle} · ${p.quality} · ${formatGb(p.sizeGb)}`,
    image: p.image,
    href: `/pack/${p.id}`,
    meta: `${formatCount(p.downloads)} dl`,
  }));
  return [...characters, ...titles, ...packs];
}

/** Search box ke "popular" chips: is hafte ke top characters ke naam (ek naam ek baar) */
export function popularNames(characters: CharacterEntry[], n: number) {
  return [...new Set(characters.map((c) => c.name))].slice(0, n);
}
