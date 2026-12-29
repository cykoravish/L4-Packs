/**
 * Cloudflare plan mein kitna shaamil hai aur uska hisaab (roadmap Phase 7: "usage + cost monitoring, warning before anything
 * would cost money"). Browser aur server dono ke liye; data db/queries/cloudflare.ts laata hai.
 * Client ne Workers Paid 28 Dec 2026 ko liya. Numbers Cloudflare docs se (29 Dec 2026). Plan badle toh yahin badlo.
 */

/** L4Packs ka Cloudflare account (client ka). Analytics + DB backup ki API calls isi ke naam pe. */
export const CF_ACCOUNT_ID = "18c669a9f0c3796db6d5c5e26f1cbfa9";

export type UsageKey = "requests" | "cpu" | "rowsRead" | "rowsWritten" | "d1Storage" | "r2Storage" | "r2ClassA" | "r2ClassB";

/** `per`: mahine ka (UTC, 1 tareekh se) ya abhi ka kul. `limit` = plan mein shaamil; uske upar site band nahi hoti, Cloudflare bill karta hai */
export const planLimits: Record<UsageKey, { label: string; limit: number; per: "month" | "total"; unit?: "bytes" | "ms"; /** Shaamil se upar ka daam (USD), `limit` wali unit mein ek ka */ price: number; note: string }> = {
  requests: { label: "Worker requests", limit: 10_000_000, per: "month", price: 0.3 / 1e6, note: "Every page and API call. Above it: $0.30 per million." },
  cpu: { label: "Computer time (CPU)", limit: 30_000_000, per: "month", unit: "ms", price: 0.02 / 1e6, note: "Time spent building pages and answering requests. Above it: $0.02 per million milliseconds (about 17 minutes)." },
  rowsRead: { label: "Database rows read", limit: 25_000_000_000, per: "month", price: 0.001 / 1e6, note: "Rows D1 reads for pages and the admin panel. Above it: $0.001 per million." },
  rowsWritten: { label: "Database rows written", limit: 50_000_000, per: "month", price: 1 / 1e6, note: "Downloads, views, uploads and admin changes. Above it: $1 per million." },
  d1Storage: { label: "Database size", limit: 5_000_000_000, per: "total", unit: "bytes", price: 0.75 / 1e9, note: "All D1 databases together. Above it: $0.75 per GB a month." },
  r2Storage: { label: "File storage (R2)", limit: 10_000_000_000, per: "total", unit: "bytes", price: 0.015 / 1e9, note: "Packs, kit files, images and the page cache. The paid plan doesn't raise this: above 10 GB R2 bills about $0.015 per GB a month." },
  r2ClassA: { label: "R2 writes (Class A)", limit: 1_000_000, per: "month", price: 4.5 / 1e6, note: "Uploads and file lists. Above it: $4.50 per million." },
  r2ClassB: { label: "R2 reads (Class B)", limit: 10_000_000, per: "month", price: 0.36 / 1e6, note: "File reads, downloads and the page cache. Above it: $0.36 per million." },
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

/** Shaamil hisse se upar kitna lagega (USD, is mahine) */
export const overCost = (m: UsageMeter) => Math.max(0, m.used - m.limit) * planLimits[m.key].price;
export const formatUsd = (n: number) => (n < 0.01 ? "less than $0.01" : `about $${n.toFixed(2)}`);
/** Itne se kam ka kharcha chetavni nahi, bas jaankari (10 GB se 0.6 GB upar = 1 cent) */
export const SMALL_COST = 1;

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
    /** Aaj + kal (UTC): purani galtiyan 7 din tak chetavni na dikhayein */
    failedNow: number;
    requests: number;
    /** Milliseconds, l4packs Worker, pichle 7 din ka sabse bura din */
    cpuP50: number;
    cpuP99: number;
    buckets: { name: string; bytes: number; objects: number }[];
  };
};
