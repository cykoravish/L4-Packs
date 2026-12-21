// Database ka roz ka backup (Phase 7). worker.ts ka cron aur admin ka "Back up now" dono yahi chalate hain,
// isliye yahan next / server-only import nahi.
//
// Kaise: Cloudflare ka D1 export API poore DB ki .sql file banata hai (schema + saari rows), hum use private
// FILES bucket mein `backups/db/` ke andar rakhte hain. Export ka kaam Cloudflare karta hai, Worker sirf intezaar
// karta hai, isliye free plan ki 10 ms CPU ki had nahi lagti.
// Token: CF_D1_TOKEN (sirf "D1: Edit", L4 account tak). DB id: var D1_DATABASE_ID (wrangler.jsonc).
// Dhyan: export ke 1-2 second DB baaki queries ke liye ruka rehta hai, isliye cron raat 3:30 IST pe.
// Restore ke steps: docs/backup-restore.md

import { CF_ACCOUNT_ID } from "./cloudflare-usage";

export const BACKUP_PREFIX = "backups/db/";
/** Itne din ke saare backups rakhte hain */
export const KEEP_DAYS = 30;
/** Usse purane: har mahine ka pehla backup, itne mahine tak */
export const KEEP_MONTHS = 12;
/** Itne ghante se purana aakhri backup = admin ko chetavni (cron roz chalta hai, thoda margin) */
export const STALE_HOURS = 36;
/** `npm run db:restore-test` ke baad yahan tareekh badlo (admin ke Backups page pe dikhti hai) */
export const RESTORE_TESTED = "21 Dec 2026, every table and row came back";

export type BackupTrigger = "nightly" | "manual";
export type BackupFile = { key: string; size: number; at: string; trigger: BackupTrigger; by: string | null };

type BackupEnv = { FILES: R2Bucket; CF_D1_TOKEN?: string; D1_DATABASE_ID?: string };

type ExportReply = {
  success: boolean;
  errors?: { message: string }[];
  result?: { at_bookmark?: string; status?: "active" | "complete" | "error"; error?: string; result?: { filename?: string; signed_url?: string } };
};

export class BackupError extends Error {}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Token aur DB id dono hain? (admin page "Not connected" dikhata hai) */
export function backupReady(env: Partial<BackupEnv>) {
  return Boolean(env.CF_D1_TOKEN && env.D1_DATABASE_ID);
}

/** Export shuru karo, poora hone tak poochte raho (Cloudflare ka "polling" tareeka), phir .sql R2 mein. */
export async function runBackup(env: BackupEnv, opts: { trigger: BackupTrigger; by?: string | null }): Promise<BackupFile> {
  if (!env.CF_D1_TOKEN || !env.D1_DATABASE_ID) throw new BackupError("The CF_D1_TOKEN secret or D1_DATABASE_ID is missing.");
  const url = `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/d1/database/${env.D1_DATABASE_ID}/export`;
  const headers = { Authorization: `Bearer ${env.CF_D1_TOKEN}`, "content-type": "application/json" };

  let bookmark: string | undefined;
  let signed: string | undefined;
  // ~2 min tak. 21 Dec: 270 KB ka DB 2 second mein ho gaya.
  for (let i = 0; i < 60 && !signed; i++) {
    const res = await fetch(url, { method: "POST", headers, body: JSON.stringify({ output_format: "polling", ...(bookmark && { current_bookmark: bookmark }) }) });
    const reply = (await res.json().catch(() => null)) as ExportReply | null;
    if (!reply?.success) throw new BackupError(`Export failed: ${reply?.errors?.[0]?.message ?? `HTTP ${res.status}`}`);
    const r = reply.result ?? {};
    if (r.status === "error") throw new BackupError(`Export failed: ${r.error ?? "unknown error"}`);
    bookmark = r.at_bookmark ?? bookmark;
    signed = r.status === "complete" ? r.result?.signed_url : undefined;
    if (!signed) await sleep(2000);
  }
  if (!signed) throw new BackupError("Export took too long.");

  const file = await fetch(signed);
  if (!file.ok) throw new BackupError(`Couldn't fetch the export: HTTP ${file.status}`);
  const body = await file.arrayBuffer();
  // Seedhi jaanch: SQLite dump PRAGMA / CREATE se shuru hota hai, khaali ya HTML error page nahi chahiye
  const head = new TextDecoder().decode(body.slice(0, 64));
  if (body.byteLength < 1024 || !/^(PRAGMA|CREATE|BEGIN)/.test(head)) throw new BackupError("The export looks empty or broken.");

  const at = new Date().toISOString();
  const key = `${BACKUP_PREFIX}${at.slice(0, 19).replace(/:/g, "-")}Z.sql`;
  await env.FILES.put(key, body, {
    httpMetadata: { contentType: "application/sql" },
    customMetadata: { trigger: opts.trigger, by: opts.by ?? "", bookmark: bookmark ?? "" },
  });
  return { key, size: body.byteLength, at, trigger: opts.trigger, by: opts.by ?? null };
}

/** Saare backups, naya pehle */
export async function listBackups(bucket: R2Bucket): Promise<BackupFile[]> {
  const out: BackupFile[] = [];
  let cursor: string | undefined;
  do {
    const page = await bucket.list({ prefix: BACKUP_PREFIX, cursor, limit: 1000, include: ["customMetadata"] });
    for (const o of page.objects) {
      const m = o.customMetadata ?? {};
      out.push({ key: o.key, size: o.size, at: o.uploaded.toISOString(), trigger: m.trigger === "manual" ? "manual" : "nightly", by: m.by || null });
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return out.sort((a, b) => b.at.localeCompare(a.at));
}

/**
 * Kaunse backups hatane hain: KEEP_DAYS ke andar sab rakho; usse purane mein har mahine ka sabse pehla,
 * KEEP_MONTHS tak. Sabse naya kabhi nahi hatta (cron kai din fail ho tab bhi ek copy bachi rahe).
 */
export function backupsToDrop(files: BackupFile[], now = Date.now()): string[] {
  const recent = now - KEEP_DAYS * 86_400_000;
  const oldest = now - KEEP_MONTHS * 31 * 86_400_000;
  const firstOfMonth = new Map<string, BackupFile>();
  for (const f of files) {
    const month = f.at.slice(0, 7);
    const seen = firstOfMonth.get(month);
    if (!seen || f.at < seen.at) firstOfMonth.set(month, f);
  }
  const newest = files.reduce<BackupFile | null>((n, f) => (!n || f.at > n.at ? f : n), null);
  return files
    .filter((f) => {
      const t = Date.parse(f.at);
      if (f === newest || t >= recent) return false;
      return !(firstOfMonth.get(f.at.slice(0, 7)) === f && t >= oldest);
    })
    .map((f) => f.key);
}

/** Cron: naya backup, phir purane hatao. Backup fail ho toh kuch nahi hatta. */
export async function nightlyBackup(env: BackupEnv): Promise<{ file: BackupFile | null; dropped: number; skipped?: string }> {
  if (!backupReady(env)) return { file: null, dropped: 0, skipped: "not configured" };
  const file = await runBackup(env, { trigger: "nightly" });
  const drop = backupsToDrop(await listBackups(env.FILES));
  if (drop.length) await env.FILES.delete(drop);
  return { file, dropped: drop.length };
}
