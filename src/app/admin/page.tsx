import { Check, Download, Eye, Hourglass, Upload, Users } from "lucide-react";
import { ActivityList, AdminHeading, Panel, RoleTag, StatCard } from "@/components/admin/admin-bits";
import { UserAvatar } from "@/components/layout/user-menu";
import { CreatorStatsView } from "@/components/admin/creator-stats";
import { listHref, parsePage } from "@/components/admin/list-controls";
import { AdminLink as Link } from "@/components/admin/admin-link";
import { latestMembers, userTotals } from "@/db/queries/admin";
import { waitingApplications } from "@/db/queries/applications";
import { flaggedCount } from "@/db/queries/flagged";
import { listAudit } from "@/db/queries/audit";
import { openReportCount } from "@/db/queries/reports";
import { openRequestCount } from "@/db/queries/requests";
import { uploadTotals } from "@/db/queries/packs";
import { waitingTitles } from "@/db/queries/sources";
import { getCreatorStats, listItemStats, STATS_PAGE } from "@/db/queries/stats";
import { storageUsage } from "@/db/queries/uploads";
import { teamInvite } from "@/db/queries/team";
import { TeamJoinCard } from "@/components/site/team-join";
import { canUploadAny } from "@/lib/admin-nav";
import { requireAdmin } from "@/lib/guard";
import { can, isOwner, permissionLabels, type Permission } from "@/lib/permissions";
import { WARN_AT } from "@/lib/upload-rules";
import { formatSize } from "@/lib/utils";
import { downloadTotals, viewTotals } from "@/db/queries/downloads";
import { readCloudflareReport } from "@/db/queries/cloudflare";
import { backupHealth } from "@/db/queries/backups";
import { premiumProblem } from "@/db/queries/premium";
import { formatUsd, overCost, planLimits, SMALL_COST } from "@/lib/cloudflare-usage";

/**
 * Overview (client spec §8). Creator panel (upload karne wala, owner nahi) mein yahi page "My analytics" hai (client, 18 Dec):
 * uski apni analytics upar, uska access neeche. Data hamesha actor.id ka, URL se koi id nahi aati.
 * Sirf asli numbers. Downloads + views Phase 5 se asli (download_events, din ke views).
 */
export default async function AdminOverview({ searchParams }: PageProps<"/admin">) {
  const actor = await requireAdmin();
  const owner = isOwner(actor);
  const seesUsers = can(actor, "user.manage");
  if (!owner && canUploadAny(actor)) return <MyAnalytics actor={actor} page={parsePage((await searchParams).page)} seesUsers={seesUsers} />;
  const [totals, members, activity, storage, uploads, titles, applications, flagged, downloads, views, reports, requests, cloudflare, backup, patreon, team] = await Promise.all([
    owner ? userTotals() : null,
    seesUsers ? latestMembers() : null,
    owner ? listAudit({ limit: 6 }) : null,
    owner ? storageUsage() : null,
    owner ? uploadTotals() : null,
    owner ? waitingTitles() : 0,
    owner ? waitingApplications() : 0,
    owner ? flaggedCount() : 0,
    owner ? downloadTotals() : null,
    owner ? viewTotals() : null,
    openReportCount(actor),
    can(actor, "request.manage") ? openRequestCount() : 0,
    owner ? readCloudflareReport() : null,
    owner ? backupHealth().catch(() => null) : null,
    owner ? premiumProblem().catch(() => null) : null,
    owner ? null : teamInvite(actor),
  ]);
  // Cloudflare plan mein shaamil hisse ke paas (80%+) ya pichle 7 din mein CPU had se 1% se zyada pages fail
  // (shaamil se thoda upar = kuch cent: woh sirf Cloudflare usage page pe). Purane fail ginti mein nahi: sirf aaj + kal
  const cfLimits = cloudflare?.ok ? cloudflare.report.usage.meters.filter((m) => m.level === "warn" || overCost(m) >= SMALL_COST) : [];
  const cfFailed = cloudflare?.ok && cloudflare.report.usage.failedNow > 5 ? cloudflare.report.usage.failedNow : 0;

  return (
    <>
      <AdminHeading
        title={`Hi, ${actor.name}`}
        text={owner ? "Here is what is happening on L4Packs." : "This is your part of the L4 admin panel."}
      />

      {team?.can && !team.here && <TeamJoinCard state={team} back="/admin" className="mt-6" />}

      {storage && storage.used >= storage.total * WARN_AT && (
        <p className="mt-6 rounded-xl bg-amber-300/10 px-4 py-3 text-[13.5px] leading-relaxed text-amber-100">
          {storage.used >= storage.total ? "Storage is full, new uploads are blocked" : "Storage is almost full"} ({formatSize(storage.used)} of{" "}
          {formatSize(storage.total)}).{" "}
          <Link href="/admin/storage" className="font-medium underline underline-offset-2">
            Open Storage
          </Link>
        </p>
      )}

      {(cfLimits.length > 0 || cfFailed > 0) && (
        <p className="mt-6 rounded-xl bg-amber-300/10 px-4 py-3 text-[13.5px] leading-relaxed text-amber-100">
          {cfLimits.length > 0 && <>Cloudflare plan: {cfLimits.map((m) => `${planLimits[m.key].label} at ${Math.round((m.used / m.limit) * 100)}%${m.level === "over" ? ` (${formatUsd(overCost(m))} extra a month)` : ""}`).join(", ")}. </>}
          {cfFailed > 0 && <>{cfFailed.toLocaleString("en-US")} page loads failed on the CPU limit since yesterday. </>}
          <Link href="/admin/usage" className="font-medium underline underline-offset-2">
            Open Cloudflare usage
          </Link>
        </p>
      )}

      {backup && (!backup.ready || backup.stale) && (
        <p className="mt-6 rounded-xl bg-amber-300/10 px-4 py-3 text-[13.5px] leading-relaxed text-amber-100">
          {!backup.ready ? "Database backups are not connected." : backup.latest ? "The nightly database backup hasn't run for over a day." : "There is no database backup yet."}{" "}
          <Link href="/admin/backups" className="font-medium underline underline-offset-2">
            Open Backups
          </Link>
        </p>
      )}

      {patreon && (
        <p className="mt-6 rounded-xl bg-amber-300/10 px-4 py-3 text-[13.5px] leading-relaxed text-amber-100">
          The Patreon connection stopped working, so new Premium members don&apos;t get access.{" "}
          <Link href="/admin/premium" className="font-medium underline underline-offset-2">
            Open Premium
          </Link>
        </p>
      )}

      {applications > 0 && (
        <p className="mt-6 rounded-xl bg-accent-400/[0.08] px-4 py-3 text-[13.5px] leading-relaxed text-white/85">
          {applications === 1 ? "1 application is" : `${applications} applications are`} waiting for you.{" "}
          <Link href="/admin/applications" className="font-medium text-accent-200 underline underline-offset-2">
            Open Applications
          </Link>
        </p>
      )}

      {flagged > 0 && (
        <p className="mt-6 rounded-xl bg-amber-300/10 px-4 py-3 text-[13.5px] leading-relaxed text-amber-100">
          {flagged === 1 ? "1 download was" : `${flagged} downloads were`} flagged: many accounts on one network. They don&apos;t count as valid until you decide.{" "}
          <Link href="/admin/creators/flagged" className="font-medium underline underline-offset-2">
            Review them
          </Link>
        </p>
      )}

      {(reports > 0 || requests > 0) && (
        <p className="mt-6 flex flex-wrap gap-x-4 gap-y-1 rounded-xl bg-white/[0.04] px-4 py-3 text-[13.5px] leading-relaxed text-white/80">
          {reports > 0 && (
            <Link href="/admin/reports" className="font-medium hover:text-white">
              {reports === 1 ? "1 open report" : `${reports} open reports`} <span className="text-accent-200 underline underline-offset-2">Open Reports</span>
            </Link>
          )}
          {requests > 0 && (
            <Link href="/admin/requests" className="font-medium hover:text-white">
              {requests === 1 ? "1 request in the queue" : `${requests} requests in the queue`} <span className="text-accent-200 underline underline-offset-2">Open Requests</span>
            </Link>
          )}
        </p>
      )}

      {totals && (
        <section aria-label="Totals" className="mt-7 grid grid-cols-2 gap-3 xl:grid-cols-5">
          <StatCard
            className="max-xl:col-span-2"
            icon={<Users />}
            label="Total users"
            value={totals.total}
            note={totals.newThisWeek > 0 ? `+${totals.newThisWeek} this week` : "No new users this week"}
          />
          <StatCard icon={<Upload />} label="Uploads" value={uploads?.total} note="Packs and kit files added here" />
          <StatCard href="/admin/downloads" icon={<Download />} label="Downloads" value={downloads?.all} note={`${downloads?.today ?? 0} today`} />
          <StatCard icon={<Eye />} label="Views" value={views?.all} note={`${views?.today ?? 0} today, packs and kit`} />
          <StatCard href="/admin/approvals" icon={<Hourglass />} label="Approvals" value={(uploads?.pending ?? 0) + titles} note={uploads?.pending || titles ? "Uploads and titles waiting for you" : "Nothing is waiting"} />
        </section>
      )}

      <div className={`grid items-start gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] ${owner ? "mt-4" : "mt-7"}`}>
        {!owner && <YourAccess permissions={actor.permissions} />}

        {members && <NewestMembers members={members} />}

        {totals && (
          <div className="grid items-start gap-4 md:max-xl:grid-cols-2">
            <Panel title="Team and accounts">
              <dl className="grid grid-cols-2 gap-2">
                {(
                  [
                    ["Staff", totals.staff],
                    ["Creators", totals.creators],
                    ["Suspended", totals.suspended],
                    ["Banned", totals.banned],
                  ] as const
                ).map(([label, n]) => (
                  <div key={label} className="rounded-xl bg-white/[0.03] px-3.5 py-3">
                    <dt className="text-[12px] text-white/55">{label}</dt>
                    <dd className="mt-0.5 font-display text-[1.35rem] font-bold tabular-nums">{n}</dd>
                  </div>
                ))}
              </dl>
            </Panel>
            <Panel
              title="Recent activity"
              action={
                !!activity?.items.length && (
                  <Link href="/admin/audit" className="shrink-0 text-[12.5px] text-white/60 underline-offset-2 hover:text-white hover:underline">
                    See all
                  </Link>
                )
              }
            >
              <ActivityList items={activity?.items ?? []} empty="Nothing yet. Permission changes, suspensions and bans show up here." />
            </Panel>
          </div>
        )}
      </div>
    </>
  );
}

async function MyAnalytics({ actor, page, seesUsers }: { actor: Awaited<ReturnType<typeof requireAdmin>>; page: number; seesUsers: boolean }) {
  const [stats, { items, total }, members, team] = await Promise.all([getCreatorStats(actor.id), listItemStats(actor.id, page), seesUsers ? latestMembers() : null, teamInvite(actor)]);
  return (
    <>
      <AdminHeading title="My analytics" text={`Hi, ${actor.name}. How your uploads are doing: views, downloads and valid downloads, by day and by month.`} />
      {team.can && !team.here && <TeamJoinCard state={team} back="/admin" className="mt-6" />}
      <div className="mt-6">
        <CreatorStatsView
          stats={stats}
          items={items}
          total={total}
          page={page}
          pages={Math.ceil(total / STATS_PAGE)}
          pageHref={(p) => listHref("/admin", { page: p > 1 ? p : null })}
          owner={false}
        />
      </div>
      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <YourAccess permissions={actor.permissions} />
        {members && <NewestMembers members={members} />}
      </div>
    </>
  );
}

/** Staff / creator ko saaf dikhe ki use kya-kya mila hai */
function YourAccess({ permissions }: { permissions: readonly Permission[] }) {
  return (
    <Panel title="Your access" text="The owner decides what you can do here. Ask them if something is missing.">
      <ul className="grid gap-2 sm:grid-cols-2">
        {permissionLabels(permissions).map((label) => (
          <li key={label} className="flex items-center gap-2.5 rounded-xl bg-white/[0.03] px-3.5 py-3 text-[13px] text-white/85">
            <Check className="size-4 shrink-0 text-accent-300" />
            {label}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function NewestMembers({ members }: { members: Awaited<ReturnType<typeof latestMembers>> }) {
  return (
    <Panel title="Newest members" text="Latest people to log in for the first time.">
      <ul className="divide-y divide-white/[0.06]">
        {members.map((m) => (
          <li key={m.id}>
            <Link href={`/admin/users/${m.id}`} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-white/[0.04]">
              <UserAvatar user={m} className="size-9 shrink-0" />
              <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-white/90">{m.name}</span>
              <RoleTag role={m.role} status={m.status} />
              <span className="w-16 shrink-0 text-right font-mono text-[11px] text-white/50">{m.joined}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
