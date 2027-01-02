/**
 * Gaane ka sahi naam, artist aur cover (client, 2 Jan). WAV files ke andar kuch likha nahi hota, aur file ke naam se pata nahi chalta
 * ki kaun sa hissa artist hai. MusicBrainz (khula data) dono taraf se poochhta hai, cover uske Cover Art Archive se. Sab browser se:
 * 1 request / second ki had har insaan ki apni hoti hai. Apple / Spotify / Deezer nahi: unke cover sirf unke apne store ke liye hain.
 */
export type Song = { title: string; artist: string; cover: Blob | null; /** File ke naam mein artist pehle tha? Jo gaane na milein unke kaam aata hai */ order: "title-first" | "artist-first" | null };
/** File ke naam ke hisse: ["TV Girl", "It Almost Worked", "niot"] + "(Slowed)" */
export type TrackName = { parts: string[]; version: string };

const JUNK = /\s*[([](?:official\s*)?(?:audio|music video|video|lyrics?(?: video)?|visuali[sz]er|hq|hd|4k|free(?: download| dl)?)[)\]]/gi;
const VERSION = /^[([]?\s*((?:(?:mega|super|ultra|slightly|extra|perfectly)\s+)?(?:slowed|sped up|speed up|nightcore|instrumental|a\s?cappella|acapella)(?:\s*(?:\+|&|and|x)\s*reverb(?:ed)?)?)\s*[)\]]?$/i;
const SPLIT = /\s+[-–—]\s+/;

export function readTrackName(name: string): TrackName {
  const parts: string[] = [];
  let version = "";
  for (const raw of name.replace(JUNK, "").split(SPLIT)) {
    const part = raw.trim();
    const v = part.match(VERSION);
    // "Song - Slowed": version hai, artist ya gaana nahi
    if (v && parts.length) version ||= `(${v[1]})`;
    else if (part) parts.push(part);
  }
  return { parts: parts.length ? parts : [name.trim()], version };
}

/** Kai files ke ant mein wahi naam ("… - niot.wav") = file baantne wala, artist nahi */
export function sharedEnding(names: readonly TrackName[]): string | null {
  const count = new Map<string, number>();
  for (const { parts } of names) if (parts.length > 2) count.set(parts.at(-1)!.toLowerCase(), (count.get(parts.at(-1)!.toLowerCase()) ?? 0) + 1);
  const [top] = [...count].sort((a, b) => b[1] - a[1]);
  return top && top[1] > 2 ? top[0] : null;
}
export const dropEnding = (t: TrackName, ending: string | null): TrackName =>
  ending && t.parts.length > 2 && t.parts.at(-1)!.toLowerCase() === ending ? { ...t, parts: t.parts.slice(0, -1) } : t;

const withVersion = (title: string, version: string) => (version && !title.toLowerCase().includes(version.slice(1, -1).toLowerCase()) ? `${title} ${version}` : title);

/** Online na mile toh: file ka naam + order */
export function nameToSong({ parts, version }: TrackName, order: "title-first" | "artist-first") {
  if (parts.length < 2) return { title: withVersion(parts[0], version).slice(0, 120), artist: "" };
  const rest = [...parts];
  const artist = (order === "title-first" ? rest.pop() : rest.shift())!;
  return { title: withVersion(rest.join(" - "), version).slice(0, 120), artist: artist.slice(0, 80) };
}

/* ---------------- Milaan ---------------- */

type Recording = {
  score: number;
  title: string;
  "artist-credit"?: { name: string; joinphrase?: string }[];
  releases?: { "release-group"?: { id: string; "primary-type"?: string; "secondary-types"?: string[] } }[];
};

const plain = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
const noBrackets = (s: string) => s.replace(/\s*[([][^)\]]*[)\]]/g, "").trim() || s;
const sameSong = (a: string, b: string) => plain(a) === plain(b) || plain(noBrackets(a)) === plain(noBrackets(b));
const credit = (r: Recording) => (r["artist-credit"] ?? []).map((a) => a.name + (a.joinphrase ?? "")).join("").trim();
const sameArtist = (r: Recording, name: string) => plain(credit(r)) === plain(name) || (r["artist-credit"] ?? []).some((a) => plain(a.name) === plain(name));

/** Har do hisson ka jod, dono order mein. Teen se zyada hisse: naam ajeeb hai, pehle teen kaafi */
function pairs(parts: string[]) {
  const p = parts.slice(0, 3);
  return p.flatMap((a, i) => p.slice(i + 1).map((b) => [a, b] as const));
}

export function pickSong(t: TrackName, list: readonly Recording[]): (Omit<Song, "cover"> & { groups: string[] }) | null {
  for (const [first, second] of pairs(t.parts))
    for (const [artist, title, order] of [[first, second, "artist-first"], [second, first, "title-first"]] as const) {
      const all = list.filter((r) => r.score >= 80 && plain(title) && plain(artist) && sameSong(r.title, title) && sameArtist(r, artist));
      if (!all.length) continue;
      // Poora wahi naam pehle, "(live)" / "(remix)" wale baad mein
      const best = [...all].sort((a, b) => Number(plain(b.title) === plain(title)) - Number(plain(a.title) === plain(title)) || a.title.length - b.title.length)[0];
      const groups = [best, ...all.filter((r) => r !== best)].flatMap((r) => (r.releases ?? []).flatMap((x) => x["release-group"] ?? []));
      // Gaane ka apna single / album, mix-tape (Compilation) nahi
      const ids = [...groups.filter((g) => !g["secondary-types"]?.length), ...groups.filter((g) => g["secondary-types"]?.length)].map((g) => g.id);
      // File ke bracket ("(Instrumental)") jo asli naam mein nahi, woh bachao
      const extra = (title.match(/[([][^)\]]*[)\]]/g) ?? []).filter((b) => !plain(best.title).includes(plain(b))).join(" ");
      return { title: withVersion([noBracketsIf(best.title, title), extra].filter(Boolean).join(" "), t.version).slice(0, 120), artist: credit(best).slice(0, 80), order, groups: [...new Set(ids)].slice(0, 3) };
    }
  return null;
}
/** Milan bracket hata ke hua ho ("Jenny (live)"): file mein woh bracket nahi tha toh naam mein bhi nahi */
const noBracketsIf = (found: string, asked: string) => (plain(found) === plain(asked) ? found : noBrackets(found));

/* ---------------- Network ---------------- */

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const GAP = 1100;
/** MusicBrainz bheed mein aadhi requests turant 503 karta hai ("retry-after: 1"), dobara poochhne pe de deta hai */
const TRIES = 7;
let line: Promise<unknown> = Promise.resolve();
let nextAt = 0;
/** Lagataar itni files pe jawab nahi: band hai, baaki ke liye rukna bekaar */
let misses = 0;
const MAX_MISSES = 2;

async function search(t: TrackName): Promise<Recording[] | null> {
  const q = (s: string) => `"${s.replace(/["\\]/g, " ").trim()}"`;
  const query = pairs(t.parts.map(noBrackets)).map(([a, b]) => `(artist:${q(a)} AND recording:${q(b)}) OR (artist:${q(b)} AND recording:${q(a)})`).join(" OR ");
  for (let i = 0; i < TRIES; i++) {
    await wait(Math.max(0, nextAt - Date.now()));
    nextAt = Date.now() + GAP;
    const res = await fetch(`https://musicbrainz.org/ws/2/recording?fmt=json&limit=25&query=${encodeURIComponent(query)}`, { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(10_000) }).catch(() => null);
    if (res?.ok) return ((await res.json().catch(() => null)) as { recordings?: Recording[] } | null)?.recordings ?? [];
  }
  return null;
}

async function frontCover(groups: string[]): Promise<Blob | null> {
  for (const id of groups) {
    const res = await fetch(`https://coverartarchive.org/release-group/${id}/front-500`, { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(15_000) }).catch(() => null);
    const blob = res?.ok ? await res.blob().catch(() => null) : null;
    if (blob && /^image\/(jpeg|png|webp)/.test(blob.type)) return blob;
  }
  return null;
}

const known = new Map<string, Promise<Song | null>>();
/** null = nahi mila. Ek ke baad ek chalta hai, aur wahi naam dobara nahi poochhta */
export function findSong(t: TrackName): Promise<Song | null> {
  if (t.parts.length < 2) return Promise.resolve(null);
  const key = JSON.stringify(t);
  const old = known.get(key);
  if (old) return old;
  const job = line.then(async () => {
    if (misses >= MAX_MISSES) return null;
    const list = await search(t);
    misses = list ? 0 : misses + 1;
    if (!list) known.delete(key); // agli baar phir koshish
    const hit = list && pickSong(t, list);
    return hit ? { title: hit.title, artist: hit.artist, order: hit.order, cover: await frontCover(hit.groups) } : null;
  });
  line = job.catch(() => null);
  known.set(key, job);
  return job;
}
/** Naya batch ya "Find song details" dabaya: band maan liya tha toh phir se koshish */
export const retrySongs = () => {
  misses = 0;
};
