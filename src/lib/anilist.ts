import { plainText, type FoundCharacter, type FoundTitle, type Lookup } from "./source-info";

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
  startDate: { year: number | null };
  description: string | null;
  coverImage: { extraLarge: string | null };
  bannerImage: string | null;
};

export async function searchAniList(q: string, kind: "anime" | "manga"): Promise<Lookup<FoundTitle>> {
  const data = await ask<{ Page: { media: Media[] } }>(
    `query($q:String,$t:MediaType){Page(perPage:8){media(search:$q,type:$t,isAdult:false,sort:SEARCH_MATCH){
      id title{english romaji} startDate{year} description(asHtml:false) coverImage{extraLarge} bannerImage}}}`,
    { q, t: kind === "anime" ? "ANIME" : "MANGA" },
  );
  if (!data) return failed;
  return {
    ok: true,
    items: data.Page.media.map((m) => ({
      ref: `anilist:${m.id}`,
      title: m.title.english ?? m.title.romaji ?? "Untitled",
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
