import { Eye, MousePointerClick } from "lucide-react";
import type { CloudflareResult } from "@/db/queries/cloudflare";
import { formatUsd, overCost, planLimits, type UsageMeter } from "@/lib/cloudflare-usage";
import { cn, formatSize } from "@/lib/utils";
import { Panel, StatCard } from "./admin-bits";
import { BarChart, TopList } from "./bar-chart";

const fmt = (n: number) => n.toLocaleString("en-US");
const dayLabel = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const regions = new Intl.DisplayNames(["en"], { type: "region" });
const country = (code: string) => {
  try {
    return code.length === 2 ? (regions.of(code) ?? code) : code;
  } catch {
    return code;
  }
};
const device: Record<string, string> = { desktop: "Desktop", mobile: "Phone", tablet: "Tablet" };

/** "Updated 12 min ago" */
export function updatedAgo(iso: string) {
  const min = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  return min < 1 ? "Updated just now" : `Updated ${min} min ago`;
}

/** Token na ho ya Cloudflare na mile: page na toote, bas yeh dikhe */
export function CloudflareMissing({ result }: { result: Extract<CloudflareResult, { ok: false }> }) {
  return (
    <p className="rounded-xl bg-white/[0.04] px-4 py-3 text-[13px] leading-relaxed text-white/65">
      {result.reason === "no-token"
        ? "Not connected: the CF_ANALYTICS_TOKEN secret is missing (a Cloudflare API token with Account Analytics: Read)."
        : `Cloudflare didn't answer right now${result.message ? ` (${result.message})` : ""}. Try again in a few minutes.`}
    </p>
  );
}

/** Analytics page: website traffic (Cloudflare Web Analytics, admin pages ke bina) */
export function TrafficPanel({ result }: { result: CloudflareResult }) {
  if (!result.ok)
    return (
      <Panel title="Website traffic" text="Visitors and page views from Cloudflare Web Analytics.">
        <CloudflareMissing result={result} />
      </Panel>
    );
  const t = result.report.traffic;
  return (
    <Panel
      title="Website traffic"
      text={`Visitors on the public site from Cloudflare Web Analytics (no cookies, admin pages left out). Days are UTC. ${updatedAgo(result.report.at)}.`}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <StatCard icon={<Eye />} label="Page views" value={t.week.views} note="Last 7 days" />
        <StatCard icon={<MousePointerClick />} label="Visits" value={t.week.visits} note="Last 7 days. A visit = someone arriving from outside the site" />
      </div>
      <div className="mt-5">
        <BarChart
          caption="Page views, last 30 days"
          bars={t.days.map((d) => ({ key: d.date, label: dayLabel(d.date), value: d.views, tip: [dayLabel(d.date), `Page views: ${fmt(d.views)}`, `Visits: ${fmt(d.visits)}`] }))}
          empty="No visits recorded yet."
        />
      </div>
      <div className="mt-6 grid gap-x-8 gap-y-6 md:grid-cols-2 2xl:grid-cols-4">
        <TopBlock title="Top pages" items={t.pages} />
        <TopBlock title="Countries" items={t.countries.map((c) => ({ ...c, name: country(c.name) }))} />
        <TopBlock title="Where they came from" items={t.referrers} />
        <TopBlock title="Devices" items={t.devices.map((d) => ({ ...d, name: device[d.name] ?? d.name }))} />
      </div>
    </Panel>
  );
}

function TopBlock({ title, items }: { title: string; items: { name: string; views: number }[] }) {
  return (
    <div className="min-w-0">
      <h3 className="mb-3 text-[12.5px] text-white/55">{title} · 7 days</h3>
      <TopList items={items} />
    </div>
  );
}

const levelStyle = { ok: "bg-accent-400/80", warn: "bg-amber-300", over: "bg-amber-300" } as const;
const per = { month: "this month", total: "right now" } as const;
/** 5.8 ghante = 5,777,123 ms: CPU time minute mein samajh aata hai */
const minutes = (ms: number) => `${fmt(Math.round(ms / 60_000))} min`;

/** Plan ki ek cheez: kitna use hua, kitna shaamil hai */
export function UsageMeterRow({ meter }: { meter: UsageMeter }) {
  const info = planLimits[meter.key];
  const show = info.unit === "bytes" ? formatSize : info.unit === "ms" ? minutes : fmt;
  const pct = Math.min(100, (meter.used / meter.limit) * 100);
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
        <span className="text-[13.5px] font-medium">{info.label}</span>
        <span className={cn("text-[13px] tabular-nums", meter.level === "ok" ? "text-white/70" : "text-amber-200")}>
          {show(meter.used)} of {show(meter.limit)} {per[info.per]} · {pct < 1 && meter.used > 0 ? "<1" : Math.round((meter.used / meter.limit) * 100)}%
        </span>
      </div>
      <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
        <span className={cn("block h-full rounded-full", levelStyle[meter.level])} style={{ width: `${Math.max(pct, meter.used ? 1 : 0)}%` }} />
      </span>
      <p className="mt-1.5 text-[12px] leading-snug text-white/45">
        {meter.level === "over" && <span className="font-medium text-amber-200">Extra so far: {formatUsd(overCost(meter))} a month. </span>}
        {info.note}
      </p>
    </li>
  );
}
