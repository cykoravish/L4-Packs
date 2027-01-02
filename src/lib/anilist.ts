import { CAST_IMPORT, plainText, uniquePeople, type FoundCharacter, type FoundTitle, type Lookup, type TitleFacts, type TitlePerson } from "./source-info";

// AniList (anime + manga). Key nahi chahiye aur browser se seedha chalta hai, isliye hamare server ka koi
// request kharch nahi hota.

async function ask<T>(query: string, variables: Record<string, unknown>): Promise<T | null> {
  try {
    const res = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(12_000),
    });
    return res.ok ? ((await res.json()) as { data: T }).data : null;
  } catch {
    return null;
  }
}

const failed = { ok: false, message: "AniList didn't answer. Wait a minute and try again, or fill it in by hand." } as const;

type Media = {
  id: number;
  title: { english: string | null; romaji: string | null };
  synonyms: string[];
  startDate: { year: number | null };
  description: string | null;
  coverImage: { extraLarge: string | null };
  bannerImage: string | null;
};

export async function searchAniList(q: string, kind: "anime" | "manga"): Promise<Lookup<FoundTitle>> {
  const data = await ask<{ Page: { media: Media[] } }>(
    `query($q:String,$t:MediaType){Page(perPage:8){media(search:$q,type:$t,isAdult:false,sort:SEARCH_MATCH){
      id title{english romaji} synonyms startDate{year} description(asHtml:false) coverImage{extraLarge} bannerImage}}}`,
    { q, t: kind === "anime" ? "ANIME" : "MANGA" },
  );
  if (!data) return failed;
  return {
    ok: true,
    items: data.Page.media.map((m) => ({
      ref: `anilist:${m.id}`,
      title: m.title.english ?? m.title.romaji ?? "Untitled",
      also: [m.title.romaji, ...m.synonyms].filter((n) => n !== null),
      year: m.startDate.year,
      description: plainText(m.description),
      poster: m.coverImage.extraLarge,
      backdrop: m.bannerImage,
    })),
  };
}

export async function aniListCharacters(ref: string): Promise<Lookup<FoundCharacter>> {
  const data = await ask<{ Media: { characters: { nodes: { name: { full: string | null }; image: { large: string | null } }[] } } }>(
    `query($id:Int){Media(id:$id){characters(sort:[ROLE,FAVOURITES_DESC],perPage:25){nodes{name{full} image{large}}}}}`,
    { id: Number(ref.split(":")[1]) },
  );
  if (!data) return failed;
  return {
    ok: true,
    items: data.Media.characters.nodes
      .filter((c) => c.name.full)
      // Photo na ho toh AniList "default.jpg" deta hai
      .map((c) => ({ name: c.name.full!.replace(/\s+/g, " ").trim(), image: c.image.large?.includes("/default.") ? null : c.image.large })),
  };
}

type Staff = { role: string; node: { id: number; name: { full: string | null }; image: { large: string | null } } };
const photo = (url: string | null | undefined) => (!url || url.includes("/default.") ? null : url);

/** Genres, studio, director (anime) ya writer / artist (manga), Japanese voice cast */
export async function aniListFacts(ref: string): Promise<TitleFacts | null> {
  const data = await ask<{
    Media: {
      genres: string[];
      studios: { nodes: { id: number; name: string }[] };
      staff: { edges: Staff[] };
      characters: { edges: { node: { name: { full: string | null } }; voiceActors: Staff["node"][] }[] };
    };
  }>(
    `query($id:Int){Media(id:$id){genres studios(isMain:true){nodes{id name}}
      staff(sort:[RELEVANCE],perPage:25){edges{role node{id name{full} image{large}}}}
      characters(sort:[ROLE,FAVOURITES_DESC],perPage:${CAST_IMPORT}){edges{node{name{full}} voiceActors(language:JAPANESE,sort:[RELEVANCE]){id name{full} image{large}}}}}}`,
    { id: Number(ref.split(":")[1]) },
  );
  const m = data?.Media;
  if (!m) return null;
  const person = (n: Staff["node"], role: TitlePerson["role"], character = ""): TitlePerson[] =>
    n.name.full ? [{ ref: `anilist:${n.id}`, name: n.name.full.replace(/\s+/g, " ").trim(), role, character, image: photo(n.image.large) }] : [];
  return {
    genres: m.genres,
    people: uniquePeople([
      ...m.staff.edges.flatMap((e) => (/^(chief )?director$/i.test(e.role) ? person(e.node, "director") : /^(story( & art)?|art|original creator|original story)( \(.*\))?$/i.test(e.role) ? person(e.node, "creator") : [])),
      ...m.studios.nodes.slice(0, 2).map((s): TitlePerson => ({ ref: `anilist-studio:${s.id}`, name: s.name, role: "studio", character: "", image: null })),
      ...m.characters.edges.flatMap((e) => (e.voiceActors[0] ? person(e.voiceActors[0], "voice", e.node.name.full ?? "") : [])),
    ]),
  };
}
