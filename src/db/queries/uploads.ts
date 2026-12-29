import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { ActionError, type Actor } from "@/lib/guard";
import { can, isOwner } from "@/lib/permissions";
import { removeUpload, signTicket, UNUSED } from "@/lib/upload-core";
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
import { formatAgo, formatSize } from "@/lib/utils";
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

export const STORAGE_LIST = 100;
export type StoredFile = { id: string; name: string; kind: UploadKind; size: number; status: string; parts: number; when: string; by: string | null };

/** Jo files kisi pack / resource mein nahi lagi: adhoori aur poori dono */
export async function looseFiles() {
  const db = await getDb();
  const { results } = await db
    .prepare(
      `SELECT u.id, u.name, u.kind, u.size_bytes AS size, u.status, u.created_at AS createdAt, us.name AS by,
              (SELECT count(*) FROM upload_parts p WHERE p.upload_id = u.id) AS parts
       FROM uploads AS u LEFT JOIN users us ON us.id = u.user_id
       WHERE ${UNUSED} ORDER BY u.created_at DESC LIMIT ?1`,
    )
    .bind(STORAGE_LIST)
    .all<Omit<StoredFile, "when"> & { createdAt: string }>();
  return results.map(({ createdAt, ...f }): StoredFile => ({ ...f, when: formatAgo(Date.now() - parseDbTime(createdAt).getTime()) }));
}

export async function deleteLooseFile(actor: Actor, id: string) {
  if (!isOwner(actor)) throw new ActionError("forbidden", "Only the owner can delete files.");
  const env = await getEnv();
  const file = await env.DB.prepare("SELECT name, size_bytes AS size FROM uploads WHERE id = ?1").bind(String(id)).first<{ name: string; size: number }>();
  if (!file) return; // pehle hi hat chuki
  if (!(await removeUpload(env, String(id)))) throw invalid("This file is in use, so it can't be deleted.");
  // R2 wala kaam batch mein nahi aa sakta, isliye record alag se
  await env.DB.prepare(
    "INSERT INTO audit_log (actor_id, actor_name, action, target_type, target_id, target_label, details) VALUES (?1, ?2, 'file.delete', 'file', ?3, ?4, ?5)",
  )
    .bind(actor.id, actor.name, String(id), file.name, JSON.stringify({ size: formatSize(file.size) }))
    .run();
}
