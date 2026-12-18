import { packLabel, sourceLine, type Category, type CharacterEntry, type Pack, type Source } from "./catalog";
import { formatCount } from "./utils";

/**
 * Search (Ctrl+K palette, /search page, hero search, request box). Browser mein chalta hai, ek index pe:
 * `/api/search-index` (cached JSON, admin change pe naya) → `useSearchIndex()` (components/site/search-index.ts).
 * Prefix match pehle, phir downloads. Typo tolerance nahi (SQLite FTS5 baad mein, jab data bahut ho).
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

const normalise = (text: string) => text.trim().toLowerCase();

/** Text (ya uska koi word) query se shuru ho toh 0, warna 1: prefix matches pehle */
const rank = (text: string, q: string) =>
  text.toLowerCase().startsWith(q) || text.toLowerCase().split(/\s+/).some((w) => w.startsWith(q)) ? 0 : 1;

/** Titles, naam pe. Khaali query = is hafte ke top titles */
export function searchTitles(index: SearchIndex, query: string, limit = Infinity): Source[] {
  const q = normalise(query);
  if (!q) return [...index.titles].sort((a, b) => b.week - a.week || b.downloads - a.downloads).slice(0, limit);
  return index.titles
    .filter((s) => s.title.toLowerCase().includes(q))
    .sort((a, b) => rank(a.title, q) - rank(b.title, q) || b.downloads - a.downloads)
    .slice(0, limit);
}

/**
 * Characters, naam pe: jo naam se shuru ho woh pehle, phir downloads.
 * Anime + manga dono mein same character (Gojo, Gon) ek hi baar: zyada downloads wala.
 */
export function searchCharacterEntries(index: SearchIndex, query: string): CharacterEntry[] {
  const q = normalise(query);
  if (!q) return [];
  return index.characters
    .filter((c) => c.name.toLowerCase().includes(q))
    .sort((a, b) => rank(a.name, q) - rank(b.name, q) || b.downloads - a.downloads)
    .filter((c, i, list) => list.findIndex((o) => o.name === c.name && o.sourceTitle === c.sourceTitle) === i);
}

/** Packs, character ya title ke naam pe */
export function searchPacks(index: SearchIndex, query: string, limit = Infinity): Pack[] {
  const q = normalise(query);
  if (!q) return [];
  return index.packs
    .filter((p) => p.character.toLowerCase().includes(q) || p.sourceTitle.toLowerCase().includes(q))
    .sort((a, b) => rank(a.character, q) - rank(b.character, q) || b.downloads - a.downloads)
    .slice(0, limit);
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
    title: packLabel(p),
    subtitle: `${p.sourceTitle} · ${p.quality} · ${p.sizeGb} GB`,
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
