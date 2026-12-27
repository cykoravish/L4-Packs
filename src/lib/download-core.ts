import { DL_PATH, fileSafe, unpackNumbers, ZIP_PART_PATH } from "./download-rules";
import { attachment, readToken, serveKey, signToken, wantedRange } from "./upload-core";

/**
 * Member ka asli download: gateway + limit + ginti Next mein ho chuki (db/queries/downloads.ts), yahan sirf
 * signed link se file / ZIP behti hai. Yahan next / server-only import mat karna: live pe worker.ts se seedha chalta
 * hai (Next 5 GB ki file memory mein bhar deta).
 *
 * ZIP (separate clips, client spec §3 + §8): STORE (compression nahi, video waise bhi nahi dabti), har clip ka size +
 * CRC32 upload ke waqt DB mein, isliye poori ZIP ka size pehle se pata (browser asli progress dikhata hai) aur Worker
 * bas headers likhta hai + R2 ki files aage bahata hai. 4 GB se upar ZIP64.
 *
 * Free plan ki had: ek request mein 50 subrequests (har R2 get ek), 10 ms CPU, aur service binding se 32 Worker runs.
 * 27 Dec ko live pe 40 clips wala hissa 1.9 GB pe CPU ki had se kat gaya. Isliye ZIP chhote hisson mein (planParts):
 * har hissa Worker ki apni alag request (WORKER_SELF_REFERENCE). Bahar wali mein sirf 1 D1 + har hisse ka 1 fetch.
 *
 * Phir bhi toot jaaye (net gaya, CPU had) toh browser wahin se aage maangta hai: ZIP har baar byte-by-byte same banti
 * hai (stamp pack ki date se), isliye pakka ETag + Range chalta hai.
 */

type Env = Pick<CloudflareEnv, "DB" | "FILES"> & { BETTER_AUTH_SECRET: string };
/** Worker khud ko (badi ZIP ke hisse). Local `next dev` mein null: sab ek hi request mein (wahan had nahi). */
type Self = { fetch(req: Request): Promise<Response> } | null;

export type DownloadTicket =
  | { f: "file"; key: string; name: string }
  /** `n`: "1-3,7" (chune clips), null = saare */
  | { f: "zip"; pack: number; n: string | null; name: string };

/** `minutes` ke andar download shuru ho. Shuru ho chuki download (Range > 0) RESUME_MS tak aage badh sakti hai */
export const signDownload = (env: Pick<Env, "BETTER_AUTH_SECRET">, t: DownloadTicket, minutes: number) =>
  signToken(env, "dl", { ...t, start: Date.now() + minutes * 60_000 }, RESUME_MS);

const RESUME_MS = 12 * 60 * 60_000;
/** Ek hisse mein itna hi (zyada bade pack mein dono saath badhte hain, taaki hisse MAX_PARTS ke andar rahein) */
const PART_CLIPS = 8;
const PART_BYTES = 500 * 1024 * 1024;
const MAX_PARTS = 28;
const PART_MS = 24 * 60 * 60_000;

const expired = () =>
  new Response("This download link has expired. Go back to the download page and press Download again.", {
    status: 403,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });

/** GET /api/download/get?t=… */
export async function handleDownload(req: Request, env: Env, self: Self): Promise<Response> {
  const t = await readToken<DownloadTicket & { exp: number; start?: number }>(env, new URL(req.url).searchParams.get("t"), "dl");
  if (!t || (t.f !== "file" && t.f !== "zip")) return expired();
  if (Date.now() > (t.start ?? t.exp) && !/^bytes=[1-9]\d*-/.test(req.headers.get("range") ?? "")) return expired();
  if (t.f === "file") return serveKey(req, env, t.key, { cache: "private, no-store", download: t.name });
  return zipResponse(req, env, t, self);
}

/* ---------------- ZIP ---------------- */

type Entry = { n: number; key: string; name: string; size: number; crc: number };
type Placed = Entry & { offset: number };

const enc = new TextEncoder();
const MAX32 = 0xffffffff;
const MAX16 = 0xffff;
const UTF8 = 0x0800;

/** MS-DOS time / date (ZIP ka purana format) */
function dosStamp(d: Date) {
  const time = (d.getUTCHours() << 11) | (d.getUTCMinutes() << 5) | (d.getUTCSeconds() >> 1);
  const date = ((d.getUTCFullYear() - 1980) << 9) | ((d.getUTCMonth() + 1) << 5) | d.getUTCDate();
  return { time, date };
}
type Stamp = ReturnType<typeof dosStamp>;

const big = (e: Entry) => e.size >= MAX32;
const localLength = (e: Entry) => 30 + enc.encode(e.name).length + (big(e) ? 20 : 0);

/** Har clip se pehle: local file header (+ ZIP64 extra agar file 4 GB se badi) */
function localHeader(e: Entry, stamp: Stamp): Uint8Array {
  const name = enc.encode(e.name);
  const z64 = big(e);
  const out = new Uint8Array(localLength(e));
  const v = new DataView(out.buffer);
  v.setUint32(0, 0x04034b50, true);
  v.setUint16(4, z64 ? 45 : 20, true);
  v.setUint16(6, UTF8, true);
  v.setUint16(8, 0, true); // STORE
  v.setUint16(10, stamp.time, true);
  v.setUint16(12, stamp.date, true);
  v.setUint32(14, e.crc >>> 0, true);
  v.setUint32(18, z64 ? MAX32 : e.size, true);
  v.setUint32(22, z64 ? MAX32 : e.size, true);
  v.setUint16(26, name.length, true);
  v.setUint16(28, z64 ? 20 : 0, true);
  out.set(name, 30);
  if (z64) {
    const x = 30 + name.length;
    v.setUint16(x, 0x0001, true);
    v.setUint16(x + 2, 16, true);
    v.setBigUint64(x + 4, BigInt(e.size), true);
    v.setBigUint64(x + 12, BigInt(e.size), true);
  }
  return out;
}

/** Aakhir mein: central directory + end records (ZIP64 jab offset / size / ginti had se upar) */
function centralDirectory(entries: Placed[], cdOffset: number, stamp: Stamp): Uint8Array {
  const parts: Uint8Array[] = [];
  for (const e of entries) {
    const name = enc.encode(e.name);
    const sizes = big(e);
    const off = e.offset >= MAX32;
    const extraData = (sizes ? 16 : 0) + (off ? 8 : 0);
    const extra = extraData ? 4 + extraData : 0;
    const h = new Uint8Array(46 + name.length + extra);
    const v = new DataView(h.buffer);
    const need = sizes || off ? 45 : 20;
    v.setUint32(0, 0x02014b50, true);
    v.setUint16(4, 45, true);
    v.setUint16(6, need, true);
    v.setUint16(8, UTF8, true);
    v.setUint16(10, 0, true);
    v.setUint16(12, stamp.time, true);
    v.setUint16(14, stamp.date, true);
    v.setUint32(16, e.crc >>> 0, true);
    v.setUint32(20, sizes ? MAX32 : e.size, true);
    v.setUint32(24, sizes ? MAX32 : e.size, true);
    v.setUint16(28, name.length, true);
    v.setUint16(30, extra, true);
    // 32 comment, 34 disk, 36 internal attr, 38 external attr: sab 0
    v.setUint32(42, off ? MAX32 : e.offset, true);
    h.set(name, 46);
    if (extra) {
      let x = 46 + name.length;
      v.setUint16(x, 0x0001, true);
      v.setUint16(x + 2, extraData, true);
      x += 4;
      if (sizes) {
        v.setBigUint64(x, BigInt(e.size), true);
        v.setBigUint64(x + 8, BigInt(e.size), true);
        x += 16;
      }
      if (off) v.setBigUint64(x, BigInt(e.offset), true);
    }
    parts.push(h);
  }
  const cdSize = parts.reduce((s, p) => s + p.length, 0);
  const count = entries.length;
  const z64 = count >= MAX16 || cdSize >= MAX32 || cdOffset >= MAX32;
  if (z64) {
    // ZIP64 end of central directory record (56) + locator (20)
    const r = new Uint8Array(56 + 20);
    const v = new DataView(r.buffer);
    v.setUint32(0, 0x06064b50, true);
    v.setBigUint64(4, BigInt(44), true);
    v.setUint16(12, 45, true);
    v.setUint16(14, 45, true);
    v.setBigUint64(24, BigInt(count), true);
    v.setBigUint64(32, BigInt(count), true);
    v.setBigUint64(40, BigInt(cdSize), true);
    v.setBigUint64(48, BigInt(cdOffset), true);
    v.setUint32(56, 0x07064b50, true);
    v.setBigUint64(64, BigInt(cdOffset + cdSize), true);
    v.setUint32(72, 1, true);
    parts.push(r);
  }
  const end = new Uint8Array(22);
  const v = new DataView(end.buffer);
  v.setUint32(0, 0x06054b50, true);
  v.setUint16(8, Math.min(count, MAX16), true);
  v.setUint16(10, Math.min(count, MAX16), true);
  v.setUint32(12, Math.min(cdSize, MAX32), true);
  v.setUint32(16, Math.min(cdOffset, MAX32), true);
  parts.push(end);

  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/** ZIP ke andar har clip ka naam: original naam, ek jaisa do baar ho toh aage clip number */
function zipNames(rows: (Omit<Entry, "name"> & { file: string })[]): Entry[] {
  const seen = new Map<string, number>();
  for (const r of rows) seen.set(r.file.toLowerCase(), (seen.get(r.file.toLowerCase()) ?? 0) + 1);
  return rows.map((r) => {
    const name = (seen.get(r.file.toLowerCase()) ?? 0) > 1 ? `${String(r.n).padStart(3, "0")} ${r.file}` : r.file;
    return { n: r.n, key: r.key, size: r.size, crc: r.crc, name };
  });
}

/** Bina length wala ya length wala stream: workerd mein FixedLengthStream (Content-Length), Node mein TransformStream */
function outStream(total: number): { readable: ReadableStream; writable: WritableStream } {
  const F = (globalThis as { FixedLengthStream?: new (n: number | bigint) => TransformStream }).FixedLengthStream;
  return F ? new F(total) : new TransformStream();
}

async function writeBytes(writable: WritableStream, bytes: Uint8Array) {
  if (!bytes.length) return;
  const w = writable.getWriter();
  await w.write(bytes);
  w.releaseLock();
}

/** ZIP ke andar `from` se `to` (dono shaamil): header + R2 ki file, seedha aage (pipeTo: JS har tukda nahi chhoota) */
async function pipeRange(env: Env, entries: Placed[], stamp: Stamp, from: number, to: number, writable: WritableStream) {
  for (const e of entries) {
    const data = e.offset + localLength(e);
    if (data + e.size <= from || e.offset > to) continue;
    if (from < data) await writeBytes(writable, localHeader(e, stamp).slice(Math.max(0, from - e.offset), to + 1 - e.offset));
    const start = Math.max(0, from - data);
    const length = Math.min(e.size, to + 1 - data) - start;
    if (length <= 0) continue;
    const file = await env.FILES.get(e.key, length < e.size ? { range: { offset: start, length } } : undefined);
    if (!file || file.size !== e.size) throw new Error(`clip ${e.n} missing or changed`);
    await file.body.pipeTo(writable, { preventClose: true });
  }
}

type Part = { from: number; to: number; entries: Placed[] };

/** `from` se `to` ko hisson mein baanto: har hisse mein thodi clips, thode bytes (badi clip beech se bhi kat sakti hai) */
export function planParts(entries: Placed[], from: number, to: number): Part[] {
  for (let grow = 1; ; grow *= 1.2) {
    const clips = Math.floor(PART_CLIPS * grow);
    const bytes = Math.floor(PART_BYTES * grow);
    const parts: Part[] = [];
    let cur: Part | null = null;
    for (const e of entries) {
      const end = Math.min(to, e.offset + localLength(e) + e.size - 1);
      let at = Math.max(from, e.offset);
      while (at <= end) {
        if (!cur || cur.entries.length >= clips || at - cur.from >= bytes) parts.push((cur = { from: at, to: at, entries: [] }));
        const stop = Math.min(end, cur.from + bytes - 1);
        cur.entries.push(e);
        cur.to = stop;
        at = stop + 1;
      }
    }
    if (parts.length <= MAX_PARTS) return parts;
  }
}

/** Pakka ETag: wahi clips = wahi ZIP, byte-by-byte */
async function zipTag(entries: Entry[], stamp: Stamp) {
  const hash = await crypto.subtle.digest("SHA-256", enc.encode(JSON.stringify([entries, stamp])));
  return `"zip-${Array.from(new Uint8Array(hash).subarray(0, 16), (b) => b.toString(16).padStart(2, "0")).join("")}"`;
}

async function zipResponse(req: Request, env: Env, t: Extract<DownloadTicket, { f: "zip" }>, self: Self): Promise<Response> {
  const wanted = t.n ? new Set(unpackNumbers(t.n) ?? []) : null;
  const { results } = await env.DB.prepare(
    `SELECT c.number AS n, c.name AS file, c.file_key AS key, c.size_bytes AS size, c.crc32 AS crc, p.created_at AS made
     FROM pack_clips c JOIN packs p ON p.id = c.pack_id
     WHERE c.pack_id = ?1 AND p.status = 'published' AND p.deleted_at IS NULL ORDER BY c.number`,
  )
    .bind(t.pack)
    .all<{ n: number; file: string; key: string; size: number; crc: number; made: string }>();
  const rows = results.filter((r) => !wanted || wanted.has(r.n)).map((r) => ({ ...r, file: fileSafe(r.file) }));
  if (!rows.length) return new Response("These clips are not available any more.", { status: 404 });

  const entries = zipNames(rows);
  // D1 ka time UTC hai ("2026-12-27 03:40:00")
  const stamp = dosStamp(new Date(`${rows[0].made.replace(" ", "T")}Z`));
  let offset = 0;
  const placed: Placed[] = entries.map((e) => {
    const p = { ...e, offset };
    offset += localLength(e) + e.size;
    return p;
  });
  const cdAt = offset;
  const cd = centralDirectory(placed, cdAt, stamp);
  const total = cdAt + cd.length;

  const etag = await zipTag(entries, stamp);
  const range = wantedRange(req, total, etag);
  if (range === "bad") return new Response(null, { status: 416, headers: { "content-range": `bytes */${total}` } });
  const { from, to } = range ?? { from: 0, to: total - 1 };

  const { readable, writable } = outStream(to - from + 1);
  const lastByte = Math.min(to, cdAt - 1);
  const parts = from < cdAt ? planParts(placed, from, lastByte) : [];

  // Response turant jaata hai; file peeche-peeche behti hai (client juda rahe tab tak Worker chalta rehta hai)
  (async () => {
    try {
      if (!self || parts.length <= 1) await pipeRange(env, placed, stamp, from, lastByte, writable);
      else {
        for (const p of parts) {
          const token = await signToken(env, "zip-part", { ...p, s: stamp }, PART_MS);
          const res = await self.fetch(new Request(`https://self.internal${ZIP_PART_PATH}?t=${encodeURIComponent(token)}`));
          if (!res.ok || !res.body) throw new Error(`zip part ${res.status}`);
          await res.body.pipeTo(writable, { preventClose: true });
        }
      }
      if (to >= cdAt) await writeBytes(writable, cd.slice(Math.max(0, from - cdAt), to + 1 - cdAt));
      await writable.close();
    } catch (e) {
      console.error("[download] zip", (e as Error).message);
      await writable.abort(e).catch(() => {});
    }
  })();

  return new Response(readable, {
    status: range ? 206 : 200,
    headers: {
      "content-type": "application/zip",
      "content-length": String(to - from + 1),
      ...(range && { "content-range": `bytes ${from}-${to}/${total}` }),
      "accept-ranges": "bytes",
      etag,
      "content-disposition": attachment(`${t.name}.zip`),
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

/** Worker ka apna andar ka raasta: ZIP ka ek hissa (planParts). Token sirf Worker banata hai. */
export async function handleZipPart(req: Request, env: Env): Promise<Response> {
  const t = await readToken<Part & { s: Stamp; exp: number }>(env, new URL(req.url).searchParams.get("t"), "zip-part");
  if (!t || !Array.isArray(t.entries)) return new Response(null, { status: 403 });
  const size = t.to - t.from + 1;
  const { readable, writable } = outStream(size);
  (async () => {
    try {
      await pipeRange(env, t.entries, t.s, t.from, t.to, writable);
      await writable.close();
    } catch (e) {
      console.error("[download] zip part", (e as Error).message);
      await writable.abort(e).catch(() => {});
    }
  })();
  return new Response(readable, { headers: { "content-length": String(size), "cache-control": "no-store" } });
}

export { DL_PATH, ZIP_PART_PATH };
