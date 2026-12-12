/**
 * Download flow ki settings (client spec §6, docs/pack-system-spec.md). Phase D mein ye admin panel se
 * aayengi (gateway on/off, countdown, free limit); abhi mock.
 * Client ne 12 Dec ko tay kiya: 5 free downloads roz (limit + period dono admin se badlenge).
 */
export const downloadSettings = {
  /** Admin ka switch: band ho toh seedha download (countdown nahi) */
  gatewayEnabled: true,
  /** Sponsor kitni der dikhe (seconds) */
  countdownSeconds: 8,
  freeLimit: 5,
  freePeriod: "day" as "day" | "month" | null,
};

/** Logged-in user ne kitne free downloads use kiye (mock; asli count `downloads` table se) */
export const mockUsedDownloads = 2;
