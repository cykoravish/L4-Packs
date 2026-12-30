/**
 * MP4 / MOV ko browser mein kaatna, bina re-encode (client, 29 Dec: "keep the original quality"). Koi package nahi.
 *
 * MP4 mein video ke frames `mdat` mein pade hote hain aur `moov` unki list hai (kaunsa frame kahan, kab). Kaatna = nayi list likhna +
 * file ke wahi tukde jodna. `file.slice()` sirf pata rakhta hai, copy nahi karta: 5 GB ki file bhi turant kat-ti hai aur memory nahi bharti.
 *
 * Frame sirf keyframe se khulta hai, isliye har hissa apne se pehle wale keyframe se rakha jaata hai aur "edit list" player ko batati hai
 * ki asli shuruaat kahan hai. Jo app edit list nahi padhti usme shuru mein utna extra dikhta hai (`lead`).
 */

export type CutRange = { start: number; end: number };
export class CutError extends Error {}

const UNREADABLE = "This file can't be trimmed here. Use the full video, or export it as a normal MP4 first.";
/** PCM awaaz (kuch MOV) mein har awaaz ka namuna ek "sample" hota hai: 2 ghante = 35 crore */
const MAX_SAMPLES = 4_000_000;

type Box = { type: string; start: number; body: number; end: number };
type Track = {
  kind: "vide" | "soun";
  scale: number;
  /** Presentation second → media time: t * scale + shift */
  shift: number;
  offset: Float64Array;
  size: Uint32Array;
  dts: Float64Array;
  delta: Uint32Array;
  /** Dikhne ka waqt - decode ka waqt */
  comp: Int32Array;
  /** null = har frame keyframe */
  key: Uint8Array | null;
  /** Sample description number (stsd) */
  desc: Uint16Array;
  boxes: { tkhd: Uint8Array; mdhd: Uint8Array; mdia: Uint8Array[]; minf: Uint8Array[]; stsd: Uint8Array };
};
export type Mp4 = { file: File; seconds: number; scale: number; ftyp: Uint8Array; mvhd: Uint8Array; tracks: Track[]; /** Har frame kab dikhta hai (second), aakhri = video ka ant */ frames: Float64Array; width: number; height: number };

/* ---------------- Padhna ---------------- */

const view = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const u64 = (v: DataView, at: number) => v.getUint32(at) * 4294967296 + v.getUint32(at + 4);
const name = (v: DataView, at: number) => String.fromCharCode(v.getUint8(at), v.getUint8(at + 1), v.getUint8(at + 2), v.getUint8(at + 3));

function boxes(b: Uint8Array, from: number, to: number): Box[] {
  const v = view(b), out: Box[] = [];
  for (let at = from; at + 8 <= to; ) {
    let size = v.getUint32(at), head = 8;
    if (size === 1 && at + 16 <= to) [size, head] = [u64(v, at + 8), 16];
    else if (size === 0) size = to - at;
    if (size < head || at + size > to) break;
    out.push({ type: name(v, at + 4), start: at, body: at + head, end: at + size });
    at += size;
  }
  return out;
}

const bytes = async (file: File, from: number, to: number) => new Uint8Array(await file.slice(from, to).arrayBuffer());

/** null = MP4 / MOV hi nahi (WebM, MKV). CutError = hai, par hum ise kaat nahi sakte */
export async function openMp4(file: File): Promise<Mp4 | null> {
  let ftyp: Uint8Array | null = null, moov: Uint8Array | null = null;
  for (let at = 0, n = 0; at + 8 <= file.size && n < 10_000; n++) {
    const head = await bytes(file, at, Math.min(at + 16, file.size));
    const v = view(head), type = name(v, 4);
    let size = v.getUint32(0);
    if (size === 1 && head.length === 16) size = u64(v, 8);
    else if (size === 0) size = file.size - at;
    if (n === 0 && !/^(ftyp|moov|mdat|wide|free|skip)$/.test(type)) return null;
    if (size < 8 || at + size > file.size) throw new CutError("This file looks incomplete. Export or download it again.");
    // Tukdon wali MP4 (screen recorders, live): list ek jagah nahi hoti
    if (type === "moof") throw new CutError(UNREADABLE);
    if (type === "ftyp" && size < 4096) ftyp = await bytes(file, at, at + size);
    if (type === "moov") {
      if (size > 400e6) throw new CutError(UNREADABLE);
      moov = await bytes(file, at, at + size);
    }
    at += size;
  }
  if (!moov) throw new CutError(UNREADABLE);
  const all = boxes(moov, 8, moov.length);
  if (all.some((x) => x.type === "mvex")) throw new CutError(UNREADABLE);
  const mv = all.find((x) => x.type === "mvhd");
  if (!mv) throw new CutError(UNREADABLE);
  const mvhd = moov.slice(mv.start, mv.end);
  const scale = view(mvhd).getUint32(mvhd[8] === 1 ? 28 : 20);
  const tracks = all.filter((x) => x.type === "trak").flatMap((t) => readTrack(moov, t, scale) ?? []);
  const video = tracks.find((t) => t.kind === "vide");
  if (!video) throw new CutError(UNREADABLE);
  const last = video.dts.length - 1;
  let end = 0;
  for (let i = Math.max(0, last - 64); i <= last; i++) end = Math.max(end, video.dts[i] + video.comp[i] + video.delta[i]);
  // stsd → pehli entry (avc1, hvc1…) mein asli resolution
  const size = view(video.boxes.stsd);
  const seconds = (end - video.shift) / video.scale;
  const frames = new Float64Array(last + 2).map((_, i) => (i > last ? seconds : (shown(video, i) - video.shift) / video.scale)).sort();
  return { file, seconds, scale, ftyp: ftyp ?? makeBox("ftyp", ascii("isom"), u32(512), ascii("isomiso2avc1mp41")), mvhd, tracks, frames, width: size.getUint16(48), height: size.getUint16(50) };
}

function readTrack(m: Uint8Array, trak: Box, movieScale: number): Track | null {
  const v = view(m);
  const kids = (b: Box) => boxes(m, b.body, b.end);
  const raw = (b: Box) => m.slice(b.start, b.end);
  const top = kids(trak);
  const need = (list: Box[], type: string) => {
    const b = list.find((x) => x.type === type);
    if (!b) throw new CutError(UNREADABLE);
    return b;
  };
  const mdiaBox = top.find((x) => x.type === "mdia");
  if (!mdiaBox) return null;
  const mdia = kids(mdiaBox);
  const kind = name(v, need(mdia, "hdlr").body + 8);
  if (kind !== "vide" && kind !== "soun") return null; // timecode, subtitles, chapters
  const mdhd = need(mdia, "mdhd");
  const scale = v.getUint32(mdhd.body + (m[mdhd.body] === 1 ? 20 : 12));
  const minf = kids(need(mdia, "minf"));
  const stbl = kids(need(minf, "stbl"));
  const find = (type: string) => stbl.find((x) => x.type === type);

  // ---- Samples
  const stsz = need(stbl, "stsz").body;
  const fixed = v.getUint32(stsz + 4), count = v.getUint32(stsz + 8);
  if (!count) return null;
  if (count > MAX_SAMPLES) throw new CutError("The sound in this file is uncompressed and can't be trimmed here. Export it as MP4 with AAC sound, or use the full video.");
  const size = new Uint32Array(count);
  for (let i = 0; i < count; i++) size[i] = fixed || v.getUint32(stsz + 12 + i * 4);

  const dts = new Float64Array(count), delta = new Uint32Array(count);
  const stts = need(stbl, "stts").body;
  for (let e = 0, i = 0, t = 0; e < v.getUint32(stts + 4); e++) {
    const n = v.getUint32(stts + 8 + e * 8), d = v.getUint32(stts + 12 + e * 8);
    for (let k = 0; k < n && i < count; k++, i++) [dts[i], delta[i], t] = [t, d, t + d];
  }
  const comp = new Int32Array(count);
  const ctts = find("ctts")?.body;
  if (ctts !== undefined)
    for (let e = 0, i = 0; e < v.getUint32(ctts + 4); e++) {
      const n = v.getUint32(ctts + 8 + e * 8), o = v.getInt32(ctts + 12 + e * 8);
      for (let k = 0; k < n && i < count; k++) comp[i++] = o;
    }
  let key: Uint8Array | null = null;
  const stss = find("stss")?.body;
  if (stss !== undefined) {
    key = new Uint8Array(count);
    for (let e = 0; e < v.getUint32(stss + 4); e++) key[v.getUint32(stss + 8 + e * 4) - 1] = 1;
  }

  // ---- Kaunsa sample file mein kahan
  const offset = new Float64Array(count), desc = new Uint16Array(count);
  const stco = find("stco"), chunks = (stco ?? need(stbl, "co64")).body, stsc = need(stbl, "stsc").body;
  const chunkCount = v.getUint32(chunks + 4), runs = v.getUint32(stsc + 4);
  let i = 0;
  for (let r = 0; r < runs; r++) {
    const at = stsc + 8 + r * 12;
    const until = r + 1 < runs ? v.getUint32(at + 12) : chunkCount + 1;
    const per = v.getUint32(at + 4), d = v.getUint32(at + 8);
    for (let c = v.getUint32(at); c < until; c++) {
      let pos = stco ? v.getUint32(chunks + 8 + (c - 1) * 4) : u64(v, chunks + 8 + (c - 1) * 8);
      for (let k = 0; k < per && i < count; k++, i++) {
        offset[i] = pos;
        desc[i] = d;
        pos += size[i];
      }
    }
  }
  if (i < count) throw new CutError(UNREADABLE);

  // ---- Purani edit list: shuru ka khaali hissa + kahan se dikhna shuru
  let shift = 0;
  const edts = top.find((x) => x.type === "edts");
  const elst = edts && kids(edts).find((x) => x.type === "elst")?.body;
  if (elst !== undefined) {
    const long = m[elst] === 1, step = long ? 20 : 12;
    let seen = false;
    for (let e = 0; e < v.getUint32(elst + 4); e++) {
      const at = elst + 8 + e * step;
      const time = long ? (v.getInt32(at + 8) < 0 ? -1 : u64(v, at + 8)) : v.getInt32(at + 4);
      if (time < 0) shift -= ((long ? u64(v, at) : v.getUint32(at)) / movieScale) * scale;
      else if (seen) throw new CutError(UNREADABLE); // pehle se kai hisson mein kati hui
      else [shift, seen] = [shift + time, true];
    }
  }
  return {
    ...{ kind, scale, shift, offset, size, dts, delta, comp, key, desc },
    boxes: {
      tkhd: raw(need(top, "tkhd")),
      mdhd: raw(mdhd),
      mdia: mdia.filter((x) => x.type !== "mdhd" && x.type !== "minf").map(raw),
      minf: minf.filter((x) => x.type !== "stbl").map(raw),
      stsd: raw(need(stbl, "stsd")),
    },
  };
}

/* ---------------- Kya kaatna hai ---------------- */

const shown = (t: Track, i: number) => t.dts[i] + t.comp[i];

/** `at` second pe dikhne ke liye kis keyframe se shuru karna padega */
function keyBefore(t: Track, at: number): number {
  const want = Math.round(at * t.scale + t.shift);
  let best = 0;
  for (let i = 0; i < t.dts.length; i++) {
    if (t.dts[i] > want + t.scale * 5) break; // iske baad ke frames `at` se pehle nahi dikh sakte
    if ((!t.key || t.key[i]) && shown(t, i) <= want) best = i;
  }
  return best;
}

/**
 * Cut ko frame ki boundary pe lao. Beech mein kaatne se har jod pe ek frame tak ka farak aata hai.
 * `clean`: shuruaat keyframe se, tab kisi app mein pehle ka extra hissa nahi dikhta (kai hisse jodte waqt zaroori: warna beech mein jhatka).
 */
export function snapCut(mp4: Mp4, { start, end }: CutRange, clean = false): CutRange {
  const f = mp4.frames, max = f.length - 1;
  const at = (x: number) => {
    let lo = 0, hi = max;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (f[mid] <= x + 0.0005) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  };
  const t = mp4.tracks.find((x) => x.kind === "vide")!;
  const a = clean ? Math.max(f[0], (shown(t, keyBefore(t, start)) - t.shift) / t.scale) : f[Math.min(at(start), max - 1)];
  const e = at(end);
  return { start: Math.max(0, a), end: Math.max(f[e] >= end - 0.0005 ? f[e] : f[Math.min(e + 1, max)], f[Math.min(at(a) + 1, max)]) };
}

/** `k` = track ki nayi list mein number */
type Piece = { track: number; i: number; k: number };
type Out = { list: number[]; dts: number[]; total: number; edits: { duration: number; time: number }[] };

export function cutMp4(mp4: Mp4, wanted: readonly CutRange[]): File {
  const ranges = wanted.map((r) => snapCut(mp4, r, wanted.length > 1));
  const outs: Out[] = mp4.tracks.map(() => ({ list: [], dts: [], total: 0, edits: [] }));
  let order: Piece[] = [];
  const video = mp4.tracks.find((t) => t.kind === "vide")!;

  for (const { start, end } of ranges) {
    const pieces: Piece[] = [];
    const from = (shown(video, keyBefore(video, start)) - video.shift) / video.scale;
    mp4.tracks.forEach((t, n) => {
      const out = outs[n];
      const a = Math.round(start * t.scale + t.shift), b = Math.round(end * t.scale + t.shift);
      let first: number;
      if (t.kind === "vide") first = keyBefore(t, start);
      else {
        // Awaaz video ke keyframe ke saath se, aur ek packet pehle se: AAC ka pehla packet akela saaf nahi khulta
        const near = Math.min(a, Math.round(from * t.scale + t.shift));
        first = 0;
        while (first + 1 < t.dts.length && t.dts[first + 1] <= near) first++;
        first = Math.max(0, first - 1);
      }
      let last = first;
      for (let i = first; i < t.dts.length && t.dts[i] < b + t.scale * 5; i++) if (shown(t, i) < b) last = i;
      if (t.dts[first] >= b) return void out.edits.push({ duration: end - start, time: -1 }); // is hisse mein is track ka kuch nahi: utni der khaali
      const base = out.total - t.dts[first];
      let stop = 0;
      for (let i = first; i <= last; i++) {
        // Keyframe ke baad pade par usse pehle dikhne wale frames pichhle hisse pe tike hote hain: kaam ke nahi
        if (t.kind === "vide" && i > first && shown(t, i) < shown(t, first)) continue;
        out.list.push(i);
        out.dts.push(t.dts[i] + base);
        pieces.push({ track: n, i, k: out.list.length - 1 });
        stop = Math.max(stop, shown(t, i) + t.delta[i]);
      }
      out.total = t.dts[last] + t.delta[last] + base;
      // Track baad mein shuru hota ho (a < 0): utni der khaali
      const lead = Math.max(0, t.dts[0] + (t.kind === "vide" ? shown(t, first) - t.dts[first] : 0) - a);
      if (lead > 0 && first === 0) out.edits.push({ duration: lead / t.scale, time: -1 });
      const skip = first === 0 ? lead : 0;
      const want = end - start - skip / t.scale, have = (stop - a - skip) / t.scale;
      if (have > 0) out.edits.push({ duration: Math.min(want, have), time: a + skip + base });
      // Awaaz video se pehle khatam: baaki khaali, warna agle hisse ki awaaz yahan baj jaati
      if (want - Math.max(0, have) > 0.001) out.edits.push({ duration: want - Math.max(0, have), time: -1 });
    });
    pieces.sort((x, y) => mp4.tracks[x.track].offset[x.i] - mp4.tracks[y.track].offset[y.i]);
    order = order.concat(pieces);
  }

  // ---- File ke tukde: saath-saath pade samples ek hi slice
  const slices: { from: number; to: number }[] = [];
  const place = outs.map((o) => new Float64Array(o.list.length));
  let written = 0, lastPiece = -1;
  for (const { track, i, k } of order) {
    const t = mp4.tracks[track], at = t.offset[i], end = at + t.size[i];
    const s = slices[lastPiece];
    const gap = s ? at - s.to : -1;
    // Chhota gap (hataye hue track ke bytes) saath le lo: hazaaron tukdon se sasta
    if (s && gap >= 0 && gap < 65_536) {
      written += gap;
      s.to = end;
    } else {
      slices.push({ from: at, to: end });
      lastPiece++;
    }
    place[track][k] = written;
    written += t.size[i];
  }

  const long = written > 4e9;
  const seconds = ranges.reduce((n, r) => n + r.end - r.start, 0);
  const moov = (base: number) =>
    makeBox(
      "moov",
      withDuration(mp4.mvhd, 8, seconds * mp4.scale),
      ...mp4.tracks.flatMap((t, n) => (outs[n].list.length ? [makeTrack(t, outs[n], place[n], base, long, mp4.scale, seconds)] : [])),
    );
  const head = long ? 16 : 8;
  const base = mp4.ftyp.length + moov(0).length + head;
  const mdat = long ? [u32(1), ascii("mdat"), u64be(written + 16)] : [u32(written + 8), ascii("mdat")];
  const parts = [mp4.ftyp, moov(base), ...mdat] as BlobPart[];
  const label = ranges.map((r) => `${stamp(r.start)}-${stamp(r.end)}`).join("_");
  const dot = mp4.file.name.lastIndexOf(".");
  const base0 = (dot > 0 ? mp4.file.name.slice(0, dot) : mp4.file.name).slice(0, 80);
  return new File([...parts, ...slices.map((s) => mp4.file.slice(s.from, s.to))], `${base0} ${label.slice(0, 60)}${dot > 0 ? mp4.file.name.slice(dot) : ".mp4"}`, {
    type: mp4.file.type || "video/mp4",
    // Wahi cut dobara = wahi "file": tuta hua upload wahin se chalta hai (naam + size + date)
    lastModified: mp4.file.lastModified,
  });
}

const stamp = (s: number) => s.toFixed(1).replace(".", "s");

/* ---------------- Likhna ---------------- */

const ascii = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const u32 = (n: number) => {
  const b = new Uint8Array(4);
  view(b).setUint32(0, n);
  return b;
};
const u64be = (n: number) => {
  const b = new Uint8Array(8);
  view(b).setUint32(0, Math.floor(n / 4294967296));
  view(b).setUint32(4, n >>> 0);
  return b;
};
function makeBox(type: string, ...parts: Uint8Array[]): Uint8Array {
  const size = parts.reduce((n, p) => n + p.length, 8);
  const out = new Uint8Array(size);
  out.set(u32(size));
  out.set(ascii(type), 4);
  let at = 8;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
/** Version + flags + ginti + har entry ke 32-bit number */
function table(type: string, rows: ArrayLike<number>, count: number, version = 0) {
  const body = new Uint8Array(8 + rows.length * 4), v = view(body);
  body[0] = version;
  v.setUint32(4, count);
  for (let i = 0; i < rows.length; i++) v.setInt32(8 + i * 4, rows[i] | 0);
  return makeBox(type, body);
}
/** mvhd / mdhd / tkhd ki copy, nayi length ke saath. `at`: v0 mein times ke baad kahan */
function withDuration(box: Uint8Array, gap: number, duration: number, tkhd = false) {
  const out = box.slice(), v = view(out), n = Math.round(duration);
  // v0: 4 (version) + 8 (created, modified) + timescale / track id…; v1 mein times 64-bit
  if (out[8] === 1) {
    const at = 8 + 4 + 16 + (tkhd ? 8 : 4);
    v.setUint32(at, Math.floor(n / 4294967296));
    v.setUint32(at + 4, n >>> 0);
  } else v.setUint32(8 + 4 + gap + (tkhd ? 8 : 4), Math.min(n, 0xffffffff));
  return out;
}

/** Barabar wale numbers ek saath: [ginti, value, ginti, value…] */
function runs(values: ArrayLike<number>) {
  const out: number[] = [];
  for (let i = 0; i < values.length; i++) {
    if (out.length && out[out.length - 1] === values[i]) out[out.length - 2]++;
    else out.push(1, values[i]);
  }
  return out;
}

function makeTrack(t: Track, o: Out, place: Float64Array, base: number, long: boolean, movieScale: number, seconds: number) {
  const n = o.list.length;
  const deltas = new Float64Array(n), comps = new Int32Array(n), sizes = new Uint32Array(n);
  const keys: number[] = [];
  let negative = false;
  for (let k = 0; k < n; k++) {
    const i = o.list[k];
    deltas[k] = (k + 1 < n ? o.dts[k + 1] : o.total) - o.dts[k];
    comps[k] = t.comp[i];
    negative ||= comps[k] < 0;
    sizes[k] = t.size[i];
    if (t.key?.[i]) keys.push(k + 1);
  }
  // Chunk = isi track ke lagataar pade samples
  const chunkAt: number[] = [], per: number[] = [], descs: number[] = [];
  for (let k = 0; k < n; k++) {
    const d = t.desc[o.list[k]];
    if (k && place[k] === place[k - 1] + sizes[k - 1] && descs[descs.length - 1] === d) per[per.length - 1]++;
    else {
      chunkAt.push(base + place[k]);
      per.push(1);
      descs.push(d);
    }
  }
  const stsc: number[] = [];
  for (let c = 0; c < per.length; c++) if (!c || per[c] !== per[c - 1] || descs[c] !== descs[c - 1]) stsc.push(c + 1, per[c], descs[c]);
  const offsets = new Uint8Array(8 + chunkAt.length * (long ? 8 : 4)), v = view(offsets);
  v.setUint32(4, chunkAt.length);
  chunkAt.forEach((at, c) => {
    if (long) offsets.set(u64be(at), 8 + c * 8);
    else v.setUint32(8 + c * 4, at);
  });
  const stts = runs(deltas), ctts = runs(comps);
  const stsz = new Uint8Array(12 + n * 4), sz = view(stsz);
  sz.setUint32(8, n);
  for (let k = 0; k < n; k++) sz.setUint32(12 + k * 4, sizes[k]);

  const elst = new Uint8Array(8 + o.edits.length * 20), e = view(elst);
  elst[0] = 1;
  e.setUint32(4, o.edits.length);
  o.edits.forEach((x, k) => {
    elst.set(u64be(Math.round(x.duration * movieScale)), 8 + k * 20);
    if (x.time < 0) elst.fill(255, 16 + k * 20, 24 + k * 20);
    else elst.set(u64be(x.time), 16 + k * 20);
    e.setUint32(24 + k * 20, 0x10000);
  });

  return makeBox(
    "trak",
    withDuration(t.boxes.tkhd, 8, seconds * movieScale, true),
    makeBox("edts", makeBox("elst", elst)),
    makeBox(
      "mdia",
      withDuration(t.boxes.mdhd, 8, o.total),
      ...t.boxes.mdia,
      makeBox(
        "minf",
        ...t.boxes.minf,
        makeBox(
          "stbl",
          t.boxes.stsd,
          table("stts", stts, stts.length / 2),
          ...(comps.some(Boolean) ? [table("ctts", ctts, ctts.length / 2, negative ? 1 : 0)] : []),
          ...(t.key ? [table("stss", keys, keys.length)] : []),
          table("stsc", stsc, stsc.length / 3),
          makeBox("stsz", stsz),
          makeBox(long ? "co64" : "stco", offsets),
        ),
      ),
    ),
  );
}
