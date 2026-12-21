import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { ActionError, type Actor } from "@/lib/guard";
import { isOwner } from "@/lib/permissions";
import { BACKUP_PREFIX, backupReady, BackupError, listBackups, runBackup, STALE_HOURS, type BackupFile } from "@/lib/db-backup";
import { formatAgo, formatSize } from "@/lib/utils";

// Admin ka Backups page (owner only). Asli kaam lib/db-backup.ts mein (cron bhi wahi chalata hai).
// Backup file mein poora DB hai (members ke naam, sessions), isliye download = owner + 30 min purana login nahi.

const getEnv = async () => (await getCloudflareContext({ async: true })).env as CloudflareEnv & { CF_D1_TOKEN?: string; D1_DATABASE_ID?: string };

export type BackupOverview = { ready: boolean; files: BackupFile[]; total: number; latest: BackupFile | null; ago: string | null; stale: boolean };

export async function getBackups(): Promise<BackupOverview> {
  const env = await getEnv();
  const files = await listBackups(env.FILES);
  const latest = files[0] ?? null;
  return {
    ready: backupReady(env),
    files,
    total: files.reduce((n, f) => n + f.size, 0),
    latest,
    ago: latest ? formatAgo(Date.now() - Date.parse(latest.at)) : null,
    stale: !latest || Date.now() - Date.parse(latest.at) > STALE_HOURS * 3_600_000,
  };
}

/** Overview ki chetavni ke liye: aakhri backup kab bana (sirf ek R2 list) */
export async function backupHealth(): Promise<{ ready: boolean; stale: boolean; latest: string | null }> {
  const { ready, stale, latest } = await getBackups();
  return { ready, stale, latest: latest?.at ?? null };
}

function audit(env: CloudflareEnv, actor: Actor, action: "backup.create" | "backup.download", file: BackupFile | { key: string; size: number }) {
  return env.DB.prepare(
    "INSERT INTO audit_log (actor_id, actor_name, action, target_type, target_id, target_label, details) VALUES (?1, ?2, ?3, 'backup', ?4, ?5, ?6)",
  )
    .bind(actor.id, actor.name, action, file.key, file.key.slice(BACKUP_PREFIX.length), JSON.stringify({ size: formatSize(file.size) }))
    .run();
}

export async function backupNow(actor: Actor): Promise<BackupFile> {
  if (!isOwner(actor)) throw new ActionError("forbidden", "Only the owner can make backups.");
  const env = await getEnv();
  if (!backupReady(env)) throw new ActionError("invalid", "Backups aren't connected yet (the CF_D1_TOKEN secret is missing).");
  try {
    const file = await runBackup(env, { trigger: "manual", by: actor.name });
    await audit(env, actor, "backup.create", file);
    return file;
  } catch (e) {
    if (e instanceof BackupError) throw new ActionError("invalid", "Cloudflare couldn't make the backup. Try again in a minute.");
    throw e;
  }
}

/** Download route ke liye: file + audit. Key sirf `backups/db/` ke andar ki chalti hai. */
export async function openBackup(actor: Actor, name: string): Promise<R2ObjectBody | null> {
  if (!isOwner(actor)) throw new ActionError("forbidden", "Only the owner can download backups.");
  if (!/^[0-9TZ-]+\.sql$/.test(name)) return null;
  const env = await getEnv();
  const obj = await env.FILES.get(BACKUP_PREFIX + name);
  if (!obj) return null;
  await audit(env, actor, "backup.download", { key: obj.key, size: obj.size });
  return obj;
}
