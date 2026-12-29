import type { Metadata } from "next";
import { AdminHeading, Panel } from "@/components/admin/admin-bits";
import { EmptyState, MemberList } from "@/components/admin/member-list";
import { AdminLink as Link } from "@/components/admin/admin-link";
import { listTeam, type Member } from "@/db/queries/users";
import { requireAdmin } from "@/lib/guard";
import { packPermissions, resourcePermissions, staffPermissions, trustPermissions, type Permission } from "@/lib/permissions";

export const metadata: Metadata = { title: "Roles & permissions" };

/** Do sawaalon ka jawab: team mein kaun hai, aur har permission kis-kis ke paas hai */
export default async function RolesPage() {
  await requireAdmin("owner");
  const team = await listTeam();
  const staff = team.filter((m) => m.role === "staff" || m.role === "owner");
  const hasStaff = staff.some((m) => m.role === "staff");

  return (
    <>
      <AdminHeading title="Roles & permissions" text="Nobody gets access unless you turn it on for them." />
      <div className="mt-6 grid items-start gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section aria-label="Staff" className="grid min-w-0 gap-3">
          <MemberList members={staff} show="permissions" />
          {!hasStaff && (
            <EmptyState title="No staff yet" text="Open a user, set their role to Staff and turn on what they can manage.">
              <Link href="/admin/users" className="inline-flex h-10 items-center rounded-xl bg-accent-400 px-4 text-[13.5px] font-semibold text-on-accent transition-colors hover:bg-accent-300">
                Find a user
              </Link>
            </EmptyState>
          )}
        </section>
        <Panel title="Who has what" text="Besides you. Approving uploads and changing roles are always owner only.">
          <Holders title="Staff tools" labels={staffPermissions} team={team} />
          <Holders title="Uploading" labels={trustPermissions} team={team} />
          <Holders title="Pack uploads" labels={packPermissions} team={team} />
          <Holders title="Creator kit uploads" labels={resourcePermissions} team={team} />
        </Panel>
      </div>
    </>
  );
}

function Holders({ title, labels, team }: { title: string; labels: Partial<Record<Permission, string>>; team: Member[] }) {
  return (
    <div className="mt-5 first:mt-0">
      <h3 className="text-[12.5px] font-medium text-white/55">{title}</h3>
      <ul className="mt-1 divide-y divide-white/[0.06]">
        {(Object.entries(labels) as [Permission, string][]).map(([p, label]) => {
          const holders = team.filter((m) => m.permissions.includes(p));
          return (
            <li key={p} className="flex items-baseline justify-between gap-4 py-2.5 text-[13px]">
              <span className="shrink-0 text-white/85">{label}</span>
              <span className="min-w-0 text-right text-white/50 wrap-anywhere">
                {holders.length
                  ? holders.map((m, i) => (
                      <span key={m.id}>
                        {i > 0 && ", "}
                        <Link href={`/admin/users/${m.id}`} className="text-white/75 underline-offset-2 hover:text-white hover:underline">
                          {m.name}
                        </Link>
                      </span>
                    ))
                  : "No one"}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
