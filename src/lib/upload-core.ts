import { partCount, partLength } from "./upload-rules";

/**
 * File ke tukde lena, jodna aur adhoore uploads saaf karna. Yahan next / server-only import mat karna: live pe yeh
 * worker.ts se seedha chalta hai (Next poora tukda pehle memory mein bharta, worker use seedha R2 mein bahata hai).
 *
 * Login har tukde pe check nahi hota: shuru karte waqt (/api/upload) ek ghante ka signed token milta hai, jo sirf
 * usi ek file ke liye chalta hai. Khatam ho toh browser naya maangta hai, tab login + permission phir check hoti hai.
 */

type Env = Pick<CloudflareEnv, "DB" | "FILES"> & { BETTER_AUTH_SECRET: string };
type Ticket = { id: string; key: string; up: string; size: number; exp: number };

const bytes = (s: string) => new TextEncoder().encode(s);
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
const unb64 = (s: string) => Uint8Array.from(atob(s.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));

// "upload:" / "file:" — yahi secret login cookies bhi sign karta hai, ek ka signature doosri jagah na chale
// "pass" / "dl" / "zip-part": member ka download (gateway pass, file link, ZIP ka hissa)
export type Use = "upload" | "file" | "pass" | "dl" | "zip-part" | "patreon";
const signed = (use: Use, body: string) => bytes(`${use}:${body}`);
const hmacKey = (env: Env, use: "sign" | "verify") =>
  crypto.subtle.importKey("raw", bytes(env.BETTER_AUTH_SECRET), { name: "HMAC", hash: "SHA-256" }, false, [use]);

const TOKEN_MS = 60 * 60_000;
async function sign(env: Env, use: Use, ticket: object) {
  const body = b64(bytes(JSON.stringify(ticket)));
  return `${body}.${b64(new Uint8Array(await crypto.subtle.sign("HMAC", await hmacKey(env, "sign"), signed(use, body))))}`;
}
/** Kisi bhi kaam ka signed token (`ms` baad khatam). Download wale yahi use karte hain. */
export const signToken = (env: Pick<Env, "BETTER_AUTH_SECRET">, use: Use, t: object, ms: number) => sign(env as Env, use, { ...t, exp: Date.now() + ms });
export const readToken = <T extends { exp: number }>(env: Pick<Env, "BETTER_AUTH_SECRET">, token: string | null, use: Use) => readTicket<T>(env as Env, token, use);

export const signTicket = (env: Env, t: Omit<Ticket, "exp">) => sign(env, "upload", { ...t, exp: Date.now() + TOKEN_MS } satisfies Ticket);
async function readTicket<T extends { exp: number } = Ticket>(env: Env, token: string | null, use: Use = "upload"): Promise<T | null> {
  try {
    const [body, sig] = token!.split(".");
    if (!(await crypto.subtle.verify("HMAC", await hmacKey(env, "verify"), unb64(sig), signed(use, body)))) return null;
    const t = JSON.parse(new TextDecoder().decode(unb64(body))) as T;
    return t.exp > Date.now() ? t : null;
  } catch {
    return null;
  }
}

const json = (status: number, body: object) => Response.json(body, { status, headers: { "cache-control": "no-store" } });
const gone = () => json(410, { message: "This upload was removed." });

/** PUT ?part=n = ek tukda. POST = sab pahunch gaye, jod do. Chhoti file (ek tukda) PUT ke saath hi poori ho jaati hai. */
export async function handlePart(req: Request, env: Env, body: ReadableStream | ArrayBuffer | null): Promise<Response> {
  const t = await readTicket(env, req.headers.get("x-upload-token"));
  if (!t) return json(401, { message: "Expired" });
  const crc = req.headers.get("x-crc32");
  const crc32 = crc && /^\d{1,10}$/.test(crc) ? Number(crc) : null;
  if (req.method === "POST") return finish(env, t, crc32);

  const n = Number(new URL(req.url).searchParams.get("part"));
  const total = partCount(t.size);
  if (req.method !== "PUT" || !Number.isInteger(n) || n < 1 || n > total) return json(400, { message: "Invalid part." });
  // Batayi hui size se ek byte bhi zyada nahi: limits isi se sach rehti hain
  if (!body || Number(req.headers.get("content-length")) !== partLength(t.size, n)) return json(400, { message: "Invalid part size." });

  let etag: string;
  try {
    ({ etag } = await env.FILES.resumeMultipartUpload(t.key, t.up).uploadPart(n, body));
  } catch (e) {
    // Cancel ho chuka, ya doosre tab ne upload poora kar diya?
    const row = await env.DB.prepare("SELECT status FROM uploads WHERE id = ?1").bind(t.id).first<{ status: string }>();
    if (row?.status === "ready") return json(200, { ready: true });
    if (row?.status !== "uploading") return gone();
    console.error("[upload] part failed", e);
    return json(503, { message: "Try again." });
  }
  // SELECT se: row delete ho chuki ho toh kuch nahi judta
  const done = await env.DB.prepare(
    `INSERT INTO upload_parts (upload_id, part, etag) SELECT id, ?2, ?3 FROM uploads WHERE id = ?1 AND status = 'uploading'
     ON CONFLICT (upload_id, part) DO UPDATE SET etag = excluded.etag, created_at = CURRENT_TIMESTAMP`,
  )
    .bind(t.id, n, etag)
    .run();
  if (!done.meta.changes) return gone();
  return total === 1 ? finish(env, t, crc32) : json(200, { ready: false });
}

async function finish(env: Env, t: Ticket, crc32: number | null) {
  const [row, parts] = await env.DB.batch([
    env.DB.prepare("SELECT status FROM uploads WHERE id = ?1").bind(t.id),
    env.DB.prepare("SELECT part, etag FROM upload_parts WHERE upload_id = ?1 ORDER BY part").bind(t.id),
  ]);
  const status = (row.results[0] as { status: string } | undefined)?.status;
  if (status === "ready") return json(200, { ready: true });
  if (status !== "uploading") return gone();
  const list = parts.results as { part: number; etag: string }[];
  if (list.length !== partCount(t.size)) return json(409, { message: "Some parts are missing." });

  let size: number | undefined;
  try {
    size = (await env.FILES.resumeMultipartUpload(t.key, t.up).complete(list.map((p) => ({ partNumber: p.part, etag: p.etag })))).size;
  } catch (e) {
    // Pichhli baar jud gayi thi par jawab browser tak nahi pahuncha
    size = (await env.FILES.head(t.key))?.size;
    if (size === undefined) {
      console.error("[upload] complete failed", e);
      return json(503, { message: "Try again." });
    }
  }
  if (size !== t.size) {
    await removeUpload(env, t.id);
    return json(410, { message: "The file didn't arrive in one piece." });
  }
  await env.DB.batch([
    env.DB.prepare("UPDATE uploads SET status = 'ready', crc32 = ?2, ready_at = CURRENT_TIMESTAMP WHERE id = ?1 AND status = 'uploading'").bind(t.id, crc32),
    env.DB.prepare("DELETE FROM upload_parts WHERE upload_id = ?1").bind(t.id),
  ]);
  return json(200, { ready: true });
}

/** Kisi pack / resource mein lagi file kabhi delete nahi hoti. `u` = uploads. Files wali nayi table bane toh yahan jodna. */
export const UNUSED = `NOT EXISTS (SELECT 1 FROM packs p WHERE p.file_key = u.file_key)
  AND NOT EXISTS (SELECT 1 FROM pack_clips pc WHERE pc.file_key = u.file_key)
  AND NOT EXISTS (SELECT 1 FROM resources r WHERE r.file_key = u.file_key)
  AND NOT EXISTS (SELECT 1 FROM site_promos sp WHERE sp.video_key = u.file_key)
  AND NOT EXISTS (SELECT 1 FROM gateway_sponsors gs WHERE gs.video_key = u.file_key)`;

/**
 * Ek file hatao. Pehle row "deleting", phir R2, phir row: beech mein kuch fail ho toh roz ka cleanup poora karta hai,
 * warna R2 mein aisi file reh jaati jiska pata hi na chalta. false = lagi hui hai ya hai hi nahi.
 */
export async function removeUpload(env: Env, id: string) {
  const u = await env.DB.prepare(
    `UPDATE uploads AS u SET status = 'deleting' WHERE u.id = ?1 AND ${UNUSED} RETURNING file_key AS key, r2_upload_id AS up`,
  )
    .bind(id)
    .first<{ key: string; up: string }>();
  if (!u) return false;
  // Poora ho chuka upload abort nahi hota (error): tab sirf file delete karni hai
  await env.FILES.resumeMultipartUpload(u.key, u.up)
    .abort()
    .catch(() => {});
  await env.FILES.delete(u.key);
  await env.DB.prepare("DELETE FROM uploads WHERE id = ?1").bind(id).run();
  return true;
}

/**
 * "deleting" files ko R2 aur DB dono se hatao. Kai files ek saath: free plan pe ek request mein 50 DB queries hi
 * milti hain, isliye har file pe alag query nahi.
 */
export async function purgeUploads(env: Env) {
  const { results } = await env.DB.prepare("SELECT id, file_key AS key, r2_upload_id AS up, ready_at AS readyAt FROM uploads WHERE status = 'deleting' ORDER BY created_at LIMIT 500").all<{
    id: string;
    key: string;
    up: string;
    readyAt: string | null;
  }>();
  if (!results.length) return 0;
  for (const u of results) if (!u.readyAt) await env.FILES.resumeMultipartUpload(u.key, u.up).abort().catch(() => {});
  await env.FILES.delete(results.map((u) => u.key));
  await env.DB.prepare("DELETE FROM uploads WHERE status = 'deleting' AND id IN (SELECT value FROM json_each(?1))").bind(JSON.stringify(results.map((u) => u.id))).run();
  return results.length;
}

/** Roz (worker.ts ka cron): 3 din purane adhoore uploads, jinme ek din se kuch nahi aaya. Poori files ko haath nahi. */
export async function cleanupUploads(env: Env) {
  await env.DB.prepare(
    `UPDATE uploads AS u SET status = 'deleting'
     WHERE status = 'uploading' AND created_at < datetime('now', '-3 days')
       AND NOT EXISTS (SELECT 1 FROM upload_parts p WHERE p.upload_id = u.id AND p.created_at > datetime('now', '-1 day')) AND ${UNUSED}`,
  ).run();
  return purgeUploads(env);
}

/* ---------------- File dekhna / sunna (approval, My uploads) ---------------- */

/** Ek file, ya ek separate-clips pack (tab link ke saath ?n=clip number) */
type FileTicket = { key: string } | { pack: number };
const FILE_MS = 6 * 60 * 60_000;
export const signFile = (env: Env, t: FileTicket) => sign(env, "file", { ...t, exp: Date.now() + FILE_MS });

// Type hum tay karte hain, uploader nahi: browser kabhi bhi ise page (HTML) samajh ke na chalaye
const contentTypes: Record<string, string> = {
  mp4: "video/mp4",
  mov: "video/mp4",
  mkv: "video/x-matroska",
  webm: "video/webm",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  flac: "audio/flac",
  m4a: "audio/mp4",
  ogg: "audio/ogg",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
};

/**
 * Private file browser tak. Link sirf unhe milta hai jo page khol sakte hain, aur kuch ghante mein khatam.
 * Range: video beech se chal sake, 5 GB poora na utre.
 */
export async function handleFile(req: Request, env: Env): Promise<Response> {
  const params = new URL(req.url).searchParams;
  const t = await readTicket<FileTicket & { exp: number }>(env, params.get("t"), "file");
  if (!t) return new Response("This link has expired. Reload the page.", { status: 403 });
  const key =
    "key" in t
      ? t.key
      : (await env.DB.prepare("SELECT file_key AS key FROM pack_clips WHERE pack_id = ?1 AND number = ?2").bind(t.pack, Number(params.get("n")) || 0).first<{ key: string }>())?.key;
  if (!key) return new Response("File not found.", { status: 404 });
  const name = params.has("dl") ? `l4-${"pack" in t ? `${t.pack}-${Number(params.get("n"))}` : "file"}` : null;
  return serveKey(req, env, key, { cache: "private, max-age=3600", download: name });
}

/**
 * Site ke player ke liye: published music / SFX / voice line ka audio (?id=<resource id>). Sunna sabke liye khula
 * (login nahi); download apne page se, count ke saath (Phase 5). Edge pe ek din cache.
 */
export async function handleKitAudio(req: Request, env: Env): Promise<Response> {
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return new Response("File not found.", { status: 404 });
  const row = await env.DB.prepare(
    `SELECT file_key AS key FROM resources
     WHERE id = ?1 AND status = 'published' AND deleted_at IS NULL AND host = 'r2' AND kind IN ('music', 'sfx', 'voice-line')`,
  )
    .bind(id)
    .first<{ key: string }>();
  if (!row || !/\.(mp3|wav|flac|m4a|ogg)$/.test(row.key)) return new Response("File not found.", { status: 404 });
  return serveKey(req, env, row.key, { cache: "public, max-age=86400", download: null });
}

/**
 * Site ki gallery ke liye: published GIF / overlay video ki asli file (?id=<resource id>). Upload pe browser jo WebP sizes
 * banata hai woh sirf pehla frame hota hai, isliye chalti GIF yahin se. Sirf GIF: baaki pictures ki asli file download se hi.
 */
export async function handleKitPicture(req: Request, env: Env): Promise<Response> {
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return new Response("File not found.", { status: 404 });
  const row = await env.DB.prepare(
    `SELECT file_key AS key FROM resources
     WHERE id = ?1 AND status = 'published' AND deleted_at IS NULL AND host = 'r2' AND kind IN ('picture', 'overlay')`,
  )
    .bind(id)
    .first<{ key: string }>();
  // Overlay ka video popup mein chalta hai (tap ke baad), baaki pictures sirf download se
  if (!row || !/\.(gif|mp4|webm|mov)$/i.test(row.key)) return new Response("File not found.", { status: 404 });
  return serveKey(req, env, row.key, { cache: "public, max-age=86400", download: null });
}

/**
 * Sponsor ka video (?k=site|gateway&id=). Sirf chalu sponsor ka; band / delete hua toh 404. Edge pe ek din cache:
 * URL mein `v` (file key ka hissa) hai, isliye naya video = naya URL.
 */
export async function handlePromoVideo(req: Request, env: Env): Promise<Response> {
  const params = new URL(req.url).searchParams;
  const id = Number(params.get("id"));
  const table = params.get("k") === "gateway" ? "gateway_sponsors" : params.get("k") === "site" ? "site_promos" : null;
  if (!table || !Number.isInteger(id) || id <= 0) return new Response("File not found.", { status: 404 });
  const row = await env.DB.prepare(`SELECT video_key AS key FROM ${table} WHERE id = ?1 AND enabled = 1 AND video_key IS NOT NULL`)
    .bind(id)
    .first<{ key: string }>();
  if (!row || !/\.(mp4|webm)$/.test(row.key)) return new Response("File not found.", { status: 404 });
  return serveKey(req, env, row.key, { cache: "public, max-age=86400", download: null });
}

/**
 * Request ka Range: null = poori file, "bad" = 416, warna kahan se kahan tak. If-Range alag ho (file badal gayi) toh
 * poori file. Tooti download isi se wahin se aage badhti hai.
 */
export function wantedRange(req: Request, size: number, etag: string): { from: number; to: number } | "bad" | null {
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (!m || (!m[1] && !m[2])) return null;
  const same = req.headers.get("if-range");
  if (same && same !== etag) return null;
  // "bytes=-500" = aakhri 500
  const from = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const to = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  return from >= size || from > to ? "bad" : { from, to };
}

/** R2 ki file Range ke saath (beech se chalana, poori file na utre) */
export async function serveKey(req: Request, env: Pick<Env, "FILES">, key: string, opts: { cache: string; download: string | null }): Promise<Response> {
  const head = await env.FILES.head(key);
  if (!head) return new Response("File not found.", { status: 404 });

  const ext = key.split(".").pop()!;
  const headers = new Headers({
    "content-type": contentTypes[ext] ?? "application/octet-stream",
    "x-content-type-options": "nosniff",
    "content-security-policy": "default-src 'none'; media-src 'self'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
    "cache-control": opts.cache,
    "accept-ranges": "bytes",
    etag: head.httpEtag,
  });
  if (opts.download) headers.set("content-disposition", attachment(`${opts.download}.${ext}`));

  const size = head.size;
  const range = wantedRange(req, size, head.httpEtag);
  if (range === "bad") return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
  if (!range) {
    const file = await env.FILES.get(key);
    if (!file) return new Response("File not found.", { status: 404 });
    headers.set("content-length", String(size));
    return new Response(file.body, { headers });
  }
  const { from, to } = range;
  const file = await env.FILES.get(key, { range: { offset: from, length: to - from + 1 } });
  if (!file) return new Response("File not found.", { status: 404 });
  headers.set("content-length", String(to - from + 1));
  headers.set("content-range", `bytes ${from}-${to}/${size}`);
  return new Response(file.body, { status: 206, headers });
}


/** "Save as" ka naam: ASCII wala sab browsers ke liye, filename* mein asli (UTF-8, jaise naam mein emoji / Hindi) */
export function attachment(name: string) {
  const plain = name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "");
  return `attachment; filename="${plain}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}
