import { characterSlug, getCategory, getSource, packs, sources, trending, type Pack, type Source } from "./mock-data";
import { formatCount } from "./utils";

/**
 * Client-side search over the mock data — shared by the Ctrl+K palette and the /search page.
 * Phase E replaces this with a Postgres full-text + pg_trgm query.
 */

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

/** 0 when the text (or one of its words) starts with the query, 1 otherwise — prefix matches first. */
const rank = (text: string, q: string) =>
  text.toLowerCase().startsWith(q) || text.toLowerCase().split(/\s+/).some((w) => w.startsWith(q)) ? 0 : 1;

export const packLabel = (p: Pack) => `${p.character} ${p.type === "scenepack" ? "Scenepack" : "Clip pack"}`;

const titleResult = (s: Source): SearchResult => ({
  id: `t-${s.slug}`,
  group: "Titles",
  title: s.title,
  subtitle: getCategory(s.category).people ? getCategory(s.category).label : `${getCategory(s.category).label} · ${s.year}`,
  image: s.poster,
  href: `/source/${s.slug}`,
  meta: `${s.packs} packs`,
});

export function searchTitles(query: string, limit = Infinity): SearchResult[] {
  const q = normalise(query);
  if (!q) return trending.slice(0, limit).map(titleResult);
  return sources
    .filter((s) => s.title.toLowerCase().includes(q))
    .sort((a, b) => rank(a.title, q) - rank(b.title, q))
    .slice(0, limit)
    .map(titleResult);
}

export function searchCharacters(query: string, limit = Infinity): SearchResult[] {
  const q = normalise(query);
  if (!q) return [];
  return sources
    .flatMap((s) => s.characters.map((name) => ({ name, s })))
    .filter(({ name }) => name.toLowerCase().includes(q))
    .sort((a, b) => rank(a.name, q) - rank(b.name, q))
    .slice(0, limit)
    .map(({ name, s }) => ({
      id: `c-${s.slug}-${name}`,
      group: "Characters",
      title: name,
      subtitle: s.title,
      image: s.poster,
      // jumps to that character's group on the source page
      href: `/source/${s.slug}#c-${characterSlug(name)}`,
    }));
}

export function searchPacks(query: string, limit = Infinity): SearchResult[] {
  const q = normalise(query);
  if (!q) return [];
  return packs
    .filter((p) => p.character.toLowerCase().includes(q) || getSource(p.sourceSlug).title.toLowerCase().includes(q))
    .sort((a, b) => rank(a.character, q) - rank(b.character, q) || b.downloads - a.downloads)
    .slice(0, limit)
    .map((p) => ({
      id: `p-${p.id}`,
      group: "Packs",
      title: packLabel(p),
      subtitle: `${getSource(p.sourceSlug).title} · ${p.quality} · ${p.sizeGb} GB`,
      image: p.image,
      href: `/pack/${p.id}`,
      meta: `${formatCount(p.downloads)} dl`,
    }));
}

/** Palette results: a few of each group (trending titles when the query is empty). */
export function quickSearch(query: string, perGroup = 5): SearchResult[] {
  return [...searchTitles(query, perGroup), ...searchCharacters(query, perGroup), ...searchPacks(query, perGroup)];
}
