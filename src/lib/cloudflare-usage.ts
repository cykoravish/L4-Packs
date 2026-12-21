/**
 * Cloudflare ke free plan ki hadein aur unka hisaab (roadmap Phase 7: "usage + cost monitoring, warning before anything
 * would cost money"). Browser aur server dono ke liye; data db/queries/cloudflare.ts laata hai.
 * Hadein Cloudflare ke free plan ki hain (Dec 2026). Plan badle toh yahin badlo.
 */

/** L4Packs ka Cloudflare account (client ka). Analytics + DB backup ki API calls isi ke naam pe. */
export const CF_ACCOUNT_ID = "18c669a9f0c3796db6d5c5e26f1cbfa9";

export type UsageKey = "requests" | "rowsRead" | "rowsWritten" | "d1Storage" | "r2Storage" | "r2ClassA" | "r2ClassB";

/** `per`: kis waqt mein yeh had (Cloudflare din UTC mein ginta hai, mahina bhi) */
export const freeLimits: Record<UsageKey, { label: string; limit: number; per: "day" | "month" | "total"; bytes?: boolean; note: string }> = {
  requests: { label: "Worker requests", limit: 100_000, per: "day", note: "Every page, image request to the site and API call. Over the limit the site stops answering until 00:00 UTC." },
  rowsRead: { label: "Database rows read", limit: 5_000_000, per: "day", note: "Rows D1 reads for pages and the admin panel." },
  rowsWritten: { label: "Database rows written", limit: 100_000, per: "day", note: "Downloads, views, uploads and admin changes." },
  d1Storage: { label: "Database size", limit: 5_000_000_000, per: "total", bytes: true, note: "All D1 databases together." },
  r2Storage: { label: "File storage (R2)", limit: 10_000_000_000, per: "total", bytes: true, note: "Packs, kit files, images and the page cache. Above 10 GB R2 bills about $0.015 per GB a month." },
  r2ClassA: { label: "R2 writes (Class A)", limit: 1_000_000, per: "month", note: "Uploads and file lists. Above it: $4.50 per million." },
  r2ClassB: { label: "R2 reads (Class B)", limit: 10_000_000, per: "month", note: "File reads, downloads and the page cache. Above it: $0.36 per million." },
};

/** Free hai (gine nahi jaate): DeleteObject, AbortMultipartUpload … Baaki jo A mein nahi woh B. */
const CLASS_A = new Set([
  "ListBuckets", "PutBucket", "ListObjects", "PutObject", "CopyObject", "CompleteMultipartUpload", "CreateMultipartUpload",
  "ListMultipartUploads", "UploadPart", "UploadPartCopy", "ListParts", "PutBucketEncryption", "PutBucketCors",
  "PutBucketLifecycleConfiguration", "LifecycleStorageTierTransition",
]);
const FREE_OPS = new Set(["DeleteObject", "DeleteBucket", "AbortMultipartUpload", "DeleteObjects"]);
export const r2Class = (action: string): "A" | "B" | null => (FREE_OPS.has(action) ? null : CLASS_A.has(action) ? "A" : "B");

/** 80% pe peela, 100% pe laal (Storage page jaisa) */
export const USAGE_WARN = 0.8;
export type UsageLevel = "ok" | "warn" | "over";
export const usageLevel = (used: number, limit: number): UsageLevel => (used >= limit ? "over" : used >= limit * USAGE_WARN ? "warn" : "ok");

export type UsageMeter = { key: UsageKey; used: number; limit: number; level: UsageLevel };

export type TrafficDay = { date: string; views: number; visits: number };
export type TrafficTop = { name: string; views: number };

export type CloudflareReport = {
  /** Kab padha (ISO), page pe "Updated 12 min ago" */
  at: string;
  traffic: {
    /** Pichle 30 din, admin pages ke bina */
    days: TrafficDay[];
    week: { views: number; visits: number };
    pages: TrafficTop[];
    countries: TrafficTop[];
    referrers: TrafficTop[];
    devices: TrafficTop[];
  };
  usage: {
    meters: UsageMeter[];
    /** Worker ka har din (UTC): requests + kitni CPU had paar karke fail hui */
    days: { date: string; requests: number; failed: number }[];
    /** Pichle 7 din: CPU had (1102) se fail */
    failed: number;
    requests: number;
    /** Milliseconds, l4packs Worker, pichle 7 din ka sabse bura din */
    cpuP50: number;
    cpuP99: number;
    buckets: { name: string; bytes: number; objects: number }[];
  };
};
