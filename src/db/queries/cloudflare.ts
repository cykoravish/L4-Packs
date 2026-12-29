import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { unstable_cache } from "next/cache";
import { CF_ACCOUNT_ID, planLimits, r2Class, usageLevel, type CloudflareReport, type TrafficTop, type UsageKey } from "@/lib/cloudflare-usage";

// Website traffic (Cloudflare Web Analytics) + Cloudflare ka kharcha / hadein, ek hi GraphQL request mein.
// Token: CF_ANALYTICS_TOKEN, sirf "Account Analytics: Read" (21 Dec, Ravish ke profile ka token, L4 account tak seemit).
// Live: `npx wrangler secret put CF_ANALYTICS_TOKEN`, local: .dev.vars. Launch pe client ka account token isse badlega.
// 15 min cache: admin page baar-baar khule toh bhi Cloudflare ko kam bulate hain (aur woh numbers waise bhi der se aate hain).

const WORKER = "l4packs";
export const CF_TAG = "cf-usage";

const QUERY = `query ($acc: string!, $d30: Date!, $d7: Date!, $d2: Date!, $month: Date!, $monthT: Time!, $recentT: Time!) {
  viewer { accounts(filter: { accountTag: $acc }) {
    traffic: rumPageloadEventsAdaptiveGroups(limit: 40, filter: { date_geq: $d30, requestPath_notlike: "/admin%" }, orderBy: [date_ASC]) { count sum { visits } dimensions { date } }
    pages: rumPageloadEventsAdaptiveGroups(limit: 8, filter: { date_geq: $d7, requestPath_notlike: "/admin%" }, orderBy: [count_DESC]) { count dimensions { requestPath } }
    countries: rumPageloadEventsAdaptiveGroups(limit: 6, filter: { date_geq: $d7, requestPath_notlike: "/admin%" }, orderBy: [count_DESC]) { count dimensions { countryName } }
    referrers: rumPageloadEventsAdaptiveGroups(limit: 6, filter: { date_geq: $d7, requestPath_notlike: "/admin%" }, orderBy: [count_DESC]) { count dimensions { refererHost } }
    devices: rumPageloadEventsAdaptiveGroups(limit: 4, filter: { date_geq: $d7, requestPath_notlike: "/admin%" }, orderBy: [count_DESC]) { count dimensions { deviceType } }
    workers: workersInvocationsAdaptive(limit: 300, filter: { date_geq: $d7 }) { sum { requests } dimensions { date status } }
    month: workersInvocationsAdaptive(limit: 10, filter: { datetime_geq: $monthT }) { sum { requests cpuTimeUs } }
    cpu: workersInvocationsAdaptive(limit: 10, filter: { date_geq: $d7, scriptName: "${WORKER}" }) { quantiles { cpuTimeP50 cpuTimeP99 } dimensions { date } }
    d1: d1AnalyticsAdaptiveGroups(limit: 10, filter: { date_geq: $month }) { sum { rowsRead rowsWritten } }
    d1size: d1StorageAdaptiveGroups(limit: 20, filter: { date_geq: $d2 }, orderBy: [date_DESC]) { max { databaseSizeBytes } dimensions { date databaseId } }
    r2size: r2StorageAdaptiveGroups(limit: 60, filter: { datetime_geq: $recentT }, orderBy: [datetime_DESC]) { max { payloadSize metadataSize objectCount } dimensions { bucketName datetime } }
    r2ops: r2OperationsAdaptiveGroups(limit: 100, filter: { datetime_geq: $monthT }) { sum { requests } dimensions { actionType } }
  } }
}`;

type Row<S, D> = S & { dimensions: D };
type Account = {
  traffic: Row<{ count: number; sum: { visits: number } }, { date: string }>[];
  pages: Row<{ count: number }, { requestPath: string }>[];
  countries: Row<{ count: number }, { countryName: string }>[];
  referrers: Row<{ count: number }, { refererHost: string }>[];
  devices: Row<{ count: number }, { deviceType: string }>[];
  workers: Row<{ sum: { requests: number } }, { date: string; status: string }>[];
  cpu: Row<{ quantiles: { cpuTimeP50: number; cpuTimeP99: number } }, { date: string }>[];
  month: { sum: { requests: number; cpuTimeUs: number } }[];
  d1: { sum: { rowsRead: number; rowsWritten: number } }[];
  d1size: Row<{ max: { databaseSizeBytes: number } }, { date: string; databaseId: string }>[];
  r2size: Row<{ max: { payloadSize: number; metadataSize: number; objectCount: number } }, { bucketName: string; datetime: string }>[];
  r2ops: Row<{ sum: { requests: number } }, { actionType: string }>[];
};

export type CloudflareResult = { ok: true; report: CloudflareReport } | { ok: false; reason: "no-token" | "failed"; message?: string };

const utcDay = (n = 0) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

async function fetchReport(): Promise<CloudflareResult> {
  const { env } = await getCloudflareContext({ async: true });
  const token = (env as { CF_ANALYTICS_TOKEN?: string }).CF_ANALYTICS_TOKEN;
  if (!token) return { ok: false, reason: "no-token" };
  const now = new Date();
  const variables = {
    acc: CF_ACCOUNT_ID,
    d30: utcDay(29),
    d7: utcDay(6),
    d2: utcDay(1),
    month: `${now.toISOString().slice(0, 8)}01`,
    monthT: `${now.toISOString().slice(0, 8)}01T00:00:00Z`,
    recentT: new Date(now.getTime() - 6 * 3600_000).toISOString(),
  };
  let body: { data?: { viewer?: { accounts?: Account[] } }; errors?: { message: string }[] };
  try {
    const res = await fetch("https://api.cloudflare.com/client/v4/graphql", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query: QUERY, variables }),
      signal: AbortSignal.timeout(15_000),
    });
    body = await res.json();
  } catch (e) {
    console.error("[cloudflare] request failed", e);
    return { ok: false, reason: "failed" };
  }
  const a = body.data?.viewer?.accounts?.[0];
  if (!a || body.errors?.length) {
    console.error("[cloudflare] graphql error", JSON.stringify(body.errors ?? "no account").slice(0, 500));
    return { ok: false, reason: "failed", message: body.errors?.[0]?.message };
  }
  return { ok: true, report: toReport(a, now) };
}

const top = <D>(rows: Row<{ count: number }, D>[], name: (d: D) => string): TrafficTop[] => rows.map((r) => ({ name: name(r.dimensions), views: r.count }));

function toReport(a: Account, now: Date): CloudflareReport {
  const weekFrom = utcDay(6);

  // Traffic: 30 din, jo din khaali the woh 0
  const byDay = new Map(a.traffic.map((t) => [t.dimensions.date, t]));
  const days = Array.from({ length: 30 }, (_, i) => {
    const date = utcDay(29 - i);
    const t = byDay.get(date);
    return { date, views: t?.count ?? 0, visits: t?.sum.visits ?? 0 };
  });
  const lastWeek = days.filter((d) => d.date >= weekFrom);

  // Workers: din ke total (saare scripts) + CPU had se fail
  const wDays = new Map<string, { requests: number; failed: number }>();
  for (const w of a.workers) {
    const d = wDays.get(w.dimensions.date) ?? { requests: 0, failed: 0 };
    d.requests += w.sum.requests;
    if (w.dimensions.status === "exceededResources") d.failed += w.sum.requests;
    wDays.set(w.dimensions.date, d);
  }
  const workerDays = Array.from({ length: 7 }, (_, i) => {
    const date = utcDay(6 - i);
    return { date, ...(wDays.get(date) ?? { requests: 0, failed: 0 }) };
  });

  // D1 size: har database ka sabse naya din
  const dbSize = new Map<string, number>();
  for (const d of a.d1size) if (!dbSize.has(d.dimensions.databaseId)) dbSize.set(d.dimensions.databaseId, d.max.databaseSizeBytes);
  // R2: har bucket ka sabse naya reading
  const buckets = new Map<string, { name: string; bytes: number; objects: number }>();
  for (const b of a.r2size) {
    if (!buckets.has(b.dimensions.bucketName))
      buckets.set(b.dimensions.bucketName, { name: b.dimensions.bucketName, bytes: b.max.payloadSize + b.max.metadataSize, objects: b.max.objectCount });
  }
  let classA = 0;
  let classB = 0;
  for (const o of a.r2ops) {
    const c = r2Class(o.dimensions.actionType);
    if (c === "A") classA += o.sum.requests;
    else if (c === "B") classB += o.sum.requests;
  }

  const used: Record<UsageKey, number> = {
    requests: a.month.reduce((s, w) => s + w.sum.requests, 0),
    cpu: Math.round(a.month.reduce((s, w) => s + w.sum.cpuTimeUs, 0) / 1000),
    rowsRead: a.d1.reduce((s, d) => s + d.sum.rowsRead, 0),
    rowsWritten: a.d1.reduce((s, d) => s + d.sum.rowsWritten, 0),
    d1Storage: [...dbSize.values()].reduce((s, n) => s + n, 0),
    r2Storage: [...buckets.values()].reduce((s, b) => s + b.bytes, 0),
    r2ClassA: classA,
    r2ClassB: classB,
  };

  return {
    at: now.toISOString(),
    traffic: {
      days,
      week: { views: lastWeek.reduce((s, d) => s + d.views, 0), visits: lastWeek.reduce((s, d) => s + d.visits, 0) },
      pages: top(a.pages, (d) => d.requestPath || "/"),
      countries: top(a.countries, (d) => d.countryName || "Unknown"),
      referrers: top(a.referrers, (d) => d.refererHost || "Direct / unknown"),
      devices: top(a.devices, (d) => d.deviceType || "Unknown"),
    },
    usage: {
      meters: (Object.keys(planLimits) as UsageKey[]).map((key) => ({ key, used: used[key], limit: planLimits[key].limit, level: usageLevel(used[key], planLimits[key].limit) })),
      days: workerDays,
      failed: workerDays.reduce((s, d) => s + d.failed, 0),
      failedNow: [...workerDays].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 2).reduce((s, d) => s + d.failed, 0),
      requests: workerDays.reduce((s, d) => s + d.requests, 0),
      cpuP50: Math.max(0, ...a.cpu.map((c) => c.quantiles.cpuTimeP50)) / 1000,
      cpuP99: Math.max(0, ...a.cpu.map((c) => c.quantiles.cpuTimeP99)) / 1000,
      buckets: [...buckets.values()].sort((x, y) => y.bytes - x.bytes),
    },
  };
}

/** Admin pages (Analytics, Cloudflare usage, Overview ki warning) yahi padhte hain. Page pehle requireAdmin("owner") karta hai. */
export const getCloudflareReport = unstable_cache(
  async () => {
    const r = await fetchReport();
    // Fail hua toh cache mein mat rakho (15 min tak "failed" na dikhe): throw karke unstable_cache ko rok do
    if (!r.ok && r.reason === "failed") throw new Error(r.message ?? "cloudflare failed");
    return r;
  },
  ["cloudflare-report-v2"],
  { revalidate: 900, tags: [CF_TAG] },
);

/** Wahi, par fail hone pe page na toote */
export async function readCloudflareReport(): Promise<CloudflareResult> {
  try {
    return await getCloudflareReport();
  } catch (e) {
    return { ok: false, reason: "failed", message: e instanceof Error ? e.message : undefined };
  }
}
