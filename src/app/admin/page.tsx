import { Check, Download, Eye, Hourglass, Upload, Users } from "lucide-react";
import { ActivityList, AdminHeading, Panel, RoleTag, StatCard } from "@/components/admin/admin-bits";
import { UserAvatar } from "@/components/layout/user-menu";
import { AdminLink as Link } from "@/components/admin/admin-link";
import { latestMembers, userTotals } from "@/db/queries/admin";
import { listAudit } from "@/db/queries/audit";
import { requireAdmin } from "@/lib/guard";
import { can, isOwner, staffPermissions, uploadPermissions } from "@/lib/permissions";

/**
 * Overview (client spec §8). Sirf asli numbers: jo abhi track nahi hota (uploads, downloads, views,
 * approvals) wahan "—" + kab shuru hoga. DB ke packs abhi demo hain, unki ginti yahan nahi dikhate.
 */
export default async function AdminOverview() {
  const actor = await requireAdmin();
  const owner = isOwner(actor);
  const seesUsers = can(actor, "user.manage");
  const [totals, members, activity] = await Promise.all([
    owner ? userTotals() : null,
    seesUsers ? latestMembers() : null,
    owner ? listAudit({ limit: 6 }) : null,
  ]);

  return (
    <>
      <AdminHeading
        title={`Hi, ${actor.name}`}
        text={owner ? "Here is what is happening on L4Packs." : "This is your part of the L4 admin panel."}
      />

      {totals && (
        <section aria-label="Totals" className="mt-7 grid grid-cols-2 gap-3 xl:grid-cols-5">
          <StatCard
            className="max-xl:col-span-2"
            icon={<Users />}
            label="Total users"
            value={totals.total}
            note={totals.newThisWeek > 0 ? `+${totals.newThisWeek} this week` : "No new users this week"}
          />
          <StatCard icon={<Upload />} label="Uploads" note="Counts once uploads open" />
          <StatCard icon={<Download />} label="Downloads" note="Counts once downloads are live" />
          <StatCard icon={<Eye />} label="Views" note="Counts once real packs are live" />
          <StatCard icon={<Hourglass />} label="Approvals" note="Starts with creator uploads" />
        </section>
      )}

      <div className={`grid items-start gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] ${owner ? "mt-4" : "mt-7"}`}>
        {!owner && <YourAccess permissions={actor.permissions} />}

        {members && (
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
        )}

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

/** Staff / creator ko saaf dikhe ki use kya-kya mila hai */
function YourAccess({ permissions }: { permissions: readonly string[] }) {
  const granted = Object.entries({ ...uploadPermissions, ...staffPermissions }).filter(([p]) => permissions.includes(p));
  return (
    <Panel title="Your access" text="The owner decides what you can do here. Ask them if something is missing.">
      <ul className="grid gap-2 sm:grid-cols-2">
        {granted.map(([p, label]) => (
          <li key={p} className="flex items-center gap-2.5 rounded-xl bg-white/[0.03] px-3.5 py-3 text-[13px] text-white/85">
            <Check className="size-4 shrink-0 text-accent-300" />
            {p.startsWith("upload.") ? `Upload: ${label}` : label}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
