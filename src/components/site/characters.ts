import { characterSlug, getSource, packs } from "@/lib/mock-data";
import type { CharacterEntry } from "./cf";

// Concept C ka data helper: homepage aur pack page dono yahi use karte hain.
/** Packs ko (title + character) se group karke ek list: downloads ke hisaab se */
export function characterEntries(): CharacterEntry[] {
  const map = new Map<string, CharacterEntry>();
  for (const p of packs) {
    const key = `${p.sourceSlug}:${p.character}`;
    const source = getSource(p.sourceSlug);
    const e = map.get(key);
    // Asli portrait (poster nahi) wali image ko tarjeeh
    const portrait = p.image !== source.poster;
    if (e) {
      e.packs += 1;
      e.downloads += p.downloads;
      if (portrait) e.image = p.image;
    } else {
      map.set(key, {
        key,
        name: p.character,
        sourceSlug: p.sourceSlug,
        sourceTitle: source.title,
        image: p.image,
        packs: 1,
        downloads: p.downloads,
        // Lab demo: naye source page pe us character ka section
        href: `/source/${p.sourceSlug}#c-${characterSlug(p.character)}`,
        move: 0,
      });
    }
  }
  return [...map.values()]
    .sort((a, b) => b.downloads - a.downloads)
    .map((e, i) => ({ ...e, move: [3, 0, 1, -1, 5, 2, -2, 0, 4, -3, 1, 6][i % 12] }));
}

// Characters ek baar bante hain (1156 packs se), har keystroke pe nahi
let entries: CharacterEntry[] | null = null;
export const allCharacters = () => (entries ??= characterEntries());

/**
 * Character search (/search page + Ctrl+K palette): naam pe match, jo naam se shuru ho woh pehle, phir downloads.
 * Anime + manga dono mein same character (Gojo, Gon) ek hi baar: zyada downloads wala. `q` lowercase ho.
 */
export function searchCharacterEntries(q: string) {
  const starts = (name: string) => name.toLowerCase().split(/\s+/).some((w) => w.startsWith(q)) || name.toLowerCase().startsWith(q);
  return allCharacters()
    .filter((c) => c.name.toLowerCase().includes(q))
    .sort((a, b) => Number(starts(b.name)) - Number(starts(a.name)) || b.downloads - a.downloads)
    .filter((c, i, list) => list.findIndex((o) => o.name === c.name && o.sourceTitle === c.sourceTitle) === i);
}
