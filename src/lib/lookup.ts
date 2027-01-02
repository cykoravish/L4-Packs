import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { personPhoto } from "./media";
import { CAST_IMPORT, plainText, uniquePeople, type FoundCharacter, type FoundTitle, type Lookup, type TitleFacts, type TitlePerson } from "./source-info";
import { slugify } from "./utils";

// TMDB (movies, series, asli log) aur Steam (games). Server pe, kyunki TMDB ka token secret hai aur Steam
// browser se request nahi leta. AniList browser se hi chalta hai (anilist.ts).

async function getJson<T>(url: string, headers: Record<string, string> = {}): Promise<T | null> {
  const host = new URL(url).host;
  try {
    const res = await fetch(url, { headers: { accept: "application/json", ...headers }, signal: AbortSignal.timeout(12_000) });
    if (res.ok) return (await res.json()) as T;
    console.error("[lookup]", host, res.status);
  } catch (e) {
    console.error("[lookup]", host, (e as Error).name);
  }
  return null;
}
const down = (name: string) => ({ ok: false, message: `${name} didn't answer. Try again, or fill it in by hand.` }) as const;

// ---------- TMDB ----------
// TMDB_TOKEN = "API Read Access Token". Live: `npx wrangler secret put TMDB_TOKEN`, local: .dev.vars.
async function tmdb<T>(path: string, params: Record<string, string> = {}): Promise<T | "no-token" | null> {
  const { env } = await getCloudflareContext({ async: true });
  const token = (env as { TMDB_TOKEN?: string }).TMDB_TOKEN;
  if (!token) return "no-token";
  return getJson<T>(`https://api.themoviedb.org/3${path}?${new URLSearchParams(params)}`, { authorization: `Bearer ${token}` });
}
const noToken = { ok: false, message: "TMDB isn't connected yet. Fill it in by hand for now." } as const;
const image = (path: string | null | undefined, size: "w780" | "w1280") => (path ? `https://image.tmdb.org/t/p/${size}${path}` : null);

type TmdbTitle = {
  id: number;
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  profile_path?: string | null;
};

export async function searchTmdb(q: string, kind: "movie" | "tv" | "person"): Promise<Lookup<FoundTitle>> {
  const data = await tmdb<{ results: TmdbTitle[] }>(`/search/${kind}`, { query: q, include_adult: "false" });
  if (data === "no-token") return noToken;
  if (!data) return down("TMDB");
  return {
    ok: true,
    items: data.results.slice(0, 8).map((r) => ({
      ref: `tmdb:${kind}:${r.id}`,
      title: r.title ?? r.name ?? "Untitled",
      year: Number((r.release_date ?? r.first_air_date ?? "").slice(0, 4)) || null,
      description: plainText(r.overview),
      poster: image(r.poster_path ?? r.profile_path, "w780"),
      backdrop: image(r.backdrop_path, "w1280"),
    })),
  };
}

/** Movie / series ke characters (cast). Photo actor ki hoti hai, TMDB ke paas wahi hai. */
export async function tmdbCharacters(ref: string, max = 25): Promise<Lookup<FoundCharacter>> {
  const [, kind, id] = ref.split(":");
  if (kind === "person") return { ok: true, items: [] };
  type Cast = { character?: string; roles?: { character: string }[]; profile_path: string | null };
  const data = await tmdb<{ cast: Cast[] }>(kind === "tv" ? `/tv/${id}/aggregate_credits` : `/movie/${id}/credits`);
  if (data === "no-token") return noToken;
  if (!data) return down("TMDB");
  const seen = new Set<string>();
  const items: FoundCharacter[] = [];
  for (const c of data.cast) {
    const name = (c.character ?? c.roles?.[0]?.character ?? "").replace(/\s*\((voice|uncredited|archive footage)[^)]*\)/gi, "").trim().slice(0, 80);
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    items.push({ name, image: image(c.profile_path, "w780") });
    if (items.length === max) break;
  }
  return { ok: true, items };
}

type TmdbPerson = { id: number; name: string; profile_path: string | null };
type TmdbCast = TmdbPerson & { character?: string; roles?: { character: string }[] };
type TmdbFacts = {
  genres: { name: string }[];
  production_companies: { id: number; name: string }[];
  created_by?: TmdbPerson[];
  credits?: { cast: TmdbCast[]; crew: (TmdbPerson & { job: string })[] };
  aggregate_credits?: { cast: TmdbCast[] };
};

/** Genres, director / creator, studio aur pehle ${CAST_IMPORT} actors, sab ek request mein */
export async function tmdbFacts(ref: string): Promise<Lookup<TitleFacts>> {
  const [, kind, id] = ref.split(":");
  if (kind === "person") return { ok: true, items: [{ genres: [], people: [] }] };
  const credits = kind === "tv" ? "aggregate_credits" : "credits";
  const d = await tmdb<TmdbFacts>(`/${kind}/${id}`, { append_to_response: credits });
  if (d === "no-token") return noToken;
  if (!d) return down("TMDB");
  const person = (p: TmdbPerson, role: TitlePerson["role"], character = ""): TitlePerson => ({ ref: `tmdb:${p.id}`, name: p.name, role, character, image: personPhoto(image(p.profile_path, "w780")) });
  return {
    ok: true,
    items: [
      {
        genres: d.genres.map((g) => g.name),
        people: uniquePeople([
          ...(d.credits?.crew ?? []).filter((c) => c.job === "Director").map((c) => person(c, "director")),
          ...(d.created_by ?? []).map((c) => person(c, "creator")),
          ...d.production_companies.slice(0, 2).map((c): TitlePerson => ({ ref: `tmdb-company:${c.id}`, name: c.name, role: "studio", character: "", image: null })),
          ...(d[credits]?.cast ?? []).slice(0, CAST_IMPORT).map((c) => {
            const played = c.character ?? c.roles?.[0]?.character ?? "";
            return person(c, /\(voice\b/i.test(played) ? "voice" : "cast", played.replace(/\s*\([^)]*\)/g, "").trim());
          }),
        ]),
      },
    ],
  };
}

// ---------- Steam ----------
const steamFile = (id: number, file: string) => `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${id}/${file}`;

export async function searchSteam(q: string): Promise<Lookup<FoundTitle>> {
  const data = await getJson<{ items: { type: string; id: number; name: string }[] }>(
    `https://store.steampowered.com/api/storesearch/?${new URLSearchParams({ term: q, cc: "us", l: "en" })}`,
  );
  if (!data) return down("Steam");
  return {
    ok: true,
    items: data.items
      .filter((i) => i.type === "app")
      .slice(0, 8)
      .map((i) => ({
        ref: `steam:${i.id}`,
        title: i.name.replace(/[™®]/g, "").trim(),
        year: null, // saal + description chunne ke baad (steamDetails), warna har result pe ek request
        description: "",
        poster: steamFile(i.id, "library_600x900_2x.jpg"),
        backdrop: steamFile(i.id, "library_hero.jpg"),
      })),
  };
}

export async function steamDetails(ref: string) {
  const id = ref.split(":")[1];
  type Details = { short_description?: string; release_date?: { date?: string }; genres?: { description: string }[]; developers?: string[] };
  const data = await getJson<Record<string, { data?: Details }>>(
    `https://store.steampowered.com/api/appdetails?appids=${id}&l=en`,
  );
  const d = data?.[id]?.data;
  return { year: Number(d?.release_date?.date?.match(/\b(19|20)\d{2}\b/)?.[0]) || null, description: plainText(d?.short_description), genres: d?.genres?.map((g) => g.description) ?? [], developers: d?.developers ?? [] };
}

export async function steamFacts(ref: string): Promise<Lookup<TitleFacts>> {
  const d = await steamDetails(ref);
  return {
    ok: true,
    items: [
      {
        genres: d.genres,
        // Steam developer ki id nahi deta, naam hi pehchaan hai
        people: uniquePeople(d.developers.slice(0, 2).map((name) => ({ ref: slugify(name) ? `steam-dev:${slugify(name).slice(0, 80)}` : null, name, role: "studio", character: "", image: null }))),
      },
    ],
  };
}
