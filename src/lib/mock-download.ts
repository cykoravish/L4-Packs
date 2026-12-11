/**
 * Download flow ki settings (client spec §6, docs/pack-system-spec.md). Phase D mein ye admin panel se
 * aayengi (gateway on/off, countdown, free limit); abhi mock.
 * Free limit ka period (din / mahina / total) client ne abhi tay nahi kiya, isliye `freePeriod` null.
 */
export const downloadSettings = {
  /** Admin ka switch: band ho toh seedha download (countdown nahi) */
  gatewayEnabled: true,
  /** Sponsor kitni der dikhe (seconds) */
  countdownSeconds: 8,
  freeLimit: 5,
  freePeriod: null as "day" | "month" | null,
};

/** Logged-in user ne kitne free downloads use kiye (mock; asli count `downloads` table se) */
export const mockUsedDownloads = 2;
