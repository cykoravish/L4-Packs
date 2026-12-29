import type { CategoryId } from "./catalog";
import type { KitKind } from "./kit-rules";

/**
 * Creator kit ke 6 public pages (nav, homepage, /resources). Naam + text yahin, ginti D1 se
 * (db/queries/site.ts `getCatalog().kitCounts`). URL id ("voice-lines") aur DB kind ("voice-line") alag hain.
 */
export type ResourceId = "voice-lines" | "music" | "sfx" | "pictures" | "overlays" | "tutorials";

export type Resource = {
  id: ResourceId;
  kind: KitKind;
  label: string;
  href: string;
  description: string;
  count: number;
};

export const kitPages: Omit<Resource, "count">[] = [
  {
    id: "voice-lines",
    kind: "voice-line",
    label: "Voice lines",
    href: "/voice-lines",
    description: "Iconic lines from anime, movies, series and games, clipped clean with no music under them.",
  },
  { id: "music", kind: "music", label: "Music", href: "/music", description: "Phonk, funk, slowed and film scores: the audio edits are built on." },
  { id: "sfx", kind: "sfx", label: "SFX", href: "/sfx", description: "Whooshes, impacts, risers and transitions, sorted into folders." },
  { id: "pictures", kind: "picture", label: "Pictures", href: "/pictures", description: "Stills, wallpapers, renders and textures for your edits." },
  { id: "overlays", kind: "overlay", label: "Overlays", href: "/overlays", description: "Light leaks, grain, particles and frames to lay over your edits." },
  { id: "tutorials", kind: "tutorial", label: "Tutorials", href: "/tutorials", description: "Hand-picked video tutorials to level up your edits." },
];

export const withCounts = (counts: Partial<Record<KitKind, number>>): Resource[] => kitPages.map((k) => ({ ...k, count: counts[k.kind] ?? 0 }));

/* ---------------- Public pages ka data (db/queries/site.ts getKit) ---------------- */

/** Music genre, SFX folder, tutorial app (admin ke kit_groups) */
export type KitGroup = { id: string; label: string };

/** Music / SFX / voice lines ki ek row */
export type KitAudio = {
  id: string;
  title: string;
  /** Music mein artist, SFX mein folder, voice lines mein character */
  subtitle: string;
  /** Title ke neeche chhote tags, jaise "PHONK" */
  tags: string[];
  seconds: number;
  /** "4.2 MB" */
  size: string;
  credit: string;
  ago: string;
  /** Publish ka waqt (ms), "Newest" sort ke liye */
  published: number;
  downloads: number;
  /** Voice lines: character ki photo (na ho toh title ka poster). Music: cover */
  image?: string;
  /** Asli waveform (0-100), upload pe bani; purani files pe nahi */
  peaks: number[] | null;
  /** Player ka audio; Mega / Drive wali files ka nahi (sirf download) */
  src: string | null;
  /** Music: genre id, SFX: folder id */
  group: string | null;
  /** Voice lines: kis title + character ki */
  source?: { slug: string; title: string; poster: string; category: CategoryId; listed: boolean };
  character?: string;
};

export type KitPicture = {
  id: string;
  title: string;
  /** Category (kit_groups): Stills, Wallpapers, PNG renders… (client, 18 Dec: koi bhi picture) */
  group: string;
  groupLabel: string;
  /** Title optional: render / texture ka koi title nahi hota */
  source: { slug: string; title: string; category: CategoryId; listed: boolean } | null;
  people: boolean;
  /** width / height: gallery tile isi shape ki (bahut lambi / chaudi ho toh had mein) */
  ratio: number;
  image: string;
  /** GIF: chalti asli file (image sirf pehla frame hai). Baaki pictures: null */
  animated: string | null;
  /** Overlay jo video hai: popup mein chalta hai (tap ke baad hi load) */
  video: string | null;
  duration: string;
  /** "PNG", "MP4" */
  format: string;
  transparent: boolean;
  /** "3840 × 2160" */
  resolution: string;
  size: string;
  ago: string;
  downloads: number;
};

export type TutorialLevel = "Beginner" | "Intermediate" | "Advanced";

export type KitTutorial = {
  id: string;
  title: string;
  /** App ka naam ("After Effects") */
  app: string;
  /** Topic (kit_groups "topic"), purane tutorials pe khaali ho sakta hai */
  topic: { id: string; label: string } | null;
  level: TutorialLevel;
  /** "12:40", "" agar pata nahi */
  duration: string;
  channel: string;
  image: string;
  /** YouTube video id (popup player) */
  videoId: string;
  ago: string;
};

export type KitData = {
  music: KitAudio[];
  sfx: KitAudio[];
  voice: KitAudio[];
  pictures: KitPicture[];
  overlays: KitPicture[];
  tutorials: KitTutorial[];
  groups: { music: KitGroup[]; sfx: KitGroup[]; picture: KitGroup[]; overlay: KitGroup[]; tutorial: KitGroup[]; topic: KitGroup[] };
};
