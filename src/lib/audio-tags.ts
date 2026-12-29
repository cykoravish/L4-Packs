/**
 * Music file ke andar likha song, artist aur cover (client §08, §20: "read embedded metadata first"). Sab browser mein, koi
 * bahar ki service nahi. MP3 (ID3v2), M4A, FLAC, OGG / Opus. Jo na mile ya toota ho woh khaali, form file ke naam se bharta hai.
 */
export type AudioTags = { title: string; artist: string; cover: Blob | null };

const none: AudioTags = { title: "", artist: "", cover: null };
/** Isse bada tag nahi padhte (kharab file ka size field kuch bhi ho sakta hai) */
const MAX_TAG = 20 * 1024 * 1024;

const bytes = async (file: Blob, from: number, size: number) => new Uint8Array(await file.slice(from, from + Math.min(size, MAX_TAG)).arrayBuffer());
const ascii = (b: Uint8Array, at: number, n: number) => String.fromCharCode(...b.subarray(at, at + n));
const u32 = (b: Uint8Array, at: number) => ((b[at] << 24) | (b[at + 1] << 16) | (b[at + 2] << 8) | b[at + 3]) >>> 0;
const u32le = (b: Uint8Array, at: number) => ((b[at + 3] << 24) | (b[at + 2] << 16) | (b[at + 1] << 8) | b[at]) >>> 0;
const sync32 = (b: Uint8Array, at: number) => (b[at] << 21) | (b[at + 1] << 14) | (b[at + 2] << 7) | b[at + 3];
const utf8 = (b: Uint8Array) => new TextDecoder().decode(b);
// Control characters aur extra spaces hatao
const clean = (s: string) => s.replace(/[\u0000-\u001f\u007f\ufeff]+/g, " ").replace(/\s+/g, " ").trim();

/** Tag mein likhe type pe bharosa nahi: asli image shuru ke bytes se */
function picture(b: Uint8Array): Blob | null {
  const type =
    b[0] === 0xff && b[1] === 0xd8 ? "image/jpeg"
    : b[0] === 0x89 && ascii(b, 1, 3) === "PNG" ? "image/png"
    : ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WEBP" ? "image/webp"
    : null;
  return type ? new Blob([b.slice()], { type }) : null;
}

/* ---------------- MP3: ID3v2.2, 2.3, 2.4 ---------------- */

/** Unsynchronisation: 0xFF ke baad ka 0x00 hatao */
function resync(b: Uint8Array) {
  const out = new Uint8Array(b.length);
  let n = 0;
  for (let i = 0; i < b.length; i++) {
    out[n++] = b[i];
    if (b[i] === 0xff && b[i + 1] === 0) i++;
  }
  return out.subarray(0, n);
}

const decode = (enc: number, b: Uint8Array) => {
  if (enc === 3) return utf8(b);
  if (enc === 1 || enc === 2) {
    const le = b[0] === 0xff && b[1] === 0xfe;
    const bom = le || (b[0] === 0xfe && b[1] === 0xff);
    return new TextDecoder(le ? "utf-16le" : "utf-16be").decode(bom ? b.subarray(2) : b);
  }
  // "Latin-1" kehne wali purani files mein aksar asal mein UTF-8 hota hai
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(b);
  } catch {
    return new TextDecoder("windows-1252").decode(b);
  }
};
/** Null se khatam hone wale text ke baad ka index (UTF-16 mein do null) */
function afterNull(b: Uint8Array, at: number, wide: boolean) {
  for (let i = at; i < b.length; i += wide ? 2 : 1) if (b[i] === 0 && (!wide || b[i + 1] === 0)) return i + (wide ? 2 : 1);
  return b.length;
}

async function id3(file: Blob, start = 0): Promise<AudioTags | null> {
  const head = await bytes(file, start, 10);
  if (ascii(head, 0, 3) !== "ID3") return null;
  const version = head[3];
  if (version < 2 || version > 4) return none;
  let b = await bytes(file, start + 10, sync32(head, 6));
  const flags = head[5];
  if (flags & 0x80 && version < 4) b = resync(b);
  let at = 0;
  if (flags & 0x40 && version > 2) at = version === 4 ? sync32(b, 0) : u32(b, 0) + 4;

  const out: AudioTags = { ...none };
  let front = false;
  const idLen = version === 2 ? 3 : 4;
  const headLen = version === 2 ? 6 : 10;
  while (at + headLen < b.length && b[at] !== 0) {
    const id = ascii(b, at, idLen);
    const size = version === 2 ? (b[at + 3] << 16) | (b[at + 4] << 8) | b[at + 5] : version === 4 ? sync32(b, at + 4) : u32(b, at + 4);
    if (size <= 0 || at + headLen + size > b.length) break;
    let frame = b.subarray(at + headLen, at + headLen + size);
    if (version === 4) {
      if (b[at + 9] & 0x02) frame = resync(frame);
      if (b[at + 9] & 0x01) frame = frame.subarray(4); // asli size pehle 4 bytes mein
    }
    if (id === "TIT2" || id === "TT2") out.title ||= clean(decode(frame[0], frame.subarray(1)));
    // Kai artists null se alag hote hain
    else if (id === "TPE1" || id === "TP1") out.artist ||= decode(frame[0], frame.subarray(1)).split("\0").map(clean).filter(Boolean).join(", ");
    else if ((id === "APIC" || id === "PIC") && !front) {
      const wide = frame[0] === 1 || frame[0] === 2;
      const kind = id === "PIC" ? 4 : afterNull(frame, 1, false); // [encoding][mime\0][kind][description\0][image]
      const cover = picture(frame.subarray(afterNull(frame, kind + 1, wide)));
      if (cover) {
        out.cover = cover;
        front = frame[kind] === 3; // 3 = front cover: yahi chahiye, milte hi ruk jao
      }
    }
    at += headLen + size;
  }
  return out;
}

/* ---------------- M4A / AAC (MP4 box) ---------------- */

async function mp4(file: Blob): Promise<AudioTags> {
  // moov aksar file ke ant mein hota hai: bas upar wale box ke headers padhte hue wahan tak
  let at = 0;
  let moov: Uint8Array | null = null;
  for (let i = 0; i < 100 && at + 8 <= file.size; i++) {
    const h = await bytes(file, at, 16);
    let size = u32(h, 0);
    if (size === 1) size = u32(h, 8) * 2 ** 32 + u32(h, 12);
    if (size === 0) size = file.size - at;
    if (size < 8) break;
    if (ascii(h, 4, 4) === "moov") {
      moov = await bytes(file, at + 8, size - 8);
      break;
    }
    at += size;
  }
  const box = (b: Uint8Array | null, name: string): Uint8Array | null => {
    for (let p = 0; b && p + 8 <= b.length; ) {
      const size = u32(b, p);
      if (size < 8) return null;
      if (ascii(b, p + 4, 4) === name) return b.subarray(p + 8, p + size);
      p += size;
    }
    return null;
  };
  const meta = box(box(moov, "udta"), "meta");
  const list = box(meta && meta.subarray(4), "ilst"); // meta ke pehle 4 bytes = version
  const data = (name: string) => box(box(list, name), "data")?.subarray(8) ?? null; // type + locale
  const title = data("\u00a9nam");
  const artist = data("\u00a9ART");
  const cover = data("covr");
  return { title: title ? clean(utf8(title)) : "", artist: artist ? clean(utf8(artist)) : "", cover: cover && picture(cover) };
}

/* ---------------- FLAC, OGG, Opus: Vorbis comments ---------------- */

function vorbis(b: Uint8Array, start: number, out: AudioTags) {
  let at = start + 4 + u32le(b, start); // encoder ka naam
  const count = u32le(b, at);
  at += 4;
  const artists: string[] = [];
  for (let i = 0; i < count && at + 4 <= b.length; i++) {
    const size = u32le(b, at);
    const line = b.subarray(at + 4, at + 4 + size);
    at += 4 + size;
    const eq = line.indexOf(61);
    if (eq < 1 || eq > 30) continue;
    const key = ascii(line, 0, eq).toUpperCase();
    if (key === "TITLE") out.title ||= clean(utf8(line.subarray(eq + 1)));
    else if (key === "ARTIST") artists.push(clean(utf8(line.subarray(eq + 1))));
    else if (key === "METADATA_BLOCK_PICTURE" && !out.cover)
      try {
        out.cover = flacPicture(Uint8Array.from(atob(ascii64(line.subarray(eq + 1))), (c) => c.charCodeAt(0)));
      } catch {}
  }
  out.artist = artists.filter(Boolean).join(", ");
}
const ascii64 = (b: Uint8Array) => new TextDecoder("latin1").decode(b).replace(/[^A-Za-z0-9+/=]/g, "");

/** [kind][mime][description][w][h][depth][colours][image] */
function flacPicture(b: Uint8Array) {
  let at = 4;
  at += 4 + u32(b, at);
  at += 4 + u32(b, at);
  at += 16;
  return picture(b.subarray(at + 4, at + 4 + u32(b, at)));
}

async function flac(file: Blob): Promise<AudioTags> {
  const out: AudioTags = { ...none };
  let front = false;
  let at = 4;
  for (let i = 0; i < 64; i++) {
    const h = await bytes(file, at, 4);
    if (h.length < 4) break;
    const size = (h[1] << 16) | (h[2] << 8) | h[3];
    const type = h[0] & 0x7f;
    if (type === 4) vorbis(await bytes(file, at + 4, size), 0, out);
    else if (type === 6 && !front) {
      const b = await bytes(file, at + 4, size);
      front = u32(b, 0) === 3;
      out.cover = flacPicture(b) ?? out.cover;
    }
    if (h[0] & 0x80) break; // aakhri block
    at += 4 + size;
  }
  return out;
}

async function ogg(file: Blob): Promise<AudioTags> {
  const out: AudioTags = { ...none };
  const b = await bytes(file, 0, 4 * 1024 * 1024);
  // Pages jodo: comments (cover ke saath) kai pages mein bante hain
  const parts: Uint8Array[] = [];
  let total = 0;
  for (let at = 0; at + 27 < b.length && ascii(b, at, 4) === "OggS"; ) {
    const segments = b[at + 26];
    let size = 0;
    for (let i = 0; i < segments; i++) size += b[at + 27 + i];
    const from = at + 27 + segments;
    parts.push(b.subarray(from, from + size));
    total += Math.min(size, b.length - from);
    at = from + size;
  }
  const all = new Uint8Array(total);
  let n = 0;
  for (const p of parts) {
    all.set(p, n);
    n += p.length;
  }
  for (let i = 0; i < Math.min(all.length, 200_000); i++) {
    if (all[i] === 3 && ascii(all, i + 1, 6) === "vorbis") return vorbis(all, i + 7, out), out;
    if (all[i] === 79 && ascii(all, i, 8) === "OpusTags") return vorbis(all, i + 8, out), out;
  }
  return out;
}

/* ---------------- WAV: andar rakha ID3, ya LIST INFO ---------------- */

async function wav(file: Blob): Promise<AudioTags> {
  const out: AudioTags = { ...none };
  for (let at = 12, i = 0; i < 100 && at + 8 <= file.size; i++) {
    const h = await bytes(file, at, 8);
    const id = ascii(h, 0, 4);
    const size = u32le(h, 4);
    if (id.toLowerCase() === "id3 ") return (await id3(file, at + 8)) ?? out;
    if (id === "LIST") {
      const b = await bytes(file, at + 8, size);
      for (let p = 4; ascii(b, 0, 4) === "INFO" && p + 8 <= b.length; ) {
        const n = u32le(b, p + 4);
        const text = clean(decode(0, b.subarray(p + 8, p + 8 + n)));
        if (ascii(b, p, 4) === "INAM") out.title = text;
        if (ascii(b, p, 4) === "IART") out.artist = text;
        p += 8 + n + (n % 2);
      }
    }
    at += 8 + size + (size % 2);
  }
  return out;
}

export async function readTags(file: Blob): Promise<AudioTags> {
  try {
    const h = await bytes(file, 0, 12);
    const kind = ascii(h, 0, 4);
    const tags =
      kind.startsWith("ID3") ? await id3(file)
      : kind === "fLaC" ? await flac(file)
      : kind === "OggS" ? await ogg(file)
      : kind === "RIFF" ? await wav(file)
      : ascii(h, 4, 4) === "ftyp" ? await mp4(file)
      : null;
    if (tags) return { title: tags.title.slice(0, 120), artist: tags.artist.slice(0, 80), cover: tags.cover };
  } catch (e) {
    console.warn("[tags]", e);
  }
  return none;
}
