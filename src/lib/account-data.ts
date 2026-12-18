import type { Pack } from "./catalog";

/**
 * Account pages ka data. Download history Phase 5 mein `download_events` se aayegi (user + pack + kya liya + kab),
 * saved packs jab "Save" bane. Tab tak dono khaali: pages apna empty state dikhate hain (nakli data nahi).
 */
export type DownloadKind = "video" | "full-zip" | "clips";

export type DownloadEntry = {
  id: string;
  pack: Pack;
  kind: DownloadKind;
  /** kind "clips": kaunse clip numbers */
  clips?: number[];
  sizeGb: number;
  hoursAgo: number;
};

export const downloadHistory = (): DownloadEntry[] => [];

/** Pack page ka "Save" (dil) yahan aayega */
export const savedPacks = (): Pack[] => [];

export const ageLabel = (hours: number) =>
  hours < 1 ? "just now" : hours < 24 ? `${hours}h ago` : hours < 48 ? "yesterday" : `${Math.floor(hours / 24)}d ago`;
