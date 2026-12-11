/**
 * Mock data for the public pages (until the Postgres backend lands in Phase B).
 * Shapes follow the draft data model in CLAUDE.md so they can be swapped for DB queries later.
 * Images: TMDB (movies/series/people), AniList (anime/manga), Steam (games). TMDB must be credited in the footer.
 */

export type CategoryId =
  | "anime"
  | "movie"
  | "series"
  | "game"
  | "manga"
  | "sports"
  | "streamer"
  | "kpop"
  | "actor"
  | "celebrity";
export type SourceStatus = "new" | "working" | "remaking";
export type PackType = "scenepack" | "clippack";
export type Quality = "4K" | "2K" | "1080p" | "REMUX";
export type AudioTrack = "dub" | "sub";
/** Files kahan hain: hamare R2 storage pe upload, ya bahar ka Mega / Google Drive link (client ko dono chahiye) */
export type PackHost = "r2" | "mega" | "drive";
/** Scenepack ka type (client spec, 10 Dec). "custom" pe uploader khud naam likhta hai (customType) */
export type ScenepackType = "normal" | "parallel" | "custom";
/** Clip pack ke clips ke saath kya kiya gaya hai. Scenepack hamesha raw hota hai */
export type ClipProcessing = "raw" | "upscaled" | "interpolated" | "upscaled-interpolated";
/** Clip pack: saare clips ek video mein (combined), ya har clip alag file (separate, sirf R2 pe) */
export type ClipFormat = "combined" | "separate";

export type Category = {
  id: CategoryId;
  /** URL segment: /anime, /movies, /series, /games */
  slug: string;
  label: string;
  plural: string;
  href: string;
  description: string;
  titles: number;
  packs: number;
  /** Title ke packs kis cheez se group hote hain: kahaniyon mein "Characters", asli logon mein "Roles" / "Moments" */
  groupLabel: string;
  /** Asli log: cards pe release year nahi dikhta */
  people?: boolean;
  /** Wide, sharp backdrop nahi hai: hero aur headers mein blurred poster use hota hai */
  ambient?: boolean;
};

export type Source = {
  slug: string;
  title: string;
  category: CategoryId;
  year: number;
  poster: string;
  backdrop: string;
  characters: string[];
  packs: number;
  downloads: number;
  status?: SourceStatus;
};

export type Pack = {
  id: string;
  character: string;
  sourceSlug: string;
  type: PackType;
  quality: Quality;
  sizeGb: number;
  /** Sirf clip packs. Scenepack ek poori video hai, uska clip count nahi dikhta (client spec) */
  clips?: number;
  /** Sirf scenepacks */
  scenepackType?: ScenepackType;
  /** scenepackType "custom" ho toh uploader ka likha naam ("Action", "Fight scenes") */
  customType?: string;
  /** Sirf clip packs */
  processing?: ClipProcessing;
  /** Sirf clip packs */
  format?: ClipFormat;
  downloads: number;
  ago: string;
  /** 16:9 preview frame (pack rows, preview player) */
  thumb: string;
  /** 2:3 portrait of the character, used by the vertical pack card */
  image: string;
  /** "S1 EP2", "S2", "Chapter 3" — omitted for films */
  season?: string;
  /** Anime only */
  audio?: AudioTrack;
  /** Length of the pack's footage, "16:05" */
  duration: string;
  /** Frame rate of the clips (24 / 30 / 60) */
  fps: number;
  /** Who cut / uploaded it */
  credit: string;
  host: PackHost;
  description: string;
};

/** The fields a hand-written pack needs; the rest is filled in by `withDetails`. */
type CuratedPack = Omit<
  Pack,
  "season" | "audio" | "duration" | "credit" | "description" | "host" | "fps" | "scenepackType" | "customType" | "processing" | "format"
>;

export type HeroSlide = {
  sourceSlug: string;
  tagline: string;
  backdrop: string;
};

const tmdb = (path: string, size: "w500" | "w780" | "w1280" | "original" = "w500") =>
  `https://image.tmdb.org/t/p/${size}/${path}`;
const anilist = (path: string) => `https://s4.anilist.co/file/anilistcdn/media/anime/${path}`;
const anilistCharacter = (path: string) => `https://s4.anilist.co/file/anilistcdn/character/large/${path}`;
const steam = (appId: number, file: "library_600x900_2x.jpg" | "library_hero.jpg") =>
  `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${appId}/${file}`;

/** Manga: AniList ka cover (2:3) + banner (wide) */
const manga = (path: string) => `https://s4.anilist.co/file/anilistcdn/media/manga/${path}`;
function mangaTitle(
  slug: string,
  title: string,
  year: number,
  cover: string,
  banner: string,
  characters: string[],
  packs: number,
  downloads: number,
  status?: SourceStatus,
): Source {
  return {
    slug,
    title,
    category: "manga",
    year,
    poster: manga(`cover/large/${cover}`),
    backdrop: manga(`banner/${banner}`),
    characters,
    packs,
    downloads,
    ...(status && { status }),
  };
}

/** Asli log: TMDB profile photo hi poster hai, aur uski badi copy backdrop ka kaam karti hai */
function person(
  slug: string,
  title: string,
  category: CategoryId,
  year: number,
  profile: string,
  characters: string[],
  packs: number,
  downloads: number,
  status?: SourceStatus,
): Source {
  return {
    slug,
    title,
    category,
    year,
    poster: tmdb(profile),
    backdrop: tmdb(profile, "w780"),
    characters,
    packs,
    downloads,
    ...(status && { status }),
  };
}

export const categories: Category[] = [
  {
    id: "anime",
    slug: "anime",
    label: "Anime",
    plural: "Anime",
    href: "/anime",
    description: "Every anime scenepack and clip pack, upscaled and sorted by character.",
    titles: 312,
    packs: 2140,
    groupLabel: "Characters",
  },
  {
    id: "movie",
    slug: "movies",
    label: "Movie",
    plural: "Movies",
    href: "/movies",
    description: "Movie scenepacks in 4K and REMUX, from blockbusters to cult classics.",
    titles: 228,
    packs: 1385,
    groupLabel: "Characters",
  },
  {
    id: "series",
    slug: "series",
    label: "Series",
    plural: "TV Series",
    href: "/series",
    description: "TV series scenepacks, season by season and character by character.",
    titles: 174,
    packs: 1162,
    groupLabel: "Characters",
  },
  {
    id: "game",
    slug: "games",
    label: "Game",
    plural: "Games",
    href: "/games",
    description: "Game cinematics and gameplay clips, cut clean and ready to edit.",
    titles: 96,
    packs: 548,
    groupLabel: "Characters",
  },
  {
    id: "manga",
    slug: "manga",
    label: "Manga",
    plural: "Manga",
    href: "/manga",
    description: "Animated manga panels and manhwa scenes, cleaned up and ready for edits.",
    titles: 84,
    packs: 402,
    groupLabel: "Characters",
    ambient: true,
  },
  {
    id: "sports",
    slug: "sports",
    label: "Sports",
    plural: "Sports",
    href: "/sports",
    description: "Football, cricket, basketball, UFC and F1: goals, finishes and celebrations in clean clips.",
    titles: 118,
    packs: 690,
    groupLabel: "Moments",
    people: true,
    ambient: true,
  },
  {
    id: "streamer",
    slug: "streamers",
    label: "Streamer",
    plural: "Streamers",
    href: "/streamers",
    description: "Streamers and YouTubers: the funniest stream moments and reactions, ready to edit.",
    titles: 76,
    packs: 455,
    groupLabel: "Moments",
    people: true,
    ambient: true,
  },
  {
    id: "kpop",
    slug: "kpop",
    label: "K-Pop",
    plural: "K-Pop",
    href: "/kpop",
    description: "K-Pop stages, fancams and music video scenes, sorted by group and idol.",
    titles: 64,
    packs: 388,
    groupLabel: "Moments",
    people: true,
    ambient: true,
  },
  {
    id: "actor",
    slug: "actors",
    label: "Actor",
    plural: "Actors",
    href: "/actors",
    description: "Packs for your favourite actors, grouped by the roles they played.",
    titles: 102,
    packs: 610,
    groupLabel: "Roles",
    people: true,
    ambient: true,
  },
  {
    id: "celebrity",
    slug: "celebrities",
    label: "Celebrity",
    plural: "Celebrities",
    href: "/celebrities",
    description: "Artists, rappers and models: concerts, red carpets and interviews.",
    titles: 88,
    packs: 497,
    groupLabel: "Moments",
    people: true,
    ambient: true,
  },
];

export const sources: Source[] = [
  // ---------- Anime ----------
  {
    slug: "jujutsu-kaisen",
    title: "Jujutsu Kaisen",
    category: "anime",
    year: 2020,
    poster: anilist("cover/large/bx113415-LHBAeoZDIsnF.jpg"),
    backdrop: tmdb("gmECX1DvFgdUPjtio2zaL8BPYPu.jpg", "w1280"),
    characters: ["Satoru Gojo", "Yuji Itadori", "Megumi Fushiguro", "Sukuna", "Toji Fushiguro", "Nanami"],
    packs: 133,
    downloads: 92400,
    status: "new",
  },
  {
    slug: "solo-leveling",
    title: "Solo Leveling",
    category: "anime",
    year: 2024,
    poster: anilist("cover/large/bx151807-it355ZgzquUd.png"),
    backdrop: tmdb("xMNH87maNLt9n2bMDYeI6db5VFm.jpg", "w1280"),
    characters: ["Sung Jinwoo", "Cha Hae-In", "Igris", "Beru"],
    packs: 64,
    downloads: 48100,
    status: "new",
  },
  {
    slug: "demon-slayer",
    title: "Demon Slayer",
    category: "anime",
    year: 2019,
    poster: anilist("cover/large/bx101922-WBsBl0ClmgYL.jpg"),
    backdrop: tmdb("nTvM4mhqNlHIvUkI1gVnW6XP7GG.jpg", "w1280"),
    characters: ["Tanjiro Kamado", "Nezuko", "Zenitsu", "Inosuke", "Rengoku", "Muzan"],
    packs: 88,
    downloads: 61200,
  },
  {
    slug: "chainsaw-man",
    title: "Chainsaw Man",
    category: "anime",
    year: 2022,
    poster: anilist("cover/large/bx127230-DdP4vAdssLoz.png"),
    backdrop: tmdb("fOUKSCbZzaoQKsO39enivHnWDid.jpg", "w1280"),
    characters: ["Denji", "Makima", "Power", "Aki Hayakawa", "Reze"],
    packs: 41,
    downloads: 33900,
    status: "working",
  },
  {
    slug: "attack-on-titan",
    title: "Attack on Titan",
    category: "anime",
    year: 2013,
    poster: anilist("cover/large/bx16498-buvcRTBx4NSm.jpg"),
    backdrop: anilist("banner/16498-8jpFCOcDmneX.jpg"),
    characters: ["Levi Ackerman", "Eren Yeager", "Mikasa Ackerman", "Armin Arlert"],
    packs: 97,
    downloads: 70500,
  },
  {
    slug: "naruto-shippuden",
    title: "Naruto Shippuden",
    category: "anime",
    year: 2007,
    poster: anilist("cover/large/bx1735-kGfVm0YqCPcu.png"),
    backdrop: anilist("banner/1735.jpg"),
    characters: ["Itachi Uchiha", "Naruto Uzumaki", "Sasuke Uchiha", "Kakashi Hatake", "Madara"],
    packs: 121,
    downloads: 84300,
  },
  {
    slug: "blue-lock",
    title: "Blue Lock",
    category: "anime",
    year: 2022,
    poster: anilist("cover/large/bx137822-U8naszP96vzC.png"),
    backdrop: anilist("banner/137822-oevspckMGLuY.jpg"),
    characters: ["Yoichi Isagi", "Meguru Bachira", "Seishiro Nagi", "Rin Itoshi"],
    packs: 22,
    downloads: 16400,
    status: "remaking",
  },
  {
    slug: "frieren",
    title: "Frieren",
    category: "anime",
    year: 2023,
    poster: anilist("cover/large/bx154587-qQTzQnEJJ3oB.jpg"),
    backdrop: anilist("banner/154587-ivXNJ23SM1xB.jpg"),
    characters: ["Frieren", "Fern", "Stark", "Himmel"],
    packs: 18,
    downloads: 9800,
  },
  {
    slug: "bleach-tybw",
    title: "Bleach: TYBW",
    category: "anime",
    year: 2022,
    poster: anilist("cover/large/bx116674-p3zK4PUX2Aag.jpg"),
    backdrop: anilist("banner/116674-l2YlIyJzvGSV.jpg"),
    characters: ["Ichigo Kurosaki", "Sosuke Aizen", "Kenpachi Zaraki", "Byakuya"],
    packs: 36,
    downloads: 27100,
  },
  {
    slug: "dandadan",
    title: "Dandadan",
    category: "anime",
    year: 2024,
    poster: anilist("cover/large/bx171018-60q1B6GK2Ghb.jpg"),
    backdrop: anilist("banner/171018-SpwPNAduszXl.jpg"),
    characters: ["Momo Ayase", "Okarun", "Seiko Ayase", "Aira Shiratori"],
    packs: 14,
    downloads: 8700,
    status: "new",
  },
  {
    slug: "vinland-saga",
    title: "Vinland Saga",
    category: "anime",
    year: 2019,
    poster: anilist("cover/large/bx101348-2fhDFPCuMNiz.jpg"),
    backdrop: anilist("banner/101348-pivKKffCAwAY.jpg"),
    characters: ["Thorfinn", "Askeladd", "Thorkell", "Canute"],
    packs: 26,
    downloads: 19300,
  },
  {
    slug: "hunter-x-hunter",
    title: "Hunter x Hunter",
    category: "anime",
    year: 2011,
    poster: anilist("cover/large/bx11061-y5gsT1hoHuHw.png"),
    backdrop: anilist("banner/11061-8WkkTZ6duKpq.jpg"),
    characters: ["Killua Zoldyck", "Gon Freecss", "Hisoka", "Kurapika"],
    packs: 47,
    downloads: 35600,
  },
  {
    slug: "death-note",
    title: "Death Note",
    category: "anime",
    year: 2006,
    poster: anilist("cover/large/bx1535-kUgkcrfOrkUM.jpg"),
    backdrop: anilist("banner/1535.jpg"),
    characters: ["Light Yagami", "L Lawliet", "Ryuk", "Misa Amane"],
    packs: 29,
    downloads: 22800,
  },
  {
    slug: "spy-x-family",
    title: "Spy x Family",
    category: "anime",
    year: 2022,
    poster: anilist("cover/large/bx140960-Kb6R5nYQfjmP.jpg"),
    backdrop: anilist("banner/140960-Z7xSvkRxHKfj.jpg"),
    characters: ["Yor Forger", "Loid Forger", "Anya Forger"],
    packs: 21,
    downloads: 14200,
  },
  {
    slug: "one-piece",
    title: "One Piece",
    category: "anime",
    year: 1999,
    poster: anilist("cover/large/bx21-ELSYx3yMPcKM.jpg"),
    backdrop: anilist("banner/21-wf37VakJmZqs.jpg"),
    characters: ["Monkey D. Luffy", "Roronoa Zoro", "Sanji", "Trafalgar Law"],
    packs: 76,
    downloads: 51900,
  },

  // ---------- Movies ----------
  {
    slug: "the-batman",
    title: "The Batman",
    category: "movie",
    year: 2022,
    poster: tmdb("74xTEgt7R36Fpooo50r9T25onhq.jpg"),
    backdrop: tmdb("rvtdN5XkWAfGX6xDuPL6yYS2seK.jpg", "w1280"),
    characters: ["Bruce Wayne", "Selina Kyle", "The Riddler", "The Penguin"],
    packs: 38,
    downloads: 41700,
  },
  {
    slug: "dune-part-two",
    title: "Dune: Part Two",
    category: "movie",
    year: 2024,
    poster: tmdb("6izwz7rsy95ARzTR3poZ8H6c5pp.jpg"),
    backdrop: tmdb("eZ239CUp1d6OryZEBPnO2n87gMG.jpg", "w1280"),
    characters: ["Paul Atreides", "Chani", "Feyd-Rautha", "Stilgar"],
    packs: 27,
    downloads: 22400,
    status: "new",
  },
  {
    slug: "interstellar",
    title: "Interstellar",
    category: "movie",
    year: 2014,
    poster: tmdb("yQvGrMoipbRoddT0ZR8tPoR7NfX.jpg"),
    backdrop: tmdb("8sNiAPPYU14PUepFNeSNGUTiHW.jpg", "w1280"),
    characters: ["Cooper", "Murph", "Brand", "TARS"],
    packs: 19,
    downloads: 18900,
  },
  {
    slug: "joker",
    title: "Joker",
    category: "movie",
    year: 2019,
    poster: tmdb("udDclJoHjfjb8Ekgsd4FDteOkCU.jpg"),
    backdrop: tmdb("rlay2M5QYvi6igbGcFjq8jxeusY.jpg", "w1280"),
    characters: ["Arthur Fleck", "Murray Franklin", "Sophie Dumond"],
    packs: 24,
    downloads: 29600,
  },
  {
    slug: "oppenheimer",
    title: "Oppenheimer",
    category: "movie",
    year: 2023,
    poster: tmdb("8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg"),
    backdrop: tmdb("neeNHeXjMF5fXoCJRsOmkNGC7q.jpg", "w1280"),
    characters: ["J. Robert Oppenheimer", "Kitty", "Lewis Strauss", "General Groves"],
    packs: 17,
    downloads: 13800,
  },
  {
    slug: "john-wick-4",
    title: "John Wick: Chapter 4",
    category: "movie",
    year: 2023,
    poster: tmdb("vZloFAK7NmvMGKE7VkF5UHaz0I.jpg"),
    backdrop: tmdb("7I6VUdPj6tQECNHdviJkUHD2u89.jpg", "w1280"),
    characters: ["John Wick", "Caine", "Marquis", "Winston"],
    packs: 21,
    downloads: 20300,
  },
  {
    slug: "across-the-spider-verse",
    title: "Across the Spider-Verse",
    category: "movie",
    year: 2023,
    poster: tmdb("8Vt6mWEReuy4Of61Lnj5Xj704m8.jpg"),
    backdrop: tmdb("kVd3a9YeLGkoeR50jGEXM6EqseS.jpg", "w1280"),
    characters: ["Miles Morales", "Gwen Stacy", "Miguel O'Hara", "The Spot"],
    packs: 33,
    downloads: 31200,
    status: "working",
  },
  {
    slug: "the-dark-knight",
    title: "The Dark Knight",
    category: "movie",
    year: 2008,
    poster: tmdb("qJ2tW6WMUDux911r6m7haRef0WH.jpg"),
    backdrop: tmdb("cfT29Im5VDvjE0RpyKOSdCKZal7.jpg", "w1280"),
    characters: ["The Joker", "Batman", "Harvey Dent"],
    packs: 29,
    downloads: 38400,
  },
  {
    slug: "deadpool-and-wolverine",
    title: "Deadpool & Wolverine",
    category: "movie",
    year: 2024,
    poster: tmdb("8cdWjvZQUExUUTzyp4t6EDMubfO.jpg"),
    backdrop: tmdb("by8z9Fe8y7p4jo2YlW2SZDnptyT.jpg", "w1280"),
    characters: ["Deadpool", "Wolverine", "Cassandra Nova"],
    packs: 16,
    downloads: 15100,
  },
  {
    slug: "avengers-endgame",
    title: "Avengers: Endgame",
    category: "movie",
    year: 2019,
    poster: tmdb("jtDv3lCnST0fZRvdYFwR5CVwK2x.jpg"),
    backdrop: tmdb("7RyHsO4yDXtBv1zUU3mTpHeQ0d5.jpg", "w1280"),
    characters: ["Iron Man", "Captain America", "Thor", "Thanos"],
    packs: 42,
    downloads: 46800,
  },
  {
    slug: "top-gun-maverick",
    title: "Top Gun: Maverick",
    category: "movie",
    year: 2022,
    poster: tmdb("n0YuM4f5lvGAP6MAW2kBIzugXnc.jpg"),
    backdrop: tmdb("AaV1YIdWKnjAIAOe8UUKBFm327v.jpg", "w1280"),
    characters: ["Maverick", "Rooster", "Hangman"],
    packs: 12,
    downloads: 9400,
  },
  {
    slug: "fight-club",
    title: "Fight Club",
    category: "movie",
    year: 1999,
    poster: tmdb("jSziioSwPVrOy9Yow3XhWIBDjq1.jpg"),
    backdrop: tmdb("c6OLXfKAk5BKeR6broC8pYiCquX.jpg", "w1280"),
    characters: ["Tyler Durden", "The Narrator", "Marla Singer"],
    packs: 14,
    downloads: 17700,
  },

  // ---------- Series ----------
  {
    slug: "peaky-blinders",
    title: "Peaky Blinders",
    category: "series",
    year: 2013,
    poster: tmdb("vUUqzWa2LnHIVqkaKVlVGkVcZIW.jpg"),
    backdrop: tmdb("dzq83RHwQcnP6WGJ6YkenIqeaa5.jpg", "w1280"),
    characters: ["Thomas Shelby", "Arthur Shelby", "Alfie Solomons", "Polly Gray"],
    packs: 58,
    downloads: 52300,
  },
  {
    slug: "breaking-bad",
    title: "Breaking Bad",
    category: "series",
    year: 2008,
    poster: tmdb("anFx9aTOOYqgS3v7x3R84Kz67ly.jpg"),
    backdrop: tmdb("tsRy63Mu5cu8etL1X7ZLyf7UP1M.jpg", "w1280"),
    characters: ["Walter White", "Jesse Pinkman", "Saul Goodman", "Gus Fring"],
    packs: 49,
    downloads: 47900,
  },
  {
    slug: "the-boys",
    title: "The Boys",
    category: "series",
    year: 2019,
    poster: tmdb("in1R2dDc421JxsoRWaIIAqVI2KE.jpg"),
    backdrop: tmdb("bq28ajZaoMyzEIm6REelqyqtEDZ.jpg", "w1280"),
    characters: ["Homelander", "Billy Butcher", "Soldier Boy", "Starlight"],
    packs: 44,
    downloads: 39200,
    status: "new",
  },
  {
    slug: "stranger-things",
    title: "Stranger Things",
    category: "series",
    year: 2016,
    poster: tmdb("uOOtwVbSr4QDjAGIifLDwpb2Pdl.jpg"),
    backdrop: tmdb("9P4IIMYY3HifqeruZq0ZZ9g7YUi.jpg", "w1280"),
    characters: ["Eleven", "Steve Harrington", "Eddie Munson", "Max Mayfield"],
    packs: 53,
    downloads: 44100,
    status: "working",
  },
  {
    slug: "arcane",
    title: "Arcane",
    category: "series",
    year: 2021,
    poster: tmdb("87C0wecB8bHb1PsrKBI4kJiEkgV.jpg"),
    backdrop: tmdb("5cvnxEHT3e39DvT6ARw4GNCFrB0.jpg", "w1280"),
    characters: ["Jinx", "Vi", "Jayce", "Caitlyn", "Silco"],
    packs: 31,
    downloads: 28700,
  },
  {
    slug: "euphoria",
    title: "Euphoria",
    category: "series",
    year: 2019,
    poster: tmdb("aJrG7OkoTMPWG5c8opz8a93AZPY.jpg"),
    backdrop: tmdb("aJN0VtMbtYndK0M0XoaoKBoAzPu.jpg", "w1280"),
    characters: ["Rue Bennett", "Cassie Howard", "Maddy Perez", "Nate Jacobs"],
    packs: 37,
    downloads: 30500,
  },
  {
    slug: "game-of-thrones",
    title: "Game of Thrones",
    category: "series",
    year: 2011,
    poster: tmdb("1XS1oqL89opfnbLl8WnZY1O1uJx.jpg"),
    backdrop: tmdb("zZqpAXxVSBtxV9qPBcscfXBcL2w.jpg", "w1280"),
    characters: ["Jon Snow", "Daenerys Targaryen", "Arya Stark", "Tyrion Lannister"],
    packs: 46,
    downloads: 36800,
  },
  {
    slug: "house-of-the-dragon",
    title: "House of the Dragon",
    category: "series",
    year: 2022,
    poster: tmdb("7V0Ebks0GgpKvQ7QbLAIdX5dos4.jpg"),
    backdrop: tmdb("577eXC8wFQT0eUrJcgznSiFPRmk.jpg", "w1280"),
    characters: ["Daemon Targaryen", "Rhaenyra", "Aemond", "Alicent Hightower"],
    packs: 28,
    downloads: 21900,
  },
  {
    slug: "the-last-of-us-series",
    title: "The Last of Us",
    category: "series",
    year: 2023,
    poster: tmdb("dmo6TYuuJgaYinXBPjrgG9mB5od.jpg"),
    backdrop: tmdb("lY2DhbA7Hy44fAKddr06UrXWWaQ.jpg", "w1280"),
    characters: ["Joel Miller", "Ellie Williams", "Tommy", "Abby"],
    packs: 22,
    downloads: 18200,
    status: "remaking",
  },
  {
    slug: "wednesday",
    title: "Wednesday",
    category: "series",
    year: 2022,
    poster: tmdb("9PFonBhy4cQy7Jz20NpMygczOkv.jpg"),
    backdrop: tmdb("iHSwvRVsRyxpX7FE7GbviaDvgGZ.jpg", "w1280"),
    characters: ["Wednesday Addams", "Enid Sinclair", "Tyler Galpin"],
    packs: 19,
    downloads: 16900,
  },
  {
    slug: "squid-game",
    title: "Squid Game",
    category: "series",
    year: 2021,
    poster: tmdb("1QdXdRYfktUSONkl1oD5gc6Be0s.jpg"),
    backdrop: tmdb("2meX1nMdScFOoV4370rqHWKmXhY.jpg", "w1280"),
    characters: ["Seong Gi-hun", "The Front Man", "Cho Sang-woo"],
    packs: 23,
    downloads: 19700,
  },
  {
    slug: "dexter",
    title: "Dexter",
    category: "series",
    year: 2006,
    poster: tmdb("i8ORB1biusVy703lGxUi5Rle6zA.jpg"),
    backdrop: tmdb("nS5ZSmrX92lu1GYAlXZye1mkDfd.jpg", "w1280"),
    characters: ["Dexter Morgan", "Trinity Killer", "Debra Morgan"],
    packs: 35,
    downloads: 24600,
  },

  // ---------- Games ----------
  {
    slug: "red-dead-redemption-2",
    title: "Red Dead Redemption 2",
    category: "game",
    year: 2018,
    poster: steam(1174180, "library_600x900_2x.jpg"),
    backdrop: steam(1174180, "library_hero.jpg"),
    characters: ["Arthur Morgan", "Dutch van der Linde", "John Marston", "Sadie Adler"],
    packs: 31,
    downloads: 34800,
  },
  {
    slug: "cyberpunk-2077",
    title: "Cyberpunk 2077",
    category: "game",
    year: 2020,
    poster: steam(1091500, "library_600x900_2x.jpg"),
    backdrop: steam(1091500, "library_hero.jpg"),
    characters: ["V", "Johnny Silverhand", "Judy Alvarez", "Panam Palmer"],
    packs: 22,
    downloads: 19400,
  },
  {
    slug: "god-of-war",
    title: "God of War",
    category: "game",
    year: 2018,
    poster: steam(1593500, "library_600x900_2x.jpg"),
    backdrop: steam(1593500, "library_hero.jpg"),
    characters: ["Kratos", "Atreus", "Freya", "Baldur"],
    packs: 18,
    downloads: 16300,
  },
  {
    slug: "ghost-of-tsushima",
    title: "Ghost of Tsushima",
    category: "game",
    year: 2020,
    poster: steam(2215430, "library_600x900_2x.jpg"),
    backdrop: steam(2215430, "library_hero.jpg"),
    characters: ["Jin Sakai", "Lord Shimura", "Yuna", "Khotun Khan"],
    packs: 15,
    downloads: 12100,
    status: "new",
  },
  {
    slug: "elden-ring",
    title: "Elden Ring",
    category: "game",
    year: 2022,
    poster: steam(1245620, "library_600x900_2x.jpg"),
    backdrop: steam(1245620, "library_hero.jpg"),
    characters: ["Malenia", "Radahn", "Melina", "Ranni"],
    packs: 12,
    downloads: 10900,
  },
  {
    slug: "spider-man-remastered",
    title: "Spider-Man Remastered",
    category: "game",
    year: 2022,
    poster: steam(1817070, "library_600x900_2x.jpg"),
    backdrop: steam(1817070, "library_hero.jpg"),
    characters: ["Peter Parker", "Miles Morales", "Mary Jane", "Doctor Octopus"],
    packs: 16,
    downloads: 13600,
  },
  {
    slug: "gta-v",
    title: "Grand Theft Auto V",
    category: "game",
    year: 2013,
    poster: steam(271590, "library_600x900_2x.jpg"),
    backdrop: steam(271590, "library_hero.jpg"),
    characters: ["Trevor Philips", "Michael De Santa", "Franklin Clinton"],
    packs: 24,
    downloads: 26200,
  },
  {
    slug: "the-last-of-us-part-1",
    title: "The Last of Us Part I",
    category: "game",
    year: 2022,
    poster: steam(1888930, "library_600x900_2x.jpg"),
    backdrop: steam(1888930, "library_hero.jpg"),
    characters: ["Joel", "Ellie", "Tess", "Marlene"],
    packs: 14,
    downloads: 11800,
  },
  {
    slug: "resident-evil-4",
    title: "Resident Evil 4",
    category: "game",
    year: 2023,
    poster: steam(2050650, "library_600x900_2x.jpg"),
    backdrop: steam(2050650, "library_hero.jpg"),
    characters: ["Leon S. Kennedy", "Ada Wong", "Ashley Graham", "Luis Sera"],
    packs: 13,
    downloads: 10200,
    status: "working",
  },
  {
    slug: "black-myth-wukong",
    title: "Black Myth: Wukong",
    category: "game",
    year: 2024,
    poster: steam(2358720, "library_600x900_2x.jpg"),
    backdrop: steam(2358720, "library_hero.jpg"),
    characters: ["The Destined One", "Erlang Shen", "Yellowbrow"],
    packs: 9,
    downloads: 7400,
  },
  {
    slug: "batman-arkham-knight",
    title: "Batman: Arkham Knight",
    category: "game",
    year: 2015,
    poster: steam(208650, "library_600x900_2x.jpg"),
    backdrop: steam(208650, "library_hero.jpg"),
    characters: ["Batman", "Arkham Knight", "Scarecrow", "The Joker"],
    packs: 11,
    downloads: 9100,
  },
  {
    slug: "sekiro",
    title: "Sekiro",
    category: "game",
    year: 2019,
    poster: steam(814380, "library_600x900_2x.jpg"),
    backdrop: steam(814380, "library_hero.jpg"),
    characters: ["Wolf", "Genichiro", "Isshin", "Emma"],
    packs: 8,
    downloads: 6200,
  },

  // ---------- Manga (AniList covers + banners) ----------
  mangaTitle("berserk", "Berserk", 1989, "bx30002-Cul4OeN7bYtn.jpg", "30002-3TuoSMl20fUX.jpg", ["Guts", "Griffith", "Casca", "Serpico", "Puck"], 38, 41200, "working"),
  mangaTitle("vagabond", "Vagabond", 1998, "bx30656-9mW113O7rDnA.png", "30656-XYzvRlsc3iK4.jpg", ["Musashi Miyamoto", "Kojiro Sasaki", "Matahachi Hon'iden", "Otsu"], 24, 28700),
  mangaTitle("kagurabachi", "Kagurabachi", 2023, "bx169355-5pqzh1Wb4NOQ.png", "169355-MzURKZ3veXa7.jpg", ["Chihiro Rokuhira", "Hakuri Sazanami", "Kunishige Rokuhira", "Shiba Togo", "Hinao"], 19, 23900, "new"),
  mangaTitle("chainsaw-man-manga", "Chainsaw Man", 2018, "bx105778-euxXZEIfDY2u.png", "105778-ppHaMwown6c9.jpg", ["Denji", "Makima", "Power", "Aki Hayakawa", "Asa Mitaka", "Yoru"], 31, 21400),
  mangaTitle("jujutsu-kaisen-manga", "Jujutsu Kaisen", 2018, "bx101517-H3TdM3g5ZUe9.jpg", "101517-FrJtb3Th3HtF.jpg", ["Satoru Gojo", "Ryomen Sukuna", "Yuji Itadori", "Yuta Okkotsu", "Megumi Fushiguro"], 44, 19800, "new"),
  mangaTitle("one-piece-manga", "One Piece", 1997, "bx30013-BeslEMqiPhlk.jpg", "30013-hbbRZqC5MjYh.jpg", ["Monkey D. Luffy", "Roronoa Zoro", "Sanji", "Nico Robin", "Shanks"], 36, 17600),
  mangaTitle("vinland-saga-manga", "Vinland Saga", 2005, "bx30642-0mjRDkf4THpo.jpg", "30642-MeizzL2WDv6C.jpg", ["Thorfinn", "Askeladd", "Thorkell", "Canute"], 17, 12300),
  mangaTitle("sakamoto-days-manga", "Sakamoto Days", 2020, "bx125828-p78Z8SflkfmO.jpg", "125828-wnmpFCNg0WkK.jpg", ["Taro Sakamoto", "Shin Asakura", "Nagumo", "Lu Shaotang"], 15, 10900, "new"),
  mangaTitle("solo-leveling-manhwa", "Solo Leveling", 2018, "bx105398-b673Vt5ZSuz3.jpg", "105398-4UrEhdqZukrg.jpg", ["Sung Jinwoo", "Cha Hae-in", "Igris", "Beru"], 22, 15200),
  mangaTitle("hunter-x-hunter-manga", "Hunter x Hunter", 1998, "bx30026-uCvXMudMzmwI.jpg", "30026-JXfraiazLTQe.jpg", ["Gon Freecss", "Killua Zoldyck", "Hisoka", "Kurapika"], 14, 8800),
  mangaTitle("lookism", "Lookism", 2014, "bx86848-4CSItSclJUvi.jpg", "86848-RZa2gMxQ378D.jpg", ["Daniel Park", "Gun Park", "Goo Kim", "Johan Seong"], 13, 7400),
  mangaTitle("blue-lock-manga", "Blue Lock", 2018, "bx106130-yPNeuSu75ey1.jpg", "106130-4UbnMTU80zur.jpg", ["Yoichi Isagi", "Rin Itoshi", "Seishiro Nagi", "Meguru Bachira"], 12, 6900),

  // ---------- Sports (TMDB profile photos) ----------
  person("lionel-messi", "Lionel Messi", "sports", 2004, "nm01BgtgwhOm3zDrnlV4vG8Q4FC.jpg", ["Barcelona era", "World Cup 2022", "Inter Miami", "Argentina", "PSG"], 26, 48600, "new"),
  person("cristiano-ronaldo", "Cristiano Ronaldo", "sports", 2002, "hAsxOYVLzHIteHwqWYGYJrO0WlC.jpg", ["Real Madrid era", "Manchester United", "Portugal", "Al Nassr", "Juventus"], 24, 46100),
  person("virat-kohli", "Virat Kohli", "sports", 2008, "vRbXCIKJDAmF9Ey9zf90v7bmLqL.jpg", ["India", "RCB", "Celebrations", "Test cricket"], 18, 33800, "new"),
  person("kylian-mbappe", "Kylian Mbappé", "sports", 2015, "dd4I6meFnEJbcsTbUV6uMOWqiNE.jpg", ["Real Madrid", "PSG era", "France", "World Cup 2022"], 14, 21500),
  person("neymar", "Neymar Jr", "sports", 2009, "rSRCt66IreMqjr6IqaaCcOs4G30.jpg", ["Barcelona era", "Brazil", "PSG", "Skills"], 12, 19700),
  person("ms-dhoni", "MS Dhoni", "sports", 2004, "qcMxfhwAz2K2FyssZPDkbdqUh4g.jpg", ["2011 World Cup final", "CSK", "India", "Helicopter shots"], 11, 18200),
  person("conor-mcgregor", "Conor McGregor", "sports", 2008, "cDuLU8HyMzKo0UyGrQ6sJQPLN4t.jpg", ["UFC fights", "Press conferences", "Walkouts", "Knockouts"], 13, 16400),
  person("islam-makhachev", "Islam Makhachev", "sports", 2010, "tk30wLMsyPxRoBp8Yk7pwqq0OtD.jpg", ["UFC fights", "Octagon interviews", "Finishes"], 8, 9600),
  person("lebron-james", "LeBron James", "sports", 2003, "wcAzgD7NFT61iUJURIY26FaCVyB.jpg", ["Lakers", "Cavaliers", "Miami Heat", "Team USA"], 10, 12800),
  person("stephen-curry", "Stephen Curry", "sports", 2009, "dmLZdGhZkCYktooIp8iqXhAvoWz.jpg", ["Warriors", "Logo threes", "Team USA"], 8, 9900),
  person("lewis-hamilton", "Lewis Hamilton", "sports", 2007, "5DTGgay9x3kbacqeGArXlL4Q2Ho.jpg", ["Mercedes era", "Ferrari", "Team radio", "Onboards"], 9, 8700),
  person("max-verstappen", "Max Verstappen", "sports", 2015, "gKbcvU93FhwKZspWqJSq4tZWkcr.jpg", ["Red Bull", "Team radio", "Onboards", "Title wins"], 8, 7900),

  // ---------- Streamers & YouTubers ----------
  person("ishowspeed", "IShowSpeed", "streamer", 2016, "roX5cMVeMyuRPPcsHKdGDjGstVd.jpg", ["Live streams", "World tour", "Football", "Reactions"], 21, 39400, "new"),
  person("kai-cenat", "Kai Cenat", "streamer", 2018, "gtV65QHdb6r2xl13DYwHjnwl0ZV.jpg", ["Live streams", "Mafiathon", "Reactions", "Collabs"], 17, 28800, "new"),
  person("mrbeast", "MrBeast", "streamer", 2012, "xB7yokhM69xmaUcNvw3CnE3rXGz.jpg", ["Challenges", "Beast Games", "Reactions"], 12, 17100),
  person("xqc", "xQc", "streamer", 2014, "cMLrDRlRcM2KVYkACKFE6ioePqd.jpg", ["Live streams", "Reactions", "GTA RP"], 10, 11900),
  person("carryminati", "CarryMinati", "streamer", 2014, "rKnt11ySAGGM0MuiMRnwiyPZ4Jq.jpg", ["Roasts", "Live streams", "Reactions"], 9, 13400),
  person("pewdiepie", "PewDiePie", "streamer", 2010, "ayqMFhT5E1zQ3qFtU2GFdxEq0b5.jpg", ["Minecraft", "Meme review", "Classic era"], 8, 9800),
  person("pokimane", "Pokimane", "streamer", 2013, "u2s4jXtnGzVE9cMlqPinIeWusPB.jpg", ["Live streams", "Reactions", "Collabs"], 7, 7100),
  person("ninja", "Ninja", "streamer", 2011, "qT696UyQQtm6kU6t824R4HufWUG.jpg", ["Fortnite", "Live streams", "Reactions"], 6, 5600),
  person("markiplier", "Markiplier", "streamer", 2012, "2y59nq7vipTBdRMmMTsy1d4HeiG.jpg", ["Horror games", "Iron Lung", "Reactions"], 6, 5200),

  // ---------- K-Pop ----------
  {
    slug: "bts",
    title: "BTS",
    category: "kpop",
    year: 2013,
    poster: tmdb("16y88pwfFW6vjWKL9DjdGI8f0VE.jpg"),
    backdrop: tmdb("86X09HCJo8s83s32H2Frz7G0jMx.jpg", "w1280"),
    characters: ["Jungkook", "V", "Jimin", "RM", "Suga", "Jin", "J-Hope"],
    packs: 29,
    downloads: 37200,
  },
  {
    slug: "blackpink",
    title: "BLACKPINK",
    category: "kpop",
    year: 2016,
    poster: tmdb("6XKUL16eNIXu5USWo21MTLuyAwk.jpg"),
    backdrop: tmdb("vpo3qdjgasu2kxHIKkNIXK9hDHM.jpg", "w1280"),
    characters: ["Jennie", "Lisa", "Rosé", "Jisoo"],
    packs: 24,
    downloads: 31600,
    status: "new",
  },
  person("stray-kids", "Stray Kids", "kpop", 2018, "aQqZlWBNrEQXXR02Hy0VPADZjQU.jpg", ["Hyunjin", "Felix", "Bang Chan", "Han", "Lee Know"], 16, 19300),
  person("jennie", "Jennie", "kpop", 2016, "pNeto7Qtkhsgps1cKnUYvqqtZ2S.jpg", ["Stage performances", "Music videos", "Fancams", "Variety shows"], 14, 22100, "new"),
  person("lisa", "Lisa", "kpop", 2016, "tQfSXAadfLJN7FCKkotGchFtKXx.jpg", ["Stage performances", "Music videos", "Fancams"], 12, 18900),
  person("rose", "Rosé", "kpop", 2016, "vEBgRGb3sZ0wWnVThIl1VbKybIK.jpg", ["APT. era", "Stage performances", "Fancams"], 11, 17400),
  person("jisoo", "Jisoo", "kpop", 2016, "yMewBOV3obNFI7UuCkb8pJXjiWW.jpg", ["Stage performances", "Snowdrop", "Fancams"], 8, 10200),
  person("karina", "Karina", "kpop", 2020, "jZskpcn7wIe88ZlCS5MJvR3Th8G.jpg", ["Stage performances", "Fancams", "Music videos"], 10, 14800),
  person("winter", "Winter", "kpop", 2020, "9EEbOBYy8Gie0fnjTPiWBMVNViH.jpg", ["Stage performances", "Fancams", "Music videos"], 9, 12100),
  person("hanni", "Hanni", "kpop", 2022, "8hBMx23VzkJyBhkYNi4lJZsaYH6.jpg", ["Stage performances", "Fancams", "Music videos"], 7, 8300),

  // ---------- Actors (packs grouped by role) ----------
  person("ryan-gosling", "Ryan Gosling", "actor", 1993, "lyUyVARQKhGxaxy0FbPJCQRpiaW.jpg", ["Officer K", "The Driver", "Ken", "Sebastian", "Colt Seavers"], 19, 34100, "new"),
  person("cillian-murphy", "Cillian Murphy", "actor", 1996, "2lKs67r7FI4bPu0AXxMUJZxmUXn.jpg", ["Thomas Shelby", "J. Robert Oppenheimer", "Scarecrow", "Jim"], 17, 31800),
  person("christian-bale", "Christian Bale", "actor", 1986, "7Pxez9J8fuPd2Mn9kex13YALrCQ.jpg", ["Bruce Wayne", "Patrick Bateman", "Ken Miles", "Dicky Eklund"], 16, 29400),
  person("keanu-reeves", "Keanu Reeves", "actor", 1984, "8RZLOyYGsoRe9p44q3xin9QkMHv.jpg", ["John Wick", "Neo", "Johnny Silverhand"], 13, 22600),
  person("robert-pattinson", "Robert Pattinson", "actor", 2004, "3qZ09UE7lN6AtorfXFRYpEtSY93.jpg", ["Bruce Wayne", "Connie Nikas", "Mickey Barnes"], 11, 18700),
  person("timothee-chalamet", "Timothée Chalamet", "actor", 2008, "dFxpwRpmzpVfP1zjluH68DeQhyj.jpg", ["Paul Atreides", "Willy Wonka", "Bob Dylan", "Elio"], 12, 17900, "new"),
  person("tom-hardy", "Tom Hardy", "actor", 2001, "d81K0RH8UX7tZj49tZaQhZ9ewH.jpg", ["Bane", "Max Rockatansky", "Alfie Solomons", "Bronson"], 12, 16300),
  person("leonardo-dicaprio", "Leonardo DiCaprio", "actor", 1989, "wo2hJpn04vbtmh0B9utCFdsQhxM.jpg", ["Jordan Belfort", "Dom Cobb", "Hugh Glass", "Jack Dawson"], 11, 15100),
  person("pedro-pascal", "Pedro Pascal", "actor", 1996, "oKcMbVn0NJTNzQt0ClKKvVXkm60.jpg", ["Joel Miller", "Din Djarin", "Oberyn Martell"], 9, 11800),
  person("zendaya", "Zendaya", "actor", 2010, "1qup8tSt95HLbcy2c2xrx4iJNxv.jpg", ["Rue Bennett", "Chani", "MJ", "Tashi Duncan"], 9, 10600),
  person("margot-robbie", "Margot Robbie", "actor", 2008, "utIl43qoLn2aHBpiyp2YFOQDPPp.jpg", ["Harley Quinn", "Barbie", "Naomi Lapaglia"], 8, 9400),
  person("anya-taylor-joy", "Anya Taylor-Joy", "actor", 2014, "qYNofOjlRke2MlJVihmJmEdQI4v.jpg", ["Beth Harmon", "Furiosa", "Casey Cooke"], 7, 8200),

  // ---------- Celebrities ----------
  person("kanye-west", "Kanye West", "celebrity", 2004, "8UXVqRvg0K3ct4Yt5tF1iTRB8a0.jpg", ["Concerts", "Interviews", "Studio sessions", "Fashion week"], 15, 26300),
  person("travis-scott", "Travis Scott", "celebrity", 2012, "eBdm7HQS6lLGg4BocgfoJ5qB9yp.jpg", ["Concerts", "Utopia era", "Astroworld", "Interviews"], 13, 23900, "new"),
  person("the-weeknd", "The Weeknd", "celebrity", 2010, "7s7Rhd5dalfg9lKX2NMIT5O2sBA.jpg", ["After Hours era", "Concerts", "Super Bowl", "Music videos"], 12, 21700),
  person("playboi-carti", "Playboi Carti", "celebrity", 2011, "lL3ePatJW9xKZJmwQ1b6Y53VcOm.jpg", ["Concerts", "Rolling Loud", "Music videos"], 10, 16900, "new"),
  person("drake", "Drake", "celebrity", 2006, "tE0ZkWBP2rLj8u0NJqmMi1h1kb1.jpg", ["Concerts", "Music videos", "Interviews"], 9, 12400),
  person("taylor-swift", "Taylor Swift", "celebrity", 2006, "3AcRnnAzIkmif4U9XWPvhtNX4sK.jpg", ["Eras Tour", "Music videos", "Award shows"], 8, 11300),
  person("billie-eilish", "Billie Eilish", "celebrity", 2015, "4K69OtW6PVQ8gDozNB9Ja4j5iQS.jpg", ["Concerts", "Music videos", "Interviews"], 8, 9800),
  person("rihanna", "Rihanna", "celebrity", 2005, "feEyYnFaLsqHUnBNPlkkrqs9TeM.jpg", ["Super Bowl", "Met Gala", "Music videos"], 7, 8900),
  person("bella-hadid", "Bella Hadid", "celebrity", 2014, "sa6OSxu2zYxvEHlR16NHRlf7AUj.jpg", ["Runway", "Met Gala", "Cannes"], 7, 8100),
  person("kendall-jenner", "Kendall Jenner", "celebrity", 2014, "3cC2efbEUEk3bOGU1D5DyP4HkQo.jpg", ["Runway", "Met Gala", "Photoshoots"], 6, 6700),
];

export const heroSlides: HeroSlide[] = [
  {
    sourceSlug: "jujutsu-kaisen",
    tagline: "Every domain expansion, every Gojo moment — clean, upscaled and ready to cut.",
    backdrop: tmdb("gmECX1DvFgdUPjtio2zaL8BPYPu.jpg", "original"),
  },
  {
    sourceSlug: "the-batman",
    tagline: "Rain-soaked Gotham in 4K. Bruce, Selina and the Riddler, scene by scene.",
    backdrop: tmdb("rvtdN5XkWAfGX6xDuPL6yYS2seK.jpg", "original"),
  },
  {
    sourceSlug: "peaky-blinders",
    tagline: "By order of the Peaky Blinders — Tommy Shelby packs from all six seasons.",
    backdrop: tmdb("dzq83RHwQcnP6WGJ6YkenIqeaa5.jpg", "original"),
  },
  {
    sourceSlug: "solo-leveling",
    tagline: "Arise. Sung Jinwoo's shadow army, clipped frame-perfect for your next edit.",
    backdrop: tmdb("xMNH87maNLt9n2bMDYeI6db5VFm.jpg", "original"),
  },
  {
    sourceSlug: "red-dead-redemption-2",
    tagline: "Arthur Morgan's last ride. Cinematic cutscenes captured in 4K, no HUD.",
    backdrop: steam(1174180, "library_hero.jpg"),
  },
];

const trendingOrder = [
  "jujutsu-kaisen",
  "the-batman",
  "lionel-messi",
  "naruto-shippuden",
  "peaky-blinders",
  "berserk",
  "solo-leveling",
  "ishowspeed",
  "red-dead-redemption-2",
  "ryan-gosling",
];

const newThisWeekOrder = [
  "dandadan",
  "kagurabachi",
  "dune-part-two",
  "virat-kohli",
  "the-boys",
  "jennie",
  "ghost-of-tsushima",
  "chainsaw-man",
  "across-the-spider-verse",
  "stranger-things",
  "blue-lock",
  "resident-evil-4",
  "the-last-of-us-series",
  "frieren",
  "arcane",
];

/** Hand-picked packs with real character portraits (homepage "Latest packs" row). */
const curatedPacks: CuratedPack[] = [
  { id: "p1", character: "Satoru Gojo", sourceSlug: "jujutsu-kaisen", type: "scenepack", quality: "4K", sizeGb: 3.8, downloads: 12400, ago: "2h ago", thumb: tmdb("fHpKWq9ayzSk8nSwqRuaAUemRKh.jpg", "w780"), image: tmdb("3yFHMtdhriig4sm1w8oMQfA2gFN.jpg") },
  { id: "p2", character: "Thomas Shelby", sourceSlug: "peaky-blinders", type: "scenepack", quality: "1080p", sizeGb: 2.1, downloads: 8900, ago: "5h ago", thumb: tmdb("dzq83RHwQcnP6WGJ6YkenIqeaa5.jpg", "w780"), image: tmdb("2lKs67r7FI4bPu0AXxMUJZxmUXn.jpg") },
  { id: "p3", character: "Arthur Morgan", sourceSlug: "red-dead-redemption-2", type: "clippack", quality: "4K", sizeGb: 5.4, clips: 112, downloads: 6200, ago: "8h ago", thumb: steam(1174180, "library_hero.jpg"), image: steam(1174180, "library_600x900_2x.jpg") },
  { id: "p4", character: "Sung Jinwoo", sourceSlug: "solo-leveling", type: "scenepack", quality: "4K", sizeGb: 2.9, downloads: 10100, ago: "12h ago", thumb: tmdb("geCRueV3ElhRTr0xtJuEWJt6dJ1.jpg", "w780"), image: anilistCharacter("b129928-BCEjVaP0AQSw.png") },
  { id: "p5", character: "Bruce Wayne", sourceSlug: "the-batman", type: "scenepack", quality: "REMUX", sizeGb: 7.2, downloads: 7800, ago: "1d ago", thumb: tmdb("rvtdN5XkWAfGX6xDuPL6yYS2seK.jpg", "w780"), image: tmdb("3qZ09UE7lN6AtorfXFRYpEtSY93.jpg") },
  { id: "p6", character: "Homelander", sourceSlug: "the-boys", type: "clippack", quality: "1080p", sizeGb: 1.6, clips: 74, downloads: 5400, ago: "1d ago", thumb: tmdb("bq28ajZaoMyzEIm6REelqyqtEDZ.jpg", "w780"), image: tmdb("xx3As5SWcE8vYOKZgtjDjqmT3jc.jpg") },
  { id: "p7", character: "Tanjiro Kamado", sourceSlug: "demon-slayer", type: "scenepack", quality: "4K", sizeGb: 3.3, downloads: 9300, ago: "2d ago", thumb: tmdb("xUfRZu2mi8jH6SzQEJGP6tjBuYj.jpg", "w780"), image: anilistCharacter("b126071-BTNEc1nRIv68.png") },
  { id: "p8", character: "Walter White", sourceSlug: "breaking-bad", type: "scenepack", quality: "1080p", sizeGb: 2.4, downloads: 8100, ago: "2d ago", thumb: tmdb("tsRy63Mu5cu8etL1X7ZLyf7UP1M.jpg", "w780"), image: tmdb("7Jahy5LZX2Fo8fGJltMreAI49hC.jpg") },
  { id: "p9", character: "Paul Atreides", sourceSlug: "dune-part-two", type: "scenepack", quality: "4K", sizeGb: 4.6, downloads: 4700, ago: "3d ago", thumb: tmdb("eZ239CUp1d6OryZEBPnO2n87gMG.jpg", "w780"), image: tmdb("dFxpwRpmzpVfP1zjluH68DeQhyj.jpg") },
  { id: "p10", character: "Jinx", sourceSlug: "arcane", type: "clippack", quality: "4K", sizeGb: 2.2, clips: 96, downloads: 6900, ago: "3d ago", thumb: tmdb("5cvnxEHT3e39DvT6ARw4GNCFrB0.jpg", "w780"), image: tmdb("2a9yqmNUtdHg3QPUxB6JFO3Z7sz.jpg") },
  { id: "p11", character: "Denji", sourceSlug: "chainsaw-man", type: "clippack", quality: "1080p", sizeGb: 1.3, clips: 81, downloads: 5100, ago: "4d ago", thumb: tmdb("fOUKSCbZzaoQKsO39enivHnWDid.jpg", "w780"), image: anilistCharacter("b130102-FO1VHNnEnLlB.png") },
  { id: "p12", character: "Kratos", sourceSlug: "god-of-war", type: "scenepack", quality: "4K", sizeGb: 3.1, downloads: 3900, ago: "5d ago", thumb: steam(1593500, "library_hero.jpg"), image: steam(1593500, "library_600x900_2x.jpg") },
];

// ---------- Generated packs ----------
// A deterministic spread of packs per title (same output on server and client, every build),
// so source pages have realistic lists until real uploads exist.

function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Small seeded PRNG (mulberry32) */
function seeded(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T,>(r: () => number, list: readonly T[]) => list[Math.floor(r() * list.length)];
// Sirf apna naam: kisi aur site ke uploaders ke naam nahi (4 Dec, editpacks wala issue)
const credits = ["L4 Team"] as const;
const clipMoments = ["best moments", "fight scene", "entrance", "final scene", "calm scenes", "edit-ready shots"] as const;

const pad = (n: number) => String(n).padStart(2, "0");
const formatDuration = (seconds: number) => `${Math.floor(seconds / 60)}:${pad(seconds % 60)}`;
const formatAgo = (days: number) => (days === 0 ? "today" : days === 1 ? "1d ago" : days < 7 ? `${days}d ago` : `${Math.floor(days / 7)}w ago`);

function seasonLabel(r: () => number, source: Source, type: PackType) {
  switch (source.category) {
    case "anime":
    case "series":
      return type === "scenepack" && r() < 0.55
        ? `S${1 + Math.floor(r() * 3)} EP${1 + Math.floor(r() * 12)}`
        : `S${1 + Math.floor(r() * 3)}`;
    case "game":
      return `Chapter ${1 + Math.floor(r() * 6)}`;
    default:
      return undefined;
  }
}

/** `clipCount`: curated clip pack ka apna clip count (description mein wahi number aaye) */
function detailsFor(base: Pick<Pack, "id" | "character" | "sourceSlug" | "type">, source: Source, clipCount?: number) {
  const r = seeded(hash(`details:${base.id}`));
  const season = seasonLabel(r, source, base.type);
  const seconds = base.type === "scenepack" ? 90 + Math.floor(r() * 960) : 12 + Math.floor(r() * 150);
  const moment = pick(r, clipMoments);
  const audio: AudioTrack | undefined = source.category === "anime" ? (r() < 0.55 ? "sub" : "dub") : undefined;
  const duration = formatDuration(seconds);
  const credit = pick(r, credits);
  const host = (r() < 0.12 ? "mega" : r() < 0.1 ? "drive" : "r2") as PackHost;
  // fps aur naye spec fields sabse aakhir mein: baaki random values (season, credit…) pehle jaisi hi rehti hain
  const fps = source.category === "game" ? 60 : pick(r, [24, 24, 24, 30, 60]);
  const common = { season, audio, duration, credit, host };

  if (base.type === "scenepack") {
    const roll = r();
    const scenepackType: ScenepackType = roll < 0.6 ? "normal" : roll < 0.85 ? "parallel" : "custom";
    const customType = scenepackType === "custom" ? pick(r, customScenepackTypes) : undefined;
    return {
      ...common,
      fps,
      scenepackType,
      customType,
      description:
        scenepackType === "parallel"
          ? `${base.character}'s scenes${season ? ` from ${season}` : ""} as parallel cuts, raw and clean with no subtitles.`
          : customType
            ? `${customType}: ${base.character}${season ? ` in ${season}` : ""}, raw footage with no subtitles.`
            : `Every ${base.character} scene${season ? ` from ${season}` : ""}, raw and clean with no subtitles.`,
    } satisfies Partial<Pack>;
  }

  const processing = pick(r, ["raw", "raw", "upscaled", "interpolated", "upscaled-interpolated"] as const);
  // Alag-alag clips sirf hamare R2 pe ho sakte hain (Mega / Drive link = ek hi download)
  const format: ClipFormat = host === "r2" && r() < 0.6 ? "separate" : "combined";
  const rolled = 12 + Math.floor(r() * 48);
  const clips = clipCount ?? rolled;
  return {
    ...common,
    // Interpolated clips 60 fps pe hote hain
    fps: processing.includes("interpolated") ? 60 : fps,
    processing,
    format,
    clips,
    description:
      format === "separate"
        ? `${clips} ${base.character} clips (${moment}), each one its own file. Pick only the ones you need.`
        : `${clips} ${base.character} clips (${moment}), joined into one video.`,
  } satisfies Partial<Pack>;
}

/** "custom" scenepacks pe uploader ke likhe type (mock) */
const customScenepackTypes = ["Fight scenes", "Action", "Sad scenes", "Aura moments", "Villain arc", "Training"];

function withDetails(p: CuratedPack): Pack {
  // `sources.find`, not getSource(): the slug map further down isn't initialised yet at this point
  // Curated clip packs ka apna clip count hai, woh rehta hai
  return { ...p, ...detailsFor(p, sources.find((s) => s.slug === p.sourceSlug)!, p.clips) };
}

/** Portraits we have for specific characters; everything else falls back to the title's poster. */
const portraits = new Map(curatedPacks.map((p) => [`${p.sourceSlug}:${p.character}`, p.image]));

function generatePacks(source: Source): Pack[] {
  const r = seeded(hash(`packs:${source.slug}`));
  return source.characters.slice(0, 6).flatMap((character, ci) => {
    const count = ci === 0 ? 4 : 1 + Math.floor(r() * 3);
    return Array.from({ length: count }, (_, i) => {
      const type: PackType = i === 0 || r() < 0.55 ? "scenepack" : "clippack";
      const quality: Quality =
        source.category === "movie" && r() < 0.25 ? "REMUX" : (pick(r, ["4K", "4K", "1080p", "1080p", "2K"]) as Quality);
      // Scenepack ke size ka andaza. r() ki ginti pehle jaisi, taaki baaki values (downloads, ago…) na badlein
      const sceneUnits = 20 + Math.floor(r() * 90);
      const perClipGb = { REMUX: 0.18, "4K": 0.09, "2K": 0.05, "1080p": 0.03 }[quality];
      const days = Math.floor(r() * 60);
      const base = {
        id: `${source.slug}-${ci + 1}${String.fromCharCode(97 + i)}`,
        character,
        sourceSlug: source.slug,
        type,
      };
      const details = detailsFor(base, source);
      const units = "clips" in details ? details.clips : sceneUnits;
      return {
        ...base,
        ...details,
        quality,
        sizeGb: Math.max(0.1, Math.round(units * perClipGb * (0.6 + r()) * 10) / 10),
        downloads: 80 + Math.floor(r() * (ci === 0 ? 14000 : 6000)),
        ago: formatAgo(days),
        thumb: source.backdrop,
        image: portraits.get(`${source.slug}:${character}`) ?? source.poster,
      } satisfies Pack;
    });
  });
}

/** Curated packs first (homepage row), then the generated ones for every title. */
export const packs: Pack[] = [...curatedPacks.map(withDetails), ...sources.flatMap(generatePacks)];

export type RequestStatus = "open" | "in-progress" | "done";

export type PackRequest = {
  id: string;
  title: string;
  source: string;
  category: CategoryId;
  votes: number;
  status: RequestStatus;
  ago: string;
};

export const requests: PackRequest[] = [
  { id: "r1", title: "Toji Fushiguro — Hidden Inventory arc", source: "Jujutsu Kaisen", category: "anime", votes: 214, status: "in-progress", ago: "2d ago" },
  { id: "r2", title: "Patrick Bateman", source: "American Psycho", category: "movie", votes: 167, status: "open", ago: "3d ago" },
  { id: "r3", title: "Ryomen Sukuna — Shinjuku showdown", source: "Jujutsu Kaisen", category: "anime", votes: 152, status: "done", ago: "1w ago" },
  { id: "r4", title: "Tommy Shelby — Season 6", source: "Peaky Blinders", category: "series", votes: 131, status: "open", ago: "4d ago" },
  { id: "r5", title: "Leon S. Kennedy — RE4 Remake", source: "Resident Evil 4", category: "game", votes: 98, status: "in-progress", ago: "5d ago" },
  { id: "r6", title: "Ken Kaneki — kagune scenes", source: "Tokyo Ghoul", category: "anime", votes: 87, status: "open", ago: "1d ago" },
  { id: "r7", title: "Joel Miller — Season 2", source: "The Last of Us", category: "series", votes: 76, status: "done", ago: "2w ago" },
  { id: "r8", title: "Anton Chigurh", source: "No Country for Old Men", category: "movie", votes: 64, status: "open", ago: "6d ago" },
  { id: "r9", title: "Malenia — boss fight", source: "Elden Ring", category: "game", votes: 51, status: "open", ago: "3d ago" },
  { id: "r10", title: "Levi Ackerman — final season", source: "Attack on Titan", category: "anime", votes: 49, status: "done", ago: "3w ago" },
];

export const trendingSearches = ["Gojo", "Thomas Shelby", "Arthur Morgan", "Jinx", "Sung Jinwoo", "Homelander", "Itachi", "Bruce Wayne"];

export const siteStats = { titles: 1342, packs: 8277, downloads: "1.9M" };

// ---------- Selectors ----------
const bySlug = new Map(sources.map((s) => [s.slug, s]));

export function getSource(slug: string): Source {
  const source = bySlug.get(slug);
  if (!source) throw new Error(`Unknown source: ${slug}`);
  return source;
}

export const trending = trendingOrder.map(getSource);
export const newThisWeek = newThisWeekOrder.map(getSource);
export const sourcesByCategory = (id: CategoryId) => sources.filter((s) => s.category === id);
export const getCategory = (id: CategoryId) => categories.find((c) => c.id === id)!;
export const findCategoryBySlug = (slug: string) => categories.find((c) => c.slug === slug);
export const findSource = (slug: string) => bySlug.get(slug);

/** Homepage packs row: the curated ones with real portraits. */
export const latestPacks = packs.slice(0, curatedPacks.length);
export const packsForSource = (slug: string) => packs.filter((p) => p.sourceSlug === slug);
const packById = new Map(packs.map((p) => [p.id, p]));
export const findPack = (id: string) => packById.get(id);

/** "2h ago" / "3d ago" / "2w ago" → rough hours, for "newest first" sorting of mock data */
export function agoToHours(ago: string) {
  const n = parseInt(ago, 10) || 0;
  if (ago.includes("h")) return n;
  if (ago.includes("d")) return n * 24;
  if (ago.includes("w")) return n * 24 * 7;
  return 0;
}

/** Other titles in the same category, most downloaded first. */
export const relatedSources = (source: Source, limit = 12) =>
  sourcesByCategory(source.category)
    .filter((s) => s.slug !== source.slug)
    .sort((a, b) => b.downloads - a.downloads)
    .slice(0, limit);

/** Fallback copy for titles without a written description yet. */
export const describeSource = (s: Source) =>
  `${s.packs} packs of ${s.characters.slice(0, 3).join(", ")} and more — cut clean and ready to edit.`;

export const characterSlug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

export type FeaturedSlide = { source: Source; tagline: string; backdrop: string };

/** Hero slides: the hand-picked homepage set, or a category's five most downloaded titles. */
export function featuredSlides(category?: CategoryId): FeaturedSlide[] {
  if (!category) {
    return heroSlides.map((h) => ({ source: getSource(h.sourceSlug), tagline: h.tagline, backdrop: h.backdrop }));
  }
  return sourcesByCategory(category)
    .sort((a, b) => b.downloads - a.downloads)
    .slice(0, 5)
    .map((source) => {
      const curated = heroSlides.find((h) => h.sourceSlug === source.slug);
      return {
        source,
        tagline: curated?.tagline ?? describeSource(source),
        // full-size TMDB backdrop for the full-width hero
        backdrop: curated?.backdrop ?? source.backdrop.replace("/w1280/", "/original/"),
      };
    });
}
