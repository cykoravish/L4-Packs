import { DL_PATH, fileSafe, unpackNumbers, ZIP_PART_PATH } from "./download-rules";
import { attachment, readToken, serveKey, signToken } from "./upload-core";

/**
 * Member ka asli download: gateway + limit + ginti Next mein ho chuki (db/queries/downloads.ts), yahan sirf
 * signed link se file / ZIP behti hai. Yahan next / server-only import mat karna: live pe worker.ts se seedha chalta
 * hai (Next 5 GB ki file memory mein bhar deta).
 *
 * ZIP (separate clips, client spec §3 + §8): STORE (compression nahi, video waise bhi nahi dabti), har clip ka size +
 * CRC32 upload ke waqt DB mein, isliye poori ZIP ka size pehle se pata (browser asli progress dikhata hai) aur Worker
 * bas headers likhta hai + R2 ki files aage bahata hai. 4 GB se upar ZIP64.
 *
 * Free plan ki had: ek request mein 50 subrequests, aur har R2 get ek gina jaata hai (Cloudflare docs, 19 Dec).
 * Isliye 40 se zyada clips ho toh ZIP hisson mein: har hissa Worker ki apni alag request (WORKER_SELF_REFERENCE), jisme
 * 40 R2 get. Bahar wali request mein sirf 1 D1 + har hisse ka 1 fetch.
 */

type Env = Pick<CloudflareEnv, "DB" | "FILES"> & { BETTER_AUTH_SECRET: string };
/** Worker khud ko (badi ZIP ke hisse). Local `next dev` mein null: sab ek hi request mein (wahan had nahi). */
type Self = { fetch(req: Request): Promise<Response> } | null;

export type DownloadTicket =
  | { f: "file"; key: string; name: string }
  /** `n`: "1-3,7" (chune clips), null = saare */
  | { f: "zip"; pack: number; n: string | null; name: string };

export const signDownload = (env: Pick<Env, "BETTER_AUTH_SECRET">, t: DownloadTicket, minutes: number) => signToken(env, "dl", t, minutes * 60_000);

const PART_CLIPS = 40;
const PART_MS = 24 * 60 * 60_000;

const expired = () =>
  new Response("This download link has expired. Go back to the download page and press Download again.", {
    status: 403,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });

/** GET /api/download/get?t=… */
export async function handleDownload(req: Request, env: Env, self: Self): Promise<Response> {
  const t = await readToken<DownloadTicket & { exp: number }>(env, new URL(req.url).searchParams.get("t"), "dl");
  if (!t || (t.f !== "file" && t.f !== "zip")) return expired();
  if (t.f === "file") return serveKey(req, env, t.key, { cache: "private, no-store", download: t.name });
  return zipResponse(env, t, self);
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
  const w = writable.getWriter();
  await w.write(bytes);
  w.releaseLock();
}

/** Ek clip: header + R2 ki file, seedha aage (pipeTo: JS har tukda nahi chhoota, CPU bachta hai) */
async function pipeEntries(env: Env, entries: Entry[], stamp: Stamp, writable: WritableStream) {
  for (const e of entries) {
    await writeBytes(writable, localHeader(e, stamp));
    const file = await env.FILES.get(e.key);
    if (!file || file.size !== e.size) throw new Error(`clip ${e.n} missing or changed`);
    await file.body.pipeTo(writable, { preventClose: true });
  }
}

async function zipResponse(env: Env, t: Extract<DownloadTicket, { f: "zip" }>, self: Self): Promise<Response> {
  const wanted = t.n ? new Set(unpackNumbers(t.n) ?? []) : null;
  const { results } = await env.DB.prepare(
    `SELECT c.number AS n, c.name AS file, c.file_key AS key, c.size_bytes AS size, c.crc32 AS crc
     FROM pack_clips c JOIN packs p ON p.id = c.pack_id
     WHERE c.pack_id = ?1 AND p.status = 'published' AND p.deleted_at IS NULL ORDER BY c.number`,
  )
    .bind(t.pack)
    .all<{ n: number; file: string; key: string; size: number; crc: number }>();
  const rows = results.filter((r) => !wanted || wanted.has(r.n)).map((r) => ({ ...r, file: fileSafe(r.file) }));
  if (!rows.length) return new Response("These clips are not available any more.", { status: 404 });

  const entries = zipNames(rows);
  const stamp = dosStamp(new Date());
  let offset = 0;
  const placed: Placed[] = entries.map((e) => {
    const p = { ...e, offset };
    offset += localLength(e) + e.size;
    return p;
  });
  const cd = centralDirectory(placed, offset, stamp);
  const total = offset + cd.length;

  const { readable, writable } = outStream(total);
  const groups: Entry[][] = [];
  for (let i = 0; i < entries.length; i += PART_CLIPS) groups.push(entries.slice(i, i + PART_CLIPS));

  // Response turant jaata hai; file peeche-peeche behti hai (client juda rahe tab tak Worker chalta rehta hai)
  (async () => {
    try {
      if (!self || groups.length === 1) await pipeEntries(env, entries, stamp, writable);
      else {
        for (const g of groups) {
          const token = await signToken(env, "zip-part", { e: g, s: stamp }, PART_MS);
          const res = await self.fetch(new Request(`https://self.internal${ZIP_PART_PATH}?t=${encodeURIComponent(token)}`));
          if (!res.ok || !res.body) throw new Error(`zip part ${res.status}`);
          await res.body.pipeTo(writable, { preventClose: true });
        }
      }
      await writeBytes(writable, cd);
      await writable.close();
    } catch (e) {
      console.error("[download] zip", (e as Error).message);
      await writable.abort(e).catch(() => {});
    }
  })();

  return new Response(readable, {
    headers: {
      "content-type": "application/zip",
      "content-length": String(total),
      "content-disposition": attachment(`${t.name}.zip`),
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

/** Worker ka apna andar ka raasta: ZIP ka ek hissa (40 clips tak). Token sirf Worker banata hai. */
export async function handleZipPart(req: Request, env: Env): Promise<Response> {
  const t = await readToken<{ e: Entry[]; s: Stamp; exp: number }>(env, new URL(req.url).searchParams.get("t"), "zip-part");
  if (!t || !Array.isArray(t.e) || t.e.length > PART_CLIPS) return new Response(null, { status: 403 });
  const size = t.e.reduce((s, e) => s + localLength(e) + e.size, 0);
  const { readable, writable } = outStream(size);
  (async () => {
    try {
      await pipeEntries(env, t.e, t.s, writable);
      await writable.close();
    } catch (e) {
      console.error("[download] zip part", (e as Error).message);
      await writable.abort(e).catch(() => {});
    }
  })();
  return new Response(readable, { headers: { "content-length": String(size), "cache-control": "no-store" } });
}

export { DL_PATH, ZIP_PART_PATH };
