// Sources ke auto info ke shared types (server: lookup.ts, browser: anilist.ts). Yahan koi fetch nahi.

/** Bahar se mila ek title. `ref` = sources.external_ref */
export type FoundTitle = { ref: string; title: string; year: number | null; description: string; poster: string | null; backdrop: string | null };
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
