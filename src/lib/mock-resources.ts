/**
 * Creator kit ka mock data: Music, SFX, Voice lines, Pictures aur Tutorials.
 * (Pictures 5 Dec ko hata ke client ke kehne pe wapas aaya; Tutorials naya hai, admin YouTube links daalega.)
 * mock-data.ts ki tarah yeh bhi temporary hai: baad mein yahi shapes Postgres se aayenge.
 */
import { categories, getCategory, getSource, latestPacks, sources, type CategoryId } from "./mock-data";

export type ResourceId = "voice-lines" | "music" | "sfx" | "pictures" | "tutorials";

export type Resource = {
  id: ResourceId;
  label: string;
  href: string;
  description: string;
  count: number;
};

export const resources: Resource[] = [
  {
    id: "voice-lines",
    label: "Voice lines",
    href: "/voice-lines",
    description: "Iconic lines from anime, movies, series and games, clipped clean with no music under them.",
    count: 640,
  },
  {
    id: "music",
    label: "Music",
    href: "/music",
    description: "Phonk, funk, slowed and film scores: the audio edits are built on.",
    count: 450,
  },
  {
    id: "sfx",
    label: "SFX",
    href: "/sfx",
    description: "Whooshes, impacts, risers and transitions, sorted into folders.",
    count: 310,
  },
  {
    id: "pictures",
    label: "Pictures",
    href: "/pictures",
    description: "HD stills and wallpapers for thumbnails, covers and intros.",
    count: 1200,
  },
  {
    id: "tutorials",
    label: "Tutorials",
    href: "/tutorials",
    description: "Hand-picked video tutorials to level up your edits.",
    count: 48,
  },
];

export const getResource = (id: ResourceId) => resources.find((r) => r.id === id)!;

/** Kisi bhi audio list (music, SFX, voice lines) ki ek row */
export type AudioItem = {
  id: string;
  title: string;
  /** Music mein artist, SFX mein folder, voice lines mein character */
  subtitle: string;
  /** Title ke neeche chhote tags, jaise "PHONK" */
  tags: string[];
  seconds: number;
  /** Padhne layak size, jaise "4.2 MB" */
  size: string;
  credit: string;
  ago: string;
  downloads: number;
  /** Optional thumbnail (voice lines mein character ki photo) */
  image?: string;
};

// ---------- Deterministic helpers (server aur client pe same output) ----------
function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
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
const credits = ["L4 Team"] as const;
const ages = ["2h ago", "6h ago", "1d ago", "2d ago", "3d ago", "5d ago", "1w ago", "2w ago", "3w ago"] as const;

function details(id: string, minSec: number, maxSec: number, mbPerMin: number) {
  const r = seeded(hash(id));
  const seconds = Math.round(minSec + r() * (maxSec - minSec));
  const mb = Math.max(0.1, (seconds / 60) * mbPerMin * (0.8 + r() * 0.4));
  return {
    seconds,
    size: mb < 1 ? `${Math.round(mb * 1024)} KB` : `${mb.toFixed(1)} MB`,
    credit: credits[Math.floor(r() * credits.length)],
    ago: ages[Math.floor(r() * ages.length)],
    downloads: 40 + Math.floor(r() * 9000),
  };
}

/** "2:05" */
export const formatSeconds = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Nakli lekin har baar same waveform ki bar heights (0.15–1) */
export function waveform(id: string, bars = 48) {
  const r = seeded(hash(`wave:${id}`));
  return Array.from({ length: bars }, (_, i) => {
    const swell = Math.sin((i / bars) * Math.PI) * 0.45 + 0.35;
    return Math.min(1, Math.max(0.15, swell * (0.55 + r() * 0.9)));
  });
}

// ---------- Music ----------
export const musicKinds = [
  { id: "phonk", label: "Phonk" },
  { id: "funk", label: "Funk" },
  { id: "aesthetic", label: "Aesthetic" },
  { id: "slowed", label: "Slowed" },
  { id: "sped-up", label: "Sped up" },
  { id: "film", label: "Film" },
  { id: "hardstyle", label: "Hardstyle" },
  { id: "edit-audio", label: "Edit audio" },
] as const;
export type MusicKind = (typeof musicKinds)[number]["id"];

const musicList: [string, string, MusicKind][] = [
  ["Murder In My Mind", "Kordhell", "phonk"],
  ["Close Eyes", "DVRST", "phonk"],
  ["Sahara", "Hensonn", "phonk"],
  ["Metamorphosis", "INTERWORLD", "phonk"],
  ["Neon Blade", "MoonDeity", "phonk"],
  ["Aura", "Ogryzek", "phonk"],
  ["Rave", "Dxrk ダーク", "phonk"],
  ["Montagem Xonada", "MXZI", "funk"],
  ["Passo Bem Solto", "ATLXS", "funk"],
  ["Montagem Tomada", "MXZI", "funk"],
  ["After Dark", "Mr.Kitty", "aesthetic"],
  ["The Perfect Girl", "Mareux", "aesthetic"],
  ["Little Dark Age", "MGMT", "aesthetic"],
  ["Space Song", "Beach House", "aesthetic"],
  ["Sweater Weather (Slowed)", "The Neighbourhood", "slowed"],
  ["Another Love (Slowed)", "Tom Odell", "slowed"],
  ["Die For You (Slowed)", "The Weeknd", "slowed"],
  ["Blinding Lights (Sped Up)", "The Weeknd", "sped-up"],
  ["Daylight (Sped Up)", "David Kushner", "sped-up"],
  ["Time", "Hans Zimmer", "film"],
  ["Interstellar Main Theme", "Hans Zimmer", "film"],
  ["Experience", "Ludovico Einaudi", "film"],
  ["Can You Hear the Music", "Ludwig Göransson", "film"],
  ["Seven Nation Army (Hardstyle)", "The White Stripes", "hardstyle"],
  ["Gangsta's Paradise (Hardstyle)", "Coolio", "hardstyle"],
  ["Gojo vs Sukuna", "L4 original", "edit-audio"],
  ["Thomas Shelby walk-in", "L4 original", "edit-audio"],
  ["Patrick Bateman mixtape", "L4 original", "edit-audio"],
  ["Homelander laugh build-up", "L4 original", "edit-audio"],
];

const kindLabel = (kind: MusicKind) => musicKinds.find((k) => k.id === kind)!.label;

export type MusicTrack = AudioItem & { kind: MusicKind };

export const music: MusicTrack[] = musicList.map(([title, artist, kind], i) => {
  const id = `m${i + 1}`;
  return {
    id,
    title,
    subtitle: artist,
    kind,
    tags: [kindLabel(kind)],
    ...details(id, 35, kind === "film" ? 260 : 150, 8),
  };
});

// ---------- SFX ----------
export const sfxFolders = [
  { id: "whooshes", label: "Whooshes" },
  { id: "impacts", label: "Impacts" },
  { id: "risers", label: "Risers" },
  { id: "transitions", label: "Transitions" },
  { id: "anime", label: "Anime SFX" },
  { id: "ambience", label: "Ambience" },
] as const;
export type SfxFolder = (typeof sfxFolders)[number]["id"];

const sfxList: Record<SfxFolder, string[]> = {
  whooshes: ["Soft air whoosh", "Fast swipe", "Deep whoosh", "Reverse whoosh", "Double whoosh", "Cloth swish"],
  impacts: ["Bass impact", "Cinematic boom", "Punch hit", "Sub drop", "Metal hit"],
  risers: ["Tension riser", "Reverse cymbal", "Shepard riser", "White noise rise"],
  transitions: ["Glitch transition", "Tape stop", "Rewind and stop", "Camera shutter", "VHS eject"],
  anime: ["Sword unsheathe", "Energy charge", "Teleport dash", "Eye flash", "Aura burst"],
  ambience: ["Rain on window", "City at night", "Stadium crowd", "Cold wind"],
};

export type SoundEffect = AudioItem & { folder: SfxFolder };

export const sfx: SoundEffect[] = sfxFolders.flatMap((f) =>
  sfxList[f.id].map((title, i) => {
    const id = `s-${f.id}-${i + 1}`;
    const long = f.id === "ambience";
    return {
      id,
      title,
      subtitle: f.label,
      folder: f.id,
      tags: ["SFX", f.label],
      ...details(id, long ? 20 : 1, long ? 90 : 12, 10),
    };
  }),
);

// ---------- Voice lines ----------
const portraits = new Map(latestPacks.map((p) => [`${p.sourceSlug}:${p.character}`, p.image]));

const voiceList: [string, string, string][] = [
  ["jujutsu-kaisen", "Satoru Gojo", "Domain Expansion: Infinite Void"],
  ["jujutsu-kaisen", "Satoru Gojo", "Throughout heaven and earth"],
  ["jujutsu-kaisen", "Sukuna", "Malevolent Shrine"],
  ["jujutsu-kaisen", "Yuji Itadori", "Black Flash"],
  ["naruto-shippuden", "Itachi Uchiha", "Tsukuyomi"],
  ["naruto-shippuden", "Pain", "Shinra Tensei"],
  ["naruto-shippuden", "Madara Uchiha", "Wake up to reality"],
  ["attack-on-titan", "Eren Yeager", "Tatakae"],
  ["attack-on-titan", "Eren Yeager", "The Rumbling speech"],
  ["demon-slayer", "Kyojuro Rengoku", "Set your heart ablaze"],
  ["demon-slayer", "Tanjiro Kamado", "Hinokami Kagura"],
  ["peaky-blinders", "Thomas Shelby", "By order of the Peaky Blinders"],
  ["breaking-bad", "Walter White", "Say my name"],
  ["breaking-bad", "Walter White", "I am the one who knocks"],
  ["the-dark-knight", "The Joker", "Why so serious?"],
  ["the-batman", "Bruce Wayne", "I'm vengeance"],
  ["the-boys", "Homelander", "I can do whatever I want"],
  ["john-wick-4", "John Wick", "Yeah, I'm thinking I'm back"],
  ["red-dead-redemption-2", "Arthur Morgan", "I gave you all I had"],
  ["god-of-war", "Kratos", "Boy."],
];

export type VoiceLine = AudioItem & { sourceSlug: string; character: string; category: CategoryId };

export const voiceLines: VoiceLine[] = voiceList.map(([slug, character, line], i) => {
  const id = `v${i + 1}`;
  const source = getSource(slug);
  return {
    id,
    title: line,
    subtitle: character,
    sourceSlug: slug,
    character,
    category: source.category,
    tags: ["Voice line", getCategory(source.category).label],
    image: portraits.get(`${slug}:${character}`) ?? source.poster,
    ...details(id, 2, 14, 10),
  };
});

/** Voice lines title-wise groups mein, jis order mein pehli baar aaye */
export function voiceLinesBySource(list: VoiceLine[]) {
  const order = [...new Set(list.map((v) => v.sourceSlug))];
  return order.map((slug) => ({ source: getSource(slug), lines: list.filter((v) => v.sourceSlug === slug) }));
}

// ---------- Pictures ----------
export type PictureKind = "still" | "wallpaper";
export type Picture = {
  id: string;
  title: string;
  sourceSlug: string;
  sourceTitle: string;
  category: CategoryId;
  kind: PictureKind;
  image: string;
  /** "3840 × 2160" */
  resolution: string;
  size: string;
  ago: string;
  downloads: number;
};

const byDownloads = [...sources].sort((a, b) => b.downloads - a.downloads);
const wide = (c: CategoryId) => !getCategory(c).ambient;

/** Stills = wide art (16:9), wallpapers = poster / photo (2:3). Har title se ek, mix order mein. */
export const pictures: Picture[] = [
  ...byDownloads.filter((s) => wide(s.category)).slice(0, 18).map((s) => ({ s, kind: "still" as const })),
  ...byDownloads.slice(0, 22).map((s) => ({ s, kind: "wallpaper" as const })),
]
  .map(({ s, kind }) => {
    const id = `pic-${kind}-${s.slug}`;
    const r = seeded(hash(id));
    const d = details(id, 1, 2, 1);
    const mb = kind === "still" ? 2.2 + r() * 3.4 : 1.4 + r() * 2.2;
    return {
      id,
      title: kind === "still" ? `${s.title} key art` : getCategory(s.category).people ? `${s.title} portrait` : `${s.title} wallpaper`,
      sourceSlug: s.slug,
      sourceTitle: s.title,
      category: s.category,
      kind,
      image: kind === "still" ? s.backdrop : s.poster,
      resolution: kind === "still" ? (r() > 0.4 ? "3840 × 2160" : "1920 × 1080") : r() > 0.5 ? "2160 × 3240" : "1440 × 2160",
      size: `${mb.toFixed(1)} MB`,
      ago: d.ago,
      downloads: d.downloads,
      order: r(),
    };
  })
  // Stills aur wallpapers mila ke (masonry mein ek hi shape ki lambi lines na banein)
  .sort((a, b) => a.order - b.order)
  .map((p) => ({ ...p, order: undefined }));

/** Pictures wali categories, gallery ke filter ke liye (sirf jinke pictures hain) */
export const pictureCategories = categories.filter((c) => pictures.some((p) => p.category === c.id));

// ---------- Tutorials ----------
export const tutorialApps = ["After Effects", "CapCut", "Alight Motion", "Premiere Pro", "DaVinci Resolve"] as const;
export type TutorialApp = (typeof tutorialApps)[number];
export type TutorialLevel = "Beginner" | "Intermediate" | "Advanced";
export type Tutorial = {
  id: string;
  title: string;
  app: TutorialApp;
  level: TutorialLevel;
  /** "12:40" */
  duration: string;
  channel: string;
  /** Asli mein YouTube thumbnail (i.ytimg.com); mock mein title ki art */
  image: string;
  ago: string;
  views: number;
};

const tutorialList: [string, TutorialApp, TutorialLevel, string][] = [
  ["Smooth velocity edits from scratch", "After Effects", "Beginner", "jujutsu-kaisen"],
  ["Twixtor slow motion without the warping", "After Effects", "Intermediate", "the-batman"],
  ["Beat sync in 5 minutes with markers", "Premiere Pro", "Beginner", "peaky-blinders"],
  ["Shake and impact presets you can reuse", "After Effects", "Intermediate", "demon-slayer"],
  ["Velocity + flash transitions on your phone", "CapCut", "Beginner", "solo-leveling"],
  ["Color grading anime scenepacks", "DaVinci Resolve", "Intermediate", "attack-on-titan"],
  ["Upscaling clips to 4K the right way", "DaVinci Resolve", "Advanced", "breaking-bad"],
  ["Interpolating to 60 fps without artifacts", "After Effects", "Advanced", "the-boys"],
  ["Alight Motion shake and glow pack", "Alight Motion", "Beginner", "naruto-shippuden"],
  ["Text animations for character edits", "After Effects", "Intermediate", "red-dead-redemption-2"],
  ["Clean cuts: finding the best frames in a scenepack", "Premiere Pro", "Beginner", "john-wick-4"],
  ["Smooth zoom transitions in CapCut", "CapCut", "Intermediate", "god-of-war"],
];

export const tutorials: Tutorial[] = tutorialList.map(([title, app, level, slug], i) => {
  const id = `t${i + 1}`;
  const r = seeded(hash(id));
  return {
    id,
    title,
    app,
    level,
    duration: formatSeconds(240 + Math.round(r() * 900)),
    channel: "L4 Team",
    image: getSource(slug).backdrop,
    ago: ages[Math.floor(r() * ages.length)],
    views: 800 + Math.floor(r() * 90000),
  };
});
