import type { Metadata } from "next";
import { Ban, CalendarDays, Download, Music, Package, Users, X } from "lucide-react";
import { AdminHeading, Panel, StatCard } from "@/components/admin/admin-bits";
import { AdminLink as Link } from "@/components/admin/admin-link";
import { AdminSearch } from "@/components/admin/admin-search";
import { BlockButton, UnblockButton } from "@/components/admin/download-admin";
import { FilterChips, listHref, ListToolbar, Pager, parsePage, parseQuery } from "@/components/admin/list-controls";
import { EmptyState } from "@/components/admin/member-list";
import { UserAvatar } from "@/components/layout/user-menu";
import { downloadTotals, DOWNLOADS_PAGE, listBlocked, listDownloads, type AdminDownload, type DownloadFilter } from "@/db/queries/downloads";
import { parseDbTime } from "@/db/types";
import { requireAdmin } from "@/lib/guard";
import { reasonLabels, type DownloadReason } from "@/lib/stats-rules";
import { cn, formatDay, formatTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Downloads" };

const PATH = "/admin/downloads";
const filters: [DownloadFilter, string][] = [
  ["all", "Everything"],
  ["packs", "Packs"],
  ["kit", "Creator Kit"],
  ["not-counted", "Not counted for creators"],
];
const isFilter = (v: unknown): v is DownloadFilter => filters.some(([f]) => f === v);

/** Client spec §11: download history + restrictions. Settings (limit, gateway) /admin/gateway pe. */
export default async function DownloadsPage({ searchParams }: PageProps<"/admin/downloads">) {
  const actor = await requireAdmin("owner");
  const params = await searchParams;
  const filter = isFilter(params.filter) ? params.filter : "all";
  const q = parseQuery(params.q);
  const page = parsePage(params.page);
  const user = parseQuery(params.user) || null;

  const [totals, { items, total }, blocked] = await Promise.all([downloadTotals(), listDownloads({ q, filter, page, user }), listBlocked()]);
  const blockedIds = new Set(blocked.map((b) => b.id));
  const f = (v: DownloadFilter) => (v === "all" ? null : v);
  const pages = Math.max(1, Math.ceil(total / DOWNLOADS_PAGE));
  const who = user ? items.find((i) => i.userId === user)?.user : null;

  return (
    <>
      <AdminHeading
        title="Downloads"
        text="Every download on the site, who made it, and whether it counts for the creator."
        action={
          <Link href="/admin/gateway" className="inline-flex h-9 items-center rounded-xl border border-white/12 px-3.5 text-[13px] text-white/80 hover:border-white/25 hover:text-white">
            Limit and gateway
          </Link>
        }
      />

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">
        <StatCard icon={<Download />} label="Today" value={totals.today} note="India time" />
        <StatCard icon={<CalendarDays />} label="Last 7 days" value={totals.week} note="Including today" />
        <StatCard icon={<Download />} label="All time" value={totals.all} note="Since downloads went live" />
        <StatCard icon={<Package />} label="Packs" value={totals.packs} note="Videos, clips, ZIPs, links" />
        <StatCard icon={<Music />} label="Creator Kit" value={totals.kit} note="Music, SFX, voice lines, pictures, overlays" />
        <StatCard icon={<Users />} label="Members" value={totals.members} note="Who downloaded anything" />
      </div>

      {blocked.length > 0 && (
        <div className="mt-6">
          <Panel title="Downloads turned off" text="These members can browse but not download.">
            <ul className="divide-y divide-white/[0.06]">
              {blocked.map((b) => (
                <li key={b.id} className="flex items-center gap-3 py-2.5">
                  <UserAvatar user={b} className="size-8 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <Link href={`/admin/users/${b.id}`} className="block truncate text-[13.5px] text-white hover:text-accent-200">
                      {b.name}
                    </Link>
                    <span className="block truncate text-[12px] text-white/50">
                      {b.reason} · {b.by ?? "Owner"}, {formatDay(parseDbTime(b.at).toISOString())}
                    </span>
                  </span>
                  <UnblockButton userId={b.id} name={b.name} />
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      )}

      <ListToolbar
        chips={<FilterChips label="Filter downloads" items={filters.map(([v, label]) => ({ label, href: listHref(PATH, { filter: f(v), q, user }), on: v === filter }))} />}
        search={<AdminSearch q={q} path={PATH} keep={{ filter: f(filter), user }} label="Search downloads" placeholder="Member or pack name" />}
      >
        {user && (
          <p className="flex items-center gap-2 text-[13px] text-white/60">
            <span className="min-w-0 truncate">
              Downloads by <b className="font-medium text-white">{who ?? "this member"}</b>
            </span>
            <Link href={listHref(PATH, { filter: f(filter), q })} className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2 text-white/70 hover:bg-white/[0.06] hover:text-white">
              <X className="size-3.5" /> Show everyone
            </Link>
          </p>
        )}
      </ListToolbar>

      <div className="mt-5">
        {items.length ? (
          <>
            <ul className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02]">
              {items.map((d) => (
                <Row key={d.id} d={d} self={d.userId === actor.id} blocked={!!d.userId && blockedIds.has(d.userId)} filter={f(filter)} />
              ))}
            </ul>
            <div className="mt-4">
              <Pager page={page} pages={pages} href={(p) => listHref(PATH, { filter: f(filter), q, user, page: p })} />
            </div>
          </>
        ) : (
          <EmptyState title={q || user || filter !== "all" ? "Nothing matches" : "No downloads yet"} text={q || user || filter !== "all" ? "Try another name or filter." : "Every download on the site shows up here."} />
        )}
      </div>
    </>
  );
}

function Row({ d, self, blocked, filter }: { d: AdminDownload; self: boolean; blocked: boolean; filter: string | null }) {
  const at = parseDbTime(d.at).toISOString();
  const tag = d.flagged ? "Flagged for review" : d.valid ? "Counts" : reasonLabels[d.reason as DownloadReason] ?? "Not counted";
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
      {d.userId ? <UserAvatar user={{ name: d.user ?? "?", image: d.image }} className="size-8 shrink-0" /> : <span className="size-8 shrink-0 rounded-full bg-white/[0.06]" />}
      <span className="min-w-0 flex-1 basis-56">
        <span className="block truncate text-[13.5px] text-white">
          {d.userId ? (
            <Link href={listHref(PATH, { filter, user: d.userId })} className="font-medium hover:text-accent-200">
              {d.user}
            </Link>
          ) : (
            "Deleted account"
          )}{" "}
          <span className="text-white/50">downloaded</span> {d.item}
        </span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-white/50">
          <span>{d.kind === "pack" ? (d.clips ? `${d.clips} ${d.clips === 1 ? "clip" : "clips"}` : "Whole pack") : "Kit file"}</span>
          {d.free === 1 && <span>· 1 free download</span>}
          <span
            className={cn(
              "rounded px-1.5 py-px font-mono text-[10.5px]",
              d.flagged ? "bg-amber-300/12 text-amber-200" : d.valid ? "bg-accent-400/12 text-accent-300" : "bg-white/[0.06] text-white/55",
            )}
          >
            {tag}
          </span>
          <span>
            {formatDay(at)}, {formatTime(at)}
          </span>
        </span>
      </span>
      {d.userId && !self && !blocked && <BlockButton userId={d.userId} name={d.user ?? "this member"} />}
      {blocked && (
        <span className="inline-flex items-center gap-1 text-[12px] text-rose-200">
          <Ban className="size-3.5" /> Downloads off
        </span>
      )}
    </li>
  );
}
