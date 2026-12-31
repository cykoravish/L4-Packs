import type { Metadata } from "next";
import { ChevronRight } from "lucide-react";
import { AdminHeading, RoleTag } from "@/components/admin/admin-bits";
import { AdminLink as Link } from "@/components/admin/admin-link";
import { AdminSearch } from "@/components/admin/admin-search";
import { FilterChips, listHref, ListToolbar, Pager, parsePage, parseQuery } from "@/components/admin/list-controls";
import { EmptyState } from "@/components/admin/member-list";
import { UserAvatar } from "@/components/layout/user-menu";
import { APPLICATIONS_PER_PAGE, listApplications } from "@/db/queries/applications";
import { packPermissions } from "@/lib/permissions";
import type { ApplicationStatus } from "@/lib/application-rules";
import { requireAdmin } from "@/lib/guard";
import { formatDay } from "@/lib/utils";

export const metadata: Metadata = { title: "Applications" };

const PATH = "/admin/applications";
const statusLabels: [ApplicationStatus, string][] = [
  ["pending", "Waiting"],
  ["approved", "Approved"],
  ["rejected", "Rejected"],
];
const catName = (id: string) => packPermissions[`upload.pack.${id}` as keyof typeof packPermissions] ?? id;

/** Creator applications (client spec §3). Waiting wali purani pehle, taaki koi chhoot na jaaye. */
export default async function ApplicationsPage({ searchParams }: PageProps<"/admin/applications">) {
  const actor = await requireAdmin("owner");
  const params = await searchParams;
  const status: ApplicationStatus = params.status === "approved" || params.status === "rejected" ? params.status : "pending";
  const q = parseQuery(params.q);
  const page = parsePage(params.page);
  const { items, total, counts } = await listApplications(actor, { status, q, page });
  const statusParam = (s: ApplicationStatus) => (s === "pending" ? null : s);

  return (
    <>
      <AdminHeading title="Applications" text="People who applied as creators. Open one to look at their work and choose what they can upload." />

      <ListToolbar
        chips={
          <FilterChips
            label="Filter applications"
            items={statusLabels.map(([s, label]) => ({ label, href: listHref(PATH, { status: statusParam(s), q }), on: s === status, count: counts[s] }))}
          />
        }
        search={<AdminSearch q={q} path={PATH} keep={{ status: statusParam(status) }} label="Search applications" placeholder="Name" />}
      />

      <div className="mt-4">
        {items.length ? (
          <ul className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02]">
            {items.map((a) => (
              <li key={a.id}>
                <Link href={`${PATH}/${a.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-white/[0.03]">
                  <UserAvatar user={a.user} className="size-9 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[13.5px] font-medium text-white/90">{a.user.name}</span>
                      {a.user.role !== "user" && <RoleTag role={a.user.role} status={a.user.status} />}
                    </span>
                    <span className="mt-0.5 block truncate text-[12.5px] text-white/55">
                      {a.kindLabel}
                      {a.categories.length > 0 && `: ${a.categories.map(catName).join(", ")}`}
                    </span>
                  </span>
                  <span className="shrink-0 text-[12px] text-white/50 max-sm:hidden">{formatDay(a.at)}</span>
                  <ChevronRight className="size-4 shrink-0 text-white/30" />
                </Link>
              </li>
            ))}
          </ul>
        ) : q ? (
          <EmptyState title={`No one matches “${q}”`} text="Check the spelling, or look in the other lists." />
        ) : status === "pending" ? (
          <EmptyState title="No applications waiting" text="When someone applies on l4packs.com/creators/apply, it shows up here and you get an email." />
        ) : (
          <EmptyState title="Nothing here yet" text={`Applications you ${status === "approved" ? "approve" : "reject"} move here.`} />
        )}
      </div>

      <Pager page={page} pages={Math.ceil(total / APPLICATIONS_PER_PAGE)} href={(p) => listHref(PATH, { status: statusParam(status), q, page: p > 1 ? p : null })} />
    </>
  );
}
