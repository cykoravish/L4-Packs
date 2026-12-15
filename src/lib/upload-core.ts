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

// "upload:" — yahi secret login cookies bhi sign karta hai, ek ka signature doosri jagah na chale
const signed = (body: string) => bytes(`upload:${body}`);
const hmacKey = (env: Env, use: "sign" | "verify") =>
  crypto.subtle.importKey("raw", bytes(env.BETTER_AUTH_SECRET), { name: "HMAC", hash: "SHA-256" }, false, [use]);

const TOKEN_MS = 60 * 60_000;
export async function signTicket(env: Env, t: Omit<Ticket, "exp">) {
  const body = b64(bytes(JSON.stringify({ ...t, exp: Date.now() + TOKEN_MS } satisfies Ticket)));
  return `${body}.${b64(new Uint8Array(await crypto.subtle.sign("HMAC", await hmacKey(env, "sign"), signed(body))))}`;
}
async function readTicket(env: Env, token: string | null): Promise<Ticket | null> {
  try {
    const [body, sig] = token!.split(".");
    if (!(await crypto.subtle.verify("HMAC", await hmacKey(env, "verify"), unb64(sig), signed(body)))) return null;
    const t = JSON.parse(new TextDecoder().decode(unb64(body))) as Ticket;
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
  AND NOT EXISTS (SELECT 1 FROM resources r WHERE r.file_key = u.file_key)`;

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

/** Roz (worker.ts ka cron): 3 din purane adhoore uploads, jinme ek din se kuch nahi aaya. Poori files ko haath nahi. */
export async function cleanupUploads(env: Env) {
  const { results } = await env.DB.prepare(
    `SELECT id FROM uploads AS u
     WHERE status = 'deleting'
        OR (status = 'uploading' AND created_at < datetime('now', '-3 days')
            AND NOT EXISTS (SELECT 1 FROM upload_parts p WHERE p.upload_id = u.id AND p.created_at > datetime('now', '-1 day')))
     ORDER BY created_at LIMIT 100`,
  ).all<{ id: string }>();
  for (const { id } of results) await removeUpload(env, id).catch((e) => console.error("[upload] cleanup", id, e));
  return results.length;
}

