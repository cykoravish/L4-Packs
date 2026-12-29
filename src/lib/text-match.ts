/**
 * Search ka matcher, ek hi jagah (client 26 Dec: "captn america" se Captain America milna chahiye). Site ki search, lists ke
 * search box, request box aur Discord bot sab yahi chalate hain, isliye koi import nahi.
 *
 * Do darje:
 * - strict: seedha naam, bina accents / spaces / chinh ke ("spiderman" = "Spider-Man"), short naam ("gta 6", "jjk"), ya har shabd
 *   ka shuru ("cap am").
 * - fuzzy: spelling galat. Sirf tab dikhao jab strict mein kuch na mile, warna "Yuki" pe "Yuji" bhi aa jaata.
 */

/** Log inhe aise likhte hain; baaki short naam pehle aksharon se khud bante hain (aot, gta, mha…) */
const aliases: Record<string, string> = {
  jjk: "jujutsu kaisen",
  csm: "chainsaw man",
  dbz: "dragon ball z",
  dbs: "dragon ball super",
  snk: "attack on titan",
  kny: "demon slayer",
  bnha: "my hero academia",
  opm: "one punch man",
  mcu: "marvel",
  cod: "call of duty",
  re: "resident evil",
  ds: "demon slayer",
  bb: "breaking bad",
  hp: "harry potter",
  sw: "star wars",
};

const romans: Record<string, string> = { ii: "2", iii: "3", iv: "4", vi: "6", vii: "7", viii: "8", ix: "9" };

/** Chhote akshar, bina accents aur chinh ke; "VI" → "6" taaki "gta 6" bhi mile */
export function fold(text: string): string {
  const words = text
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(" ");
  return words.map((w, i) => (i > 0 ? (romans[w] ?? (w === "v" && i === words.length - 1 ? "5" : w)) : w)).join(" ");
}

type Folded = { text: string; words: string[]; tight: string; initials: string };
const cache = new Map<string, Folded>();

function folded(raw: string): Folded {
  const hit = cache.get(raw);
  if (hit) return hit;
  const text = fold(raw);
  const words = text.split(" ").filter(Boolean);
  const value = { text, words, tight: words.join(""), initials: words.map((w) => (/^\d+$/.test(w) ? w : w[0])).join("") };
  // Worker / browser ki memory: bahut bada na ho
  if (cache.size > 20_000) cache.clear();
  cache.set(raw, value);
  return value;
}

/** Inka naam se lena-dena nahi: "ada wong scenepack" = "ada wong" */
const filler = new Set(["pack", "packs", "scenepack", "scenepacks", "clip", "clips", "clippack", "clippacks", "scene", "scenes", "from", "the", "of", "and"]);

type Query = { text: string; tight: string; words: string[]; alias: string | null };

/** null = khaali query */
export function parseQuery(raw: string): Query | null {
  const text = fold(raw);
  if (!text) return null;
  const all = text.split(" ");
  const real = all.filter((w) => !filler.has(w));
  const words = real.length ? real : all;
  // "re 4" → "resident evil 4", "jjk gojo" → "jujutsu kaisen gojo"
  const long = words.map((w) => (Object.hasOwn(aliases, w) ? aliases[w] : w)).join(" ");
  return { text, tight: all.join(""), words, alias: long === words.join(" ") ? null : long };
}

/** Kitne akshar badalne honge (padosi akshar ulte hona = 1). `max` se zyada ho toh turant max + 1 */
function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let before: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1];
      let d = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (same ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, before[j - 2] + 1);
      row.push(d);
      best = Math.min(best, d);
    }
    if (best > max) return max + 1;
    before = prev;
    prev = row;
  }
  return prev[b.length];
}

/** Ek likha shabd is shabd ki galat spelling ho sakta hai? Chhote shabd: koi galti nahi, warna sab kuch milne lagta */
function near(q: string, word: string): boolean {
  if (word.startsWith(q)) return true;
  if (q.length < 4 || /^\d+$/.test(q)) return false;
  const max = Math.max(q.length, word.length) >= 6 ? 2 : 1;
  // Do galtiyan tabhi maaf jab pehla akshar sahi ho
  const ok = (d: number) => d <= 1 || (d <= max && q[0] === word[0]);
  if (ok(distance(q, word, max))) return true;
  // Abhi poora likha nahi: "captn amer" (shabd ka utna hi hissa dekho)
  return word.length > q.length + 1 && q.length >= 5 && distance(q, word.slice(0, q.length + 1), 1) <= 1;
}

/**
 * 0 = naam isi se shuru, 1 = koi shabd isi se shuru, 2 = beech mein kahin, 3 = shabd alag order / short naam, 9 = galat spelling.
 * null = nahi mila.
 */
export function matchRank(raw: string, q: Query, fuzzy: boolean): number | null {
  const t = folded(raw);
  if (t.text.startsWith(q.text)) return 0;
  if (` ${t.text}`.includes(` ${q.text}`)) return 1;
  if (t.text.includes(q.text) || (q.tight.length > 2 && t.tight.includes(q.tight))) return 2;
  if (q.tight.length > 1 && t.words.length > 1 && t.initials.startsWith(q.tight)) return 3;
  if (q.alias && ` ${t.text}`.includes(` ${q.alias}`)) return 3;
  if (q.words.every((w) => t.words.some((x) => x.startsWith(w)))) return 3;
  // "jjk gojo": poora naam + baaki shabd, alag order mein bhi
  if (q.alias && q.alias.split(" ").every((w) => t.words.some((x) => x.startsWith(w)))) return 3;
  if (!fuzzy) return null;
  if (q.words.every((w) => t.words.some((x) => near(w, x)))) return 9;
  // Space galat jagah: "cap tainamerica"
  return q.tight.length >= 6 && t.tight.length <= q.tight.length + 2 && distance(q.tight, t.tight, 2) <= 2 ? 9 : null;
}

/** List ko text se chhaano (order wahi rehta hai). Seedha kuch na mile tabhi galat spelling wale */
export function filterText<T>(items: readonly T[], raw: string, textOf: (item: T) => string): T[] {
  const q = parseQuery(raw);
  if (!q) return raw.trim() ? [] : [...items];
  const strict = items.filter((i) => matchRank(textOf(i), q, false) !== null);
  return strict.length ? strict : items.filter((i) => matchRank(textOf(i), q, true) !== null);
}
