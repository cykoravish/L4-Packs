/**
 * Mock data for the homepage preview.
 * Shapes follow the draft data model in CLAUDE.md so they can be swapped for DB queries later.
 * Images: TMDB (movies/series), AniList (anime), Steam (games). TMDB must be credited in the footer.
 */

export type CategoryId = "anime" | "movie" | "series" | "game";
export type SourceStatus = "new" | "working" | "remaking";
export type PackType = "scenepack" | "clippack";

export type Category = {
  id: CategoryId;
  label: string;
  plural: string;
  href: string;
  titles: number;
  packs: number;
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
  quality: "4K" | "1080p" | "REMUX";
  sizeGb: number;
  clips: number;
  downloads: number;
  ago: string;
  /** 16:9 preview frame (for the pack page / player later) */
  thumb: string;
  /** 2:3 portrait of the character, used by the vertical pack card */
  image: string;
};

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

export const categories: Category[] = [
  { id: "anime", label: "Anime", plural: "Anime", href: "/anime", titles: 312, packs: 2140 },
  { id: "movie", label: "Movie", plural: "Movies", href: "/movies", titles: 228, packs: 1385 },
  { id: "series", label: "Series", plural: "TV Series", href: "/series", titles: 174, packs: 1162 },
  { id: "game", label: "Game", plural: "Games", href: "/games", titles: 96, packs: 548 },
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
  "naruto-shippuden",
  "peaky-blinders",
  "solo-leveling",
  "red-dead-redemption-2",
  "attack-on-titan",
  "breaking-bad",
  "the-boys",
  "demon-slayer",
];

const newThisWeekOrder = [
  "dandadan",
  "dune-part-two",
  "the-boys",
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

export const packs: Pack[] = [
  { id: "p1", character: "Satoru Gojo", sourceSlug: "jujutsu-kaisen", type: "scenepack", quality: "4K", sizeGb: 3.8, clips: 64, downloads: 12400, ago: "2h ago", thumb: tmdb("fHpKWq9ayzSk8nSwqRuaAUemRKh.jpg", "w780"), image: tmdb("3yFHMtdhriig4sm1w8oMQfA2gFN.jpg") },
  { id: "p2", character: "Thomas Shelby", sourceSlug: "peaky-blinders", type: "scenepack", quality: "1080p", sizeGb: 2.1, clips: 48, downloads: 8900, ago: "5h ago", thumb: tmdb("dzq83RHwQcnP6WGJ6YkenIqeaa5.jpg", "w780"), image: tmdb("2lKs67r7FI4bPu0AXxMUJZxmUXn.jpg") },
  { id: "p3", character: "Arthur Morgan", sourceSlug: "red-dead-redemption-2", type: "clippack", quality: "4K", sizeGb: 5.4, clips: 112, downloads: 6200, ago: "8h ago", thumb: steam(1174180, "library_hero.jpg"), image: steam(1174180, "library_600x900_2x.jpg") },
  { id: "p4", character: "Sung Jinwoo", sourceSlug: "solo-leveling", type: "scenepack", quality: "4K", sizeGb: 2.9, clips: 52, downloads: 10100, ago: "12h ago", thumb: tmdb("geCRueV3ElhRTr0xtJuEWJt6dJ1.jpg", "w780"), image: anilistCharacter("b129928-BCEjVaP0AQSw.png") },
  { id: "p5", character: "Bruce Wayne", sourceSlug: "the-batman", type: "scenepack", quality: "REMUX", sizeGb: 7.2, clips: 39, downloads: 7800, ago: "1d ago", thumb: tmdb("rvtdN5XkWAfGX6xDuPL6yYS2seK.jpg", "w780"), image: tmdb("3qZ09UE7lN6AtorfXFRYpEtSY93.jpg") },
  { id: "p6", character: "Homelander", sourceSlug: "the-boys", type: "clippack", quality: "1080p", sizeGb: 1.6, clips: 74, downloads: 5400, ago: "1d ago", thumb: tmdb("bq28ajZaoMyzEIm6REelqyqtEDZ.jpg", "w780"), image: tmdb("xx3As5SWcE8vYOKZgtjDjqmT3jc.jpg") },
  { id: "p7", character: "Tanjiro Kamado", sourceSlug: "demon-slayer", type: "scenepack", quality: "4K", sizeGb: 3.3, clips: 58, downloads: 9300, ago: "2d ago", thumb: tmdb("xUfRZu2mi8jH6SzQEJGP6tjBuYj.jpg", "w780"), image: anilistCharacter("b126071-BTNEc1nRIv68.png") },
  { id: "p8", character: "Walter White", sourceSlug: "breaking-bad", type: "scenepack", quality: "1080p", sizeGb: 2.4, clips: 45, downloads: 8100, ago: "2d ago", thumb: tmdb("tsRy63Mu5cu8etL1X7ZLyf7UP1M.jpg", "w780"), image: tmdb("7Jahy5LZX2Fo8fGJltMreAI49hC.jpg") },
  { id: "p9", character: "Paul Atreides", sourceSlug: "dune-part-two", type: "scenepack", quality: "4K", sizeGb: 4.6, clips: 41, downloads: 4700, ago: "3d ago", thumb: tmdb("eZ239CUp1d6OryZEBPnO2n87gMG.jpg", "w780"), image: tmdb("dFxpwRpmzpVfP1zjluH68DeQhyj.jpg") },
  { id: "p10", character: "Jinx", sourceSlug: "arcane", type: "clippack", quality: "4K", sizeGb: 2.2, clips: 96, downloads: 6900, ago: "3d ago", thumb: tmdb("5cvnxEHT3e39DvT6ARw4GNCFrB0.jpg", "w780"), image: tmdb("2a9yqmNUtdHg3QPUxB6JFO3Z7sz.jpg") },
  { id: "p11", character: "Denji", sourceSlug: "chainsaw-man", type: "clippack", quality: "1080p", sizeGb: 1.3, clips: 81, downloads: 5100, ago: "4d ago", thumb: tmdb("fOUKSCbZzaoQKsO39enivHnWDid.jpg", "w780"), image: anilistCharacter("b130102-FO1VHNnEnLlB.png") },
  { id: "p12", character: "Kratos", sourceSlug: "god-of-war", type: "scenepack", quality: "4K", sizeGb: 3.1, clips: 36, downloads: 3900, ago: "5d ago", thumb: steam(1593500, "library_hero.jpg"), image: steam(1593500, "library_600x900_2x.jpg") },
];

export const requests = [
  { title: "Toji Fushiguro — Hidden Inventory arc", source: "Jujutsu Kaisen", votes: 214, status: "in-progress" as const },
  { title: "Patrick Bateman", source: "American Psycho", votes: 167, status: "open" as const },
  { title: "Ryomen Sukuna — Shinjuku showdown", source: "Jujutsu Kaisen", votes: 152, status: "done" as const },
  { title: "Leon S. Kennedy — RE4 Remake", source: "Resident Evil 4", votes: 98, status: "in-progress" as const },
];

export const tools = [
  { name: "AI Upscaler", desc: "Push 1080p clips to crisp 4K." },
  { name: "Background Remover", desc: "Cut characters out in one click." },
  { name: "Auto Captions", desc: "Timed captions from any clip." },
  { name: "Scene Detector", desc: "Split long videos into clean scenes." },
  { name: "Vocal Remover", desc: "Isolate dialogue or music." },
  { name: "Frame Interpolation", desc: "Buttery 60fps slow-mo." },
];

export const trendingSearches = ["Gojo", "Thomas Shelby", "Arthur Morgan", "Jinx", "Sung Jinwoo", "Homelander", "Itachi", "Bruce Wayne"];

export const siteStats = { titles: 810, packs: 5235, downloads: "1.4M" };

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
