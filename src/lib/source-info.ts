// Sources ke auto info ke shared types (server: lookup.ts, browser: anilist.ts). Yahan koi fetch nahi.

/** Bahar se mila ek title. `ref` = sources.external_ref, `also` = doosre naam (AniList) */
export type FoundTitle = { ref: string; title: string; also?: string[]; year: number | null; description: string; poster: string | null; backdrop: string | null };
export type FoundCharacter = { name: string; image: string | null };
export type Lookup<T> = { ok: true; items: T[] } | { ok: false; message: string };

export type Provider = "anilist" | "tmdb" | "steam";
export const providerName: Record<Provider, string> = { anilist: "AniList", tmdb: "TMDB", steam: "Steam" };

/** Kaunsi category kahan se. Asli log (sports, K-pop, actors…) TMDB ke person search se. */
export const providerFor = (categoryId: string): Provider =>
  categoryId === "anime" || categoryId === "manga" ? "anilist" : categoryId === "game" ? "steam" : "tmdb";

export const isRef = (v: string) => /^(tmdb:(movie|tv|person)|anilist|steam):\d{1,12}$/.test(v);
export const refProvider = (ref: string | null) => (ref ? (ref.split(":")[0] as Provider) : null);

const entities: Record<string, string> = { quot: '"', "#39": "'", "#039": "'", rsquo: "'", amp: "&", nbsp: " ", mdash: ", " };

/** HTML / zyada lamba text → saada description (max `n` akshar, poore shabd pe) */
export function plainText(html: string | null | undefined, n = 600) {
  const t = (html ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&(#?\w+);/g, (m, e: string) => entities[e] ?? m)
    .replace(/\s+/g, " ")
    .trim();
  return t.length <= n ? t : `${t.slice(0, n).replace(/\s+\S*$/, "")}…`;
}

/* ---------------- Genres, cast, director, studio ---------------- */

export type PersonRole = "cast" | "voice" | "director" | "creator" | "studio";
export const personRoles: Record<PersonRole, string> = { cast: "Actor", voice: "Voice actor", director: "Director", creator: "Creator", studio: "Studio" };
/** Ek title ka ek insaan / studio. `ref` = provider ki pakki id: same naam wale do log alag rehte hain. Haath se likhe ka null */
export type TitlePerson = { ref: string | null; name: string; role: PersonRole; character: string; image: string | null };
export type TitleFacts = { genres: string[]; people: TitlePerson[] };

export const MAX_GENRES = 8;
export const MAX_PEOPLE = 40;
/** Import mein itne actors: pehle wale mukhya hote hain */
export const CAST_IMPORT = 12;
export const isPersonRef = (v: string) => /^(tmdb|tmdb-company|anilist|anilist-studio):\d{1,12}$|^steam-dev:[a-z0-9-]{1,80}$/.test(v);

/** Ek hi insaan ek role mein ek baar (do characters nibhaye ho toh pehla) */
export function uniquePeople(list: TitlePerson[]) {
  const seen = new Set<string>();
  return list.filter((p) => {
    const key = `${p.role}:${p.ref ?? p.name.toLowerCase()}`;
    return !seen.has(key) && seen.add(key);
  });
}
/** "Naruto: Shippuden" = "naruto shippuden": backfill mein sirf poora milta naam maante hain */
export const sameTitle = (a: string, b: string) => {
  const key = (s: string) => s.normalize("NFKD").toLowerCase().replace(/&/g, "and").replace(/[^\p{L}\p{N}]+/gu, "");
  return key(a) !== "" && key(a) === key(b);
};

/**
 * Purane titles mein bahar ki id nahi: search ke results mein wahi title dhoondo, warna null (kisi aur film ke log na aa jaayein).
 * Poora naam, ya saal wahi ho toh doosra naam / naam ka ek hissa: "Frieren" = "Frieren: Beyond Journey's End".
 */
export function findSameTitle(items: readonly FoundTitle[], title: string, year: number | null) {
  const near = year ? items.filter((t) => t.year === year) : items;
  const exact = near.find((t) => sameTitle(t.title, title));
  if (exact || !year) return exact ?? null;
  const names = (t: FoundTitle) => [t.title, ...(t.also ?? [])].map((n) => n.replace(/\s*\(\d{4}\)$/, ""));
  return near.find((t) => names(t).some((n) => sameTitle(n, title))) ?? near.find((t) => names(t).some((n) => n.split(":").some((part) => sameTitle(part, title)))) ?? null;
}
