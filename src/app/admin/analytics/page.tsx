import type { Metadata } from "next";
import Image from "next/image";
import { BadgeCheck, Download, Eye, Film } from "lucide-react";
import { AdminHeading, Panel, StatCard } from "@/components/admin/admin-bits";
import { AdminLink as Link } from "@/components/admin/admin-link";
import { TrafficPanel } from "@/components/admin/cloudflare-bits";
import { ItemLine } from "@/components/admin/creator-stats";
import { FilterChips, listHref, Pager, parsePage } from "@/components/admin/list-controls";
import { EmptyState } from "@/components/admin/member-list";
import { StatsChart } from "@/components/admin/stats-chart";
import { readCloudflareReport } from "@/db/queries/cloudflare";
import { getSiteStats, listItemStats, listTopTitles, listTypeTotals, STATS_PAGE, type ItemSort } from "@/db/queries/stats";
import { requireAdmin } from "@/lib/guard";
import { isUploadType, uploadTypes, type UploadType } from "@/lib/review-rules";
import { IP_LIMIT, type StatTotals } from "@/lib/stats-rules";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Analytics" };

const PATH = "/admin/analytics";
const fmt = (n: number) => n.toLocaleString("en-US");
const periodNote = (today: StatTotals, month: StatTotals, k: keyof StatTotals) => `Today ${fmt(today[k])} · This month ${fmt(month[k])}`;
const sorts: [Exclude<ItemSort, "valid">, string][] = [
  ["week", "Last 7 days"],
  ["all", "All time"],
];

/**
 * Poori site ki analytics (roadmap Phase 7, client spec): har pack + kit item ke views aur downloads (lifetime + 7 din),
 * popular packs, top titles. Sab din ke totals se (sasti D1 reads). Website traffic (visitors) alag se, Cloudflare se.
 */
export default async function AnalyticsPage({ searchParams }: PageProps<"/admin/analytics">) {
  await requireAdmin("owner");
  const params = await searchParams;
  const type: UploadType | null = isUploadType(params.type) ? params.type : null;
  const sort: ItemSort = params.sort === "all" ? "all" : "week";
  const page = parsePage(params.page);

  const [stats, types, titles, { items, total }, cloudflare] = await Promise.all([
    getSiteStats(),
    listTypeTotals(),
    listTopTitles(),
    listItemStats(null, page, { type, sort }),
    readCloudflareReport(),
  ]);
  const { lifetime, today, month } = stats;
  const href = (p: { type?: UploadType | null; sort?: ItemSort; page?: number }) =>
    listHref(PATH, {
      type: p.type === undefined ? type : p.type,
      sort: (p.sort ?? sort) === "week" ? null : (p.sort ?? sort),
      page: p.page && p.page > 1 ? p.page : null,
    });
  const maxType = Math.max(1, ...types.map((t) => t.downloads));

  return (
    <>
      <AdminHeading title="Analytics" text="Who visits the site, and the views and downloads of every pack and kit file." />

      <div className="mt-6">
        <TrafficPanel result={cloudflare} />
      </div>

      <h2 className="mt-8 text-[15px] font-semibold">Packs and creator kit</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <StatCard icon={<Eye />} label="Views" value={lifetime.views} note={periodNote(today, month, "views")} />
        <StatCard href="/admin/downloads" icon={<Download />} label="Downloads" value={lifetime.downloads} note={periodNote(today, month, "downloads")} />
        <StatCard href="/admin/creators" icon={<BadgeCheck />} label="Valid downloads" value={lifetime.valid} note={periodNote(today, month, "valid")} />
      </div>

      <div className="mt-4 space-y-4">
        <Panel
          title="Over time"
          text={`Days are India time. Views = pack and kit pages opened (bots and repeat opens left out). Valid = counts for the creator: each member once per upload, no own or repeat downloads, more than ${IP_LIMIT} accounts on one network are flagged.`}
        >
          <StatsChart daily={stats.daily} monthly={stats.monthly} />
        </Panel>

        <div className="grid items-start gap-4 xl:grid-cols-2">
          <Panel title="By type" text="Live items and their downloads. The bar shows all-time downloads.">
            <ul className="space-y-3">
              {types.map((t) => (
                <li key={t.type}>
                  <Link href={href({ type: t.type, page: 1 })} className="group block">
                    <div className="flex items-baseline justify-between gap-3 text-[13px]">
                      <span className="font-medium group-hover:text-accent-200">{uploadTypes[t.type]}</span>
                      <span className="text-white/55 tabular-nums">
                        {fmt(t.items)} live · {fmt(t.views)} views · <span className="text-white/85">{fmt(t.downloads)} downloads</span> ({fmt(t.week)} this week)
                      </span>
                    </div>
                    <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                      <span className="block h-full rounded-full bg-accent-400/80" style={{ width: `${(t.downloads / maxType) * 100}%` }} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Top titles" text="Pack downloads per title, this week first.">
            {titles.length ? (
              <ol className="-mx-4 divide-y divide-white/[0.06] border-t border-white/[0.06] sm:-mx-5">
                {titles.map((t, i) => (
                  <li key={t.slug} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                    <span className={cn("w-5 shrink-0 text-right font-mono text-[12px] tabular-nums", i < 3 ? "text-accent-300" : "text-white/40")}>{i + 1}</span>
                    <span className="relative grid aspect-[2/3] w-8 shrink-0 place-items-center overflow-hidden rounded-md bg-white/[0.06] text-white/25">
                      {t.image ? <Image src={t.image} alt="" fill sizes="32px" className="object-cover" /> : <Film className="size-3.5" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <Link href={`/source/${t.slug}`} target="_blank" className="block truncate text-[13.5px] font-medium hover:text-accent-200">
                        {t.title}
                      </Link>
                      <p className="truncate text-[12px] text-white/50">
                        {t.category} · {t.packs === 1 ? "1 pack" : `${fmt(t.packs)} packs`} · {fmt(t.views)} views
                      </p>
                    </div>
                    <dl className="grid shrink-0 grid-cols-2 gap-4 text-right">
                      <div>
                        <dt className="text-[11px] text-white/45">7 days</dt>
                        <dd className={cn("text-[13.5px] font-medium tabular-nums", t.week === 0 && "text-white/35")}>{fmt(t.week)}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-white/45">All</dt>
                        <dd className="text-[13.5px] font-medium tabular-nums">{fmt(t.downloads)}</dd>
                      </div>
                    </dl>
                  </li>
                ))}
              </ol>
            ) : (
              <EmptyState title="No downloads yet" text="Titles show up here once their packs are downloaded." />
            )}
          </Panel>
        </div>

        <Panel title="Popular uploads" text="Every pack and kit file with its numbers. Open one to edit or hide it.">
          <div className="space-y-2">
            <FilterChips
              label="Sort"
              items={sorts.map(([s, label]) => ({ label, href: href({ sort: s, page: 1 }), on: sort === s }))}
            />
            <FilterChips
              label="Type"
              items={[
                { label: "Everything", href: href({ type: null, page: 1 }), on: type === null },
                ...(Object.keys(uploadTypes) as UploadType[]).map((t) => ({ label: uploadTypes[t], href: href({ type: t, page: 1 }), on: type === t })),
              ]}
            />
          </div>
          {items.length ? (
            <>
              <ul className="-mx-4 mt-4 divide-y divide-white/[0.06] border-t border-white/[0.06] sm:-mx-5">
                {items.map((r) => (
                  <ItemLine key={r.ref} item={r} href={`/admin/${r.status === "pending" || r.status === "rejected" ? "approvals" : "content"}/${r.ref}`} />
                ))}
              </ul>
              <Pager page={page} pages={Math.ceil(total / STATS_PAGE)} href={(p) => href({ page: p })} />
            </>
          ) : (
            <div className="mt-4">
              <EmptyState title="Nothing here yet" text="Uploads of this type show their views and downloads here." />
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
