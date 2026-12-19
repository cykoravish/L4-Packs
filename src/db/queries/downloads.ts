import "server-only";
import { ActionError, type Actor } from "@/lib/guard";
import { isOwner } from "@/lib/permissions";
import { defaultDownloadSettings, parseDownloadSettings, perPeriod, type DownloadSettings } from "@/lib/download-rules";
import { getDb } from "../d1";
import { auditAfterChange } from "./audit";

/* ---------------- Settings (owner) ---------------- */

/**
 * Cache ke bina, hamesha taaza: admin page + asli download check. Public pages site.ts ka cached
 * getDownloadSettings() padhte hain (catalog tag ke saath; yahan se site.ts import karna circular ho jaata).
 */
export async function getDownloadSettingsFresh(): Promise<DownloadSettings> {
  const db = await getDb();
  const row = await db.prepare("SELECT value FROM settings WHERE key = 'downloads'").first<{ value: string }>();
  if (!row) return defaultDownloadSettings;
  // Baad mein naya field jude toh purani saved value ke saath uska default chale
  return parseDownloadSettings({ ...defaultDownloadSettings, ...JSON.parse(row.value) }) ?? defaultDownloadSettings;
}

export async function saveDownloadSettings(actor: Actor, raw: unknown) {
  if (!isOwner(actor)) throw new ActionError("forbidden", "Only the owner can change this.");
  const next = parseDownloadSettings(raw);
  if (!next) throw new ActionError("invalid", "Check the values and try again.");
  const db = await getDb();
  await db.batch([
    db
      .prepare(
        `INSERT INTO settings (key, value) VALUES ('downloads', ?1)
         ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP WHERE value <> excluded.value`,
      )
      .bind(JSON.stringify(next)),
    auditAfterChange(db, actor, {
      action: "settings.downloads",
      targetType: "settings",
      targetId: "downloads",
      targetLabel: "Download settings",
      details: {
        gateway: next.gatewayEnabled ? `on (${next.countdownSeconds}s)` : "off",
        free: `${next.freeLimit} free downloads ${perPeriod[next.freePeriod]}`,
      },
    }),
  ]);
}
