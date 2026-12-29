import type { Metadata } from "next";
import { AdminHeading, Panel } from "@/components/admin/admin-bits";
import { AdminLink as Link } from "@/components/admin/admin-link";
import { CloudflareMissing, updatedAgo, UsageMeterRow } from "@/components/admin/cloudflare-bits";
import { readCloudflareReport } from "@/db/queries/cloudflare";
import { formatUsd, overCost, planLimits } from "@/lib/cloudflare-usage";
import { requireAdmin } from "@/lib/guard";
import { cn, formatSize } from "@/lib/utils";

export const metadata: Metadata = { title: "Cloudflare usage" };

const fmt = (n: number) => n.toLocaleString("en-US");
const dayLabel = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
/** Bucket ka matlab, owner ki zubaan mein */
const bucketText: Record<string, string> = {
  "l4packs-files": "Pack and kit files",
  "l4packs-media": "Posters, thumbnails and images",
  "l4packs-cache": "Page cache (rebuilt on its own, old deploys are cleaned up daily)",
  "l4packs-staging-files": "Test site: files",
  "l4packs-staging-media": "Test site: images",
  "l4packs-staging-cache": "Test site: page cache",
};

/**
 * Roadmap Phase 7: Cloudflare ka use, plan mein jitna shaamil hai uske saath, aur warning usse zyada paisa lagne se pehle.
 * Client ka rule: koi paid cheez chalu karne se pehle usse poochho. Yeh page sirf dikhata hai, kuch badalta nahi.
 */
export default async function UsagePage() {
  await requireAdmin("owner");
  const result = await readCloudflareReport();

  return (
    <>
      <AdminHeading
        title="Cloudflare usage"
        text="How much of the Workers Paid plan the site uses. Yellow at 80%, red when the included amount is used up."
        action={result.ok ? <span className="text-[12.5px] text-white/45">{updatedAgo(result.report.at)}</span> : undefined}
      />

      {!result.ok ? (
        <div className="mt-6">
          <CloudflareMissing result={result} />
        </div>
      ) : (
        <Report report={result.report} />
      )}
    </>
  );
}

function Report({ report }: { report: Extract<Awaited<ReturnType<typeof readCloudflareReport>>, { ok: true }>["report"] }) {
  const u = report.usage;
  const over = u.meters.filter((m) => m.level !== "ok");
  const failedShare = u.requests ? (u.failed / u.requests) * 100 : 0;
  const storageTotal = u.buckets.reduce((s, b) => s + b.bytes, 0);

  return (
    <div className="mt-6 space-y-4">
      {over.length > 0 && (
        <p className="rounded-xl bg-amber-300/10 px-4 py-3 text-[13.5px] leading-relaxed text-amber-100">
          {over.some((m) => m.level === "over") ? "Above what the plan includes" : "Close to what the plan includes"}: {over.map((m) => `${planLimits[m.key].label}${m.level === "over" ? ` (${formatUsd(overCost(m))} a month)` : ""}`).join(", ")}. The
          site and uploads keep working, Cloudflare bills only the part above it.
        </p>
      )}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Panel title="Included in the plan" text="Workers Paid ($5 a month) with D1 and R2. Monthly numbers count from the 1st (UTC).">
          <ul className="-my-3 divide-y divide-white/[0.06]">
            {u.meters.map((m) => (
              <UsageMeterRow key={m.key} meter={m} />
            ))}
          </ul>
        </Panel>

        <div className="grid gap-4">
          <Panel
            title="Pages that failed (CPU limit)"
            text="A request that uses too much computer time is stopped and the visitor sees a Cloudflare error (1102). The paid plan allows 30 seconds per request, so this should stay at 0."
          >
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className={cn("font-display text-[1.75rem] font-bold tabular-nums", u.failedNow > 0 ? "text-amber-200" : "")}>{fmt(u.failedNow)}</span>
              <span className="text-[13px] text-white/60">
                today and yesterday. {fmt(u.failed)} of {fmt(u.requests)} requests in 7 days ({failedShare < 0.1 && u.failed ? "<0.1" : failedShare.toFixed(1)}%)
              </span>
            </p>
            <p className="mt-1 text-[12.5px] text-white/50">
              Typical page: {u.cpuP50.toFixed(0)} ms of CPU. Heaviest 1%: {u.cpuP99.toFixed(0)} ms.
            </p>
            <table className="mt-4 w-full text-[13px]">
              <thead>
                <tr className="text-left text-[11.5px] text-white/45">
                  <th className="pb-1.5 font-normal">Day (UTC)</th>
                  <th className="pb-1.5 text-right font-normal">Requests</th>
                  <th className="pb-1.5 text-right font-normal">Failed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {u.days.map((d) => (
                  <tr key={d.date}>
                    <td className="py-1.5 text-white/75">{dayLabel(d.date)}</td>
                    <td className="py-1.5 text-right tabular-nums">{fmt(d.requests)}</td>
                    <td className={cn("py-1.5 text-right tabular-nums", d.failed ? "text-amber-200" : "text-white/35")}>{fmt(d.failed)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>

          <Panel title="File storage by bucket" text={`${formatSize(storageTotal)} in all. 10 GB are free, the rest costs about $0.015 per GB a month.`}>
            <ul className="-my-2 divide-y divide-white/[0.06]">
              {u.buckets.map((b) => (
                <li key={b.name} className="flex items-baseline justify-between gap-4 py-2">
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-medium">{b.name}</span>
                    <span className="block text-[12px] text-white/45">{bucketText[b.name] ?? "Other"} · {fmt(b.objects)} files</span>
                  </span>
                  <span className="shrink-0 text-[13px] tabular-nums">{formatSize(b.bytes)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[12px] text-white/45">
              Upload limits and unused files: <Link href="/admin/storage" className="underline underline-offset-2 hover:text-white">Storage</Link>.
            </p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
