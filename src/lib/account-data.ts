import type { Pack } from "./catalog";

/**
 * Account pages ka data (Phase 5): `/api/account/downloads` se, logged-in member ka hi. History = download_events
 * (pichle 30 din), saved = saved_packs. Pages static rehte hain, data browser mein aata hai.
 */
export type DownloadKind = "video" | "full-zip" | "clips" | "link" | "kit";

export type DownloadEntry = {
  id: number;
  kind: DownloadKind;
  /** ISO (UTC) */
  at: string;
  /** Pack (site pe abhi bhi ho toh). Hata diya gaya ho toh null + `removed` */
  pack: Pack | null;
  /** kind "clips": kaunse clip numbers ("Again" wahi kholta hai) */
  clips?: number[];
  /** Kit file: naam + kahan milti hai */
  kit?: { title: string; kind: string; href: string };
  removed: boolean;
};

export type AccountData = { history: DownloadEntry[]; saved: Pack[] };

export const hoursSince = (iso: string) => Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 3_600_000));

export const ageLabel = (hours: number) =>
  hours < 1 ? "just now" : hours < 24 ? `${hours}h ago` : hours < 48 ? "yesterday" : `${Math.floor(hours / 24)}d ago`;
