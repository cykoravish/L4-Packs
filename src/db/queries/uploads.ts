import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { ActionError, type Actor } from "@/lib/guard";
import { can, isOwner } from "@/lib/permissions";
import { purgeUploads, removeUpload, signTicket, UNUSED } from "@/lib/upload-core";
import {
  allKinds,
  canUploadKind,
  defaultLimits,
  extensionOf,
  isUploadKind,
  MAX_START,
  partCount,
  uploadKinds,
  type StartFile,
  type StartResult,
  type StorageLimits,
  type UnfinishedUpload,
  type UploadKind,
} from "@/lib/upload-rules";
import { countOf, formatAgo, formatSize } from "@/lib/utils";
import { getDb } from "../d1";
import { parseDbTime } from "../types";
import { auditAfterChange } from "./audit";

const invalid = (message: string) => new ActionError("invalid", message);
const getEnv = async () => (await getCloudflareContext({ async: true })).env;

function mustUpload(actor: Actor, kind: unknown): UploadKind {
  if (!isUploadKind(kind)) throw invalid("Invalid upload type.");
  if (!canUploadKind(actor, kind)) throw new ActionError("forbidden", "You don't have permission to upload this.");
  return kind;
}

/* ---------------- Limits (owner) ---------------- */

export async function getStorageLimits(): Promise<StorageLimits> {
  const db = await getDb();
  const row = await db.prepare("SELECT value FROM settings WHERE key = 'storage'").first<{ value: string }>();
  if (!row) return defaultLimits;
  const saved = JSON.parse(row.value) as StorageLimits;
  // Baad mein naya kind jude toh uska default chale
  return { totalMb: saved.totalMb, maxMb: { ...defaultLimits.maxMb, ...saved.maxMb } };
}

export async function saveStorageLimits(actor: Actor, raw: StorageLimits) {
  if (!isOwner(actor)) throw new ActionError("forbidden", "Only the owner can change this.");
  const whole = (v: unknown, name: string, max: number) => {
    const n = Number(v);
    if (!Number.isInteger(n) || n < 1 || n > max) throw invalid(`Check the limit for ${name}.`);
    return n;
  };
  const next: StorageLimits = {
    totalMb: whole(raw?.totalMb, "total storage", 10_000_000),
    // 80 GB: 8 MB × 10,000 tukde, R2 ki apni had
    maxMb: Object.fromEntries(allKinds.map((k) => [k, whole(raw?.maxMb?.[k], uploadKinds[k].label.toLowerCase(), 80_000)])) as StorageLimits["maxMb"],
  };
  const db = await getDb();
  await db.batch([
    db
      .prepare(
        `INSERT INTO settings (key, value) VALUES ('storage', ?1)
         ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP WHERE value <> excluded.value`,
      )
      .bind(JSON.stringify(next)),
    auditAfterChange(db, actor, {
      action: "settings.storage",
      targetType: "settings",
      targetId: "storage",
      targetLabel: "Storage limits",
      details: { total: formatSize(next.totalMb * 1e6) },
    }),
  ]);
}

/* ---------------- Upload ---------------- */

function cleanFile(f: StartFile): StartFile {
  const name = typeof f?.name === "string" ? f.name.trim().slice(0, 200) : "";
  const size = Number(f?.size);
  if (!name || !Number.isSafeInteger(size) || size < 0) throw invalid("Invalid file.");
  return { name, size, lastModified: Math.max(0, Math.trunc(Number(f.lastModified)) || 0) };
}
const fingerprint = (f: StartFile) => `${f.name}|${f.size}|${f.lastModified}`;

/**
 * Har file ka token + jo tukde pehle se aa chuke hain. Wahi file (naam + size + date) ka adhoora upload ho toh naya
 * nahi banta: resume, token renew aur retry teeno isi ek raaste se hote hain.
 */
export async function startUploads(actor: Actor, rawKind: unknown, rawFiles: unknown): Promise<StartResult[]> {
  const kind = mustUpload(actor, rawKind);
  if (!Array.isArray(rawFiles) || !rawFiles.length || rawFiles.length > MAX_START) throw invalid("Invalid files.");
  // Separate clips ek hi pack ki files hain; baaki sab mein ek file = ek upload
  if (rawFiles.length > 1 && kind !== "clip" && !can(actor, "upload.bulk")) throw new ActionError("forbidden", "You don't have permission to upload in bulk. Add one file at a time.");
  const files = rawFiles.map(cleanFile);
  const env = await getEnv();

  const [limits, used, mine] = await Promise.all([
    getStorageLimits(),
    env.DB.prepare("SELECT coalesce(sum(size_bytes), 0) AS n FROM uploads").first<{ n: number }>(),
    env.DB.prepare(
      `SELECT id, name, size_bytes AS size, last_modified AS lastModified, file_key AS key, r2_upload_id AS up, status,
              (SELECT json_group_array(part) FROM upload_parts p WHERE p.upload_id = u.id) AS parts
       FROM uploads AS u WHERE user_id = ?1 AND kind = ?2 AND status IN ('uploading', 'ready') AND ${UNUSED}
         AND name IN (SELECT value FROM json_each(?3))`,
    )
      .bind(actor.id, kind, JSON.stringify(files.map((f) => f.name)))
      .all<StartFile & { id: string; key: string; up: string; status: string; parts: string }>(),
  ]);
  const known = new Map(mine.results.map((u) => [fingerprint(u), u]));
  const { types } = uploadKinds[kind];
  const maxMb = limits.maxMb[kind];
  // Do log ek hi second mein shuru karein toh thoda upar ja sakta hai: 9 GB default mein uski jagah hai
  let room = limits.totalMb * 1e6 - (used?.n ?? 0);

  const inserts: D1PreparedStatement[] = [];
  const result = await Promise.all(
    files.map(async (f): Promise<StartResult> => {
      const old = known.get(fingerprint(f));
      if (old)
        return {
          id: old.id,
          token: await signTicket(env, { id: old.id, key: old.key, up: old.up, size: old.size }),
          parts: JSON.parse(old.parts),
          ready: old.status === "ready",
        };
      const ext = extensionOf(f.name);
      if (!types.includes(ext)) return { message: `This file type isn't supported. Use ${types.map((t) => t.toUpperCase()).join(", ")}.` };
      if (!f.size) return { message: "This file is empty." };
      if (f.size > maxMb * 1e6) return { message: `This file is too big. The limit is ${formatSize(maxMb * 1e6)}.` };
      if (f.size > room)
        return { message: isOwner(actor) ? "Not enough storage left. Raise the limit or delete files in Storage." : "Storage is full. Ask the owner to make room." };
      room -= f.size;
      const id = crypto.randomUUID();
      // Asli naam download ke waqt lagega; key mein sirf id, taaki naam ka koi character gadbad na kare
      const key = `${kind}/${id}.${ext}`;
      const { uploadId } = await env.FILES.createMultipartUpload(key);
      inserts.push(
        env.DB.prepare("INSERT INTO uploads (id, user_id, kind, name, size_bytes, last_modified, file_key, r2_upload_id) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)").bind(
          id,
          actor.id,
          kind,
          f.name,
          f.size,
          f.lastModified,
          key,
          uploadId,
        ),
      );
      return { id, token: await signTicket(env, { id, key, up: uploadId, size: f.size }), parts: [], ready: false };
    }),
  );
  if (inserts.length) await env.DB.batch(inserts);
  return result;
}

/** Apna adhoora upload / abhi tak kahin na lagi file hatao */
export async function cancelUpload(actor: Actor, id: string) {
  const env = await getEnv();
  const own = await env.DB.prepare("SELECT 1 AS n FROM uploads WHERE id = ?1 AND user_id = ?2").bind(id, actor.id).first();
  if (own) await removeUpload(env, id);
}

export async function unfinishedUploads(actor: Actor, rawKind: unknown): Promise<UnfinishedUpload[]> {
  const kind = mustUpload(actor, rawKind);
  const db = await getDb();
  const { results } = await db
    .prepare(
      `SELECT id, name, size_bytes AS size, (SELECT count(*) FROM upload_parts p WHERE p.upload_id = u.id) AS parts
       FROM uploads AS u WHERE user_id = ?1 AND kind = ?2 AND status = 'uploading' ORDER BY created_at DESC LIMIT 50`,
    )
    .bind(actor.id, kind)
    .all<{ id: string; name: string; size: number; parts: number }>();
  return results.map(({ parts, ...u }) => ({ ...u, percent: Math.floor((parts / partCount(u.size)) * 100) }));
}

/* ---------------- Storage page (owner) ---------------- */

export async function storageUsage() {
  const db = await getDb();
  const [{ results }, limits] = await Promise.all([
    db
      .prepare("SELECT kind, count(*) AS files, sum(size_bytes) AS bytes FROM uploads GROUP BY kind")
      .all<{ kind: UploadKind; files: number; bytes: number }>(),
    getStorageLimits(),
  ]);
  const used = results.reduce((n, r) => n + r.bytes, 0);
  return { limits, used, total: limits.totalMb * 1e6, kinds: results };
}

export const STORAGE_LIST = 200;
/**
 * Abhi kaam mein (client, 30 Dec: chalta hua upload kabhi delete na ho). Ya toh khud pichhle ghante mein hili, ya usi bande ki usi
 * type ki koi file hili aur yeh 24 ghante se nayi hai: bade bulk upload mein pehli file ghanton pehle poori ho chuki hoti hai, form
 * phir bhi khula hota hai. `u` = uploads.
 */
const MOVED = (x: string) => `max(${x}.created_at, coalesce(${x}.ready_at, ''), coalesce((SELECT max(p.created_at) FROM upload_parts p WHERE p.upload_id = ${x}.id), ''))`;
// Andar wali list ek hi baar banti hai (IN). EXISTS har file ke liye dobara chalti thi: 2,600 files pe 10 second
const BUSY = `(u.status <> 'deleting' AND (${MOVED("u")} > datetime('now', '-1 hour') OR (u.created_at > datetime('now', '-1 day')
  AND coalesce(u.user_id || ' ' || u.kind, '') IN (SELECT o.user_id || ' ' || o.kind FROM uploads o WHERE o.user_id IS NOT NULL AND ${MOVED("o")} > datetime('now', '-1 hour')))))`;
export type StoredFile = { /** Abhi upload ho rahi hai ya khule form mein hai */ busy: boolean; id: string; name: string; kind: UploadKind; size: number; status: string; parts: number; when: string; by: string | null };

/** Kitni hain, kitni abhi delete ho sakti hain aur unka size. `until`: ginti kab tak ki files ki hai */
export type LooseTotals = { count: number; free: number; bytes: number; until: string };
const LOOSE = `FROM uploads AS u WHERE u.status <> 'deleting' AND ${UNUSED}`;
const freeTotals = (db: D1Database, until: string | null) =>
  db
    .prepare(
      `SELECT count(*) AS count, coalesce(sum(1 - busy), 0) AS free, coalesce(sum(CASE WHEN busy THEN 0 ELSE size END), 0) AS bytes, coalesce(?1, CURRENT_TIMESTAMP) AS until
       FROM (SELECT u.size_bytes AS size, ${BUSY} AS busy ${LOOSE} AND u.created_at <= coalesce(?1, CURRENT_TIMESTAMP))`,
    )
    .bind(until);

/** Jo files kisi pack / resource mein nahi lagi: adhoori aur poori dono. List mein sabse nayi, ginti sab ki */
export async function looseFiles(): Promise<{ files: StoredFile[]; totals: LooseTotals }> {
  const db = await getDb();
  const [list, sums] = await db.batch([
    db
    .prepare(
      `SELECT u.id, u.name, u.kind, u.size_bytes AS size, u.status, u.created_at AS createdAt, us.name AS by, ${BUSY} AS busy,
              (SELECT count(*) FROM upload_parts p WHERE p.upload_id = u.id) AS parts
       FROM uploads AS u LEFT JOIN users us ON us.id = u.user_id
       WHERE u.status <> 'deleting' AND ${UNUSED} ORDER BY u.created_at DESC, u.id LIMIT ?1`,
      )
      .bind(STORAGE_LIST),
    freeTotals(db, null),
  ]);
  return {
    files: (list.results as (Omit<StoredFile, "when" | "busy"> & { createdAt: string; busy: number })[]).map(({ createdAt, busy, ...f }): StoredFile => ({ ...f, busy: busy === 1, when: formatAgo(Date.now() - parseDbTime(createdAt).getTime()) })),
    totals: sums.results[0] as LooseTotals,
  };
}

/**
 * Chuni hui files hamesha ke liye (client, 30 Dec: kai ek saath), ya woh saari jo page kholte waqt gini gayi thi. Lagi hui (UNUSED) ya abhi upload ho rahi (BUSY) file yahin SQL mein
 * ruk jaati hai, chahe page purana ho. "deleting" ke baad koi form use laga nahi sakta (sab status 'ready' maangte hain).
 */
export type LoosePick = { ids: string[] } | { until: string; free: number };
export async function deleteLooseFiles(actor: Actor, raw: LoosePick): Promise<string> {
  if (!isOwner(actor)) throw new ActionError("forbidden", "Only the owner can delete files.");
  const env = await getEnv();
  let which: string;
  let value: string;
  let left = 0;
  if (raw && "until" in raw) {
    // Sab: sirf page khulne tak ki files, aur kabhi us ginti se zyada nahi jo confirm mein dikhi thi
    if (!/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(String(raw.until))) throw invalid("Invalid request.");
    const now = await freeTotals(env.DB, raw.until).first<LooseTotals>();
    if (!now!.free) throw invalid("These files are already deleted.");
    if (now!.free > Number(raw.free)) throw invalid("The list has changed in the meantime. Reload the page and check it again.");
    which = "u.created_at <= ?1 AND u.status <> 'deleting'";
    value = raw.until;
  } else {
    if (!Array.isArray(raw?.ids) || !raw.ids.length || raw.ids.length > STORAGE_LIST) throw invalid("Select the files first.");
    which = "u.id IN (SELECT value FROM json_each(?1)) AND u.status <> 'deleting'";
    value = JSON.stringify([...new Set(raw.ids.map(String))]);
  }
  const { results: gone } = await env.DB.prepare(`UPDATE uploads AS u SET status = 'deleting' WHERE ${which} AND NOT ${BUSY} AND ${UNUSED} RETURNING id, name, size_bytes AS size`)
    .bind(value)
    .all<{ id: string; name: string; size: number }>();
  if ("ids" in raw) left = (await env.DB.prepare(`SELECT count(*) AS n FROM uploads u WHERE ${which}`).bind(value).first<{ n: number }>())!.n;
  if (!gone.length) throw invalid(left ? "These files are in use or still being uploaded, so they stay. Reload the page." : "These files are already deleted.");
  const size = formatSize(gone.reduce((n, f) => n + f.size, 0));
  await env.DB.prepare("INSERT INTO audit_log (actor_id, actor_name, action, target_type, target_id, target_label, details) VALUES (?1, ?2, 'file.delete', 'file', ?3, ?4, ?5)")
    .bind(actor.id, actor.name, gone.length === 1 ? gone[0].id : "many", gone.length > 1 ? `${gone[0].name} and ${gone.length - 1} more` : gone[0].name, JSON.stringify({ count: gone.length, size }))
    .run();
  // R2 se hatana, 500 ek baar mein. Fail ho toh roz ka cleanup poora karta hai, row "deleting" hi rehti hai
  try {
    for (let i = 0; i < 10 && (await purgeUploads(env)) === 500; i++);
  } catch (e) {
    console.error("[storage] purge", e);
  }
  return `${gone.length === 1 ? "1 file" : `${gone.length.toLocaleString("en-US")} files`} deleted, ${size} freed${left ? `. ${countOf(left, "file")} in use, so kept` : ""}`;
}
