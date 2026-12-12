/**
 * Creators (12 Dec, client point 5). Mock: "L4 Team" asli hai, baaki naam DEMO hain (kisi asli
 * uploader ya doosri site ke naam nahi). Phase C/D: creator = Discord user jise owner ne upload
 * permission di; verified badge owner deta hai.
 * Is file mein koi import nahi: mock-data.ts isse pack ka credit leta hai (circular import se bachne ko).
 */

export type CreatorRole = "official" | "staff" | "creator";

export type Creator = {
  slug: string;
  name: string;
  role: CreatorRole;
  /** Approved creators (owner ka diya badge) */
  verified: boolean;
  /** Avatar ka rang (asli mein Discord avatar aayega) */
  hue: number;
  /** Mock: kitne % packs is creator ke (sab milke 100) */
  share: number;
};

export const creators: Creator[] = [
  { slug: "l4-team", name: "L4 Team", role: "official", verified: true, hue: 75, share: 46 },
  { slug: "ashfall", name: "Ashfall", role: "staff", verified: true, hue: 18, share: 12 },
  { slug: "framewise", name: "framewise", role: "creator", verified: true, hue: 190, share: 11 },
  { slug: "nightreel", name: "Nightreel", role: "creator", verified: true, hue: 265, share: 10 },
  { slug: "kairo-cuts", name: "Kairo Cuts", role: "creator", verified: true, hue: 340, share: 9 },
  { slug: "sakura-clips", name: "sakura.clips", role: "creator", verified: false, hue: 320, share: 7 },
  { slug: "mono-frames", name: "Mono Frames", role: "creator", verified: false, hue: 220, share: 5 },
];

export const roleLabel: Record<CreatorRole, string> = { official: "Official", staff: "Staff", creator: "Creator" };

const bySlug = new Map(creators.map((c) => [c.slug, c]));
const byName = new Map(creators.map((c) => [c.name, c]));
export const findCreator = (slug: string) => bySlug.get(slug);
export const creatorByName = (name: string) => byName.get(name);

/** Pack id se hamesha wahi creator (mock-data ka `credit` yahin se) */
export function creatorForPackId(id: string): Creator {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  let n = (h >>> 0) % 100;
  for (const c of creators) {
    if (n < c.share) return c;
    n -= c.share;
  }
  return creators[0];
}
