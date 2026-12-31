import type { Metadata } from "next";
import { AdminHeading } from "@/components/admin/admin-bits";
import { AdminSearch } from "@/components/admin/admin-search";
import { FilterChips, listHref, ListToolbar, Pager, parsePage, parseQuery } from "@/components/admin/list-controls";
import { EmptyState, MemberList } from "@/components/admin/member-list";
import { isUserView, listUsers, USERS_PER_PAGE, userViewCounts, type UserView } from "@/db/queries/users";
import { requireAdmin } from "@/lib/guard";
import { isOwner } from "@/lib/permissions";

export const metadata: Metadata = { title: "Users" };

const PATH = "/admin/users";
const viewLabels: [UserView, string][] = [
  ["all", "Everyone"],
  ["users", "Members"],
  ["creators", "Creators"],
  ["staff", "Staff"],
  ["suspended", "Suspended"],
  ["banned", "Banned"],
];

export default async function UsersPage({ searchParams }: PageProps<"/admin/users">) {
  const actor = await requireAdmin("user.manage");
  const params = await searchParams;
  const view = isUserView(params.view) ? params.view : "all";
  const q = parseQuery(params.q);
  const page = parsePage(params.page);
  const owner = isOwner(actor);

  const [{ users, total }, counts] = await Promise.all([listUsers({ view, q, page, byEmail: owner }), userViewCounts()]);
  const viewParam = (v: UserView) => (v === "all" ? null : v);

  return (
    <>
      <AdminHeading
        title="Users"
        text={owner ? "Open someone to change their role, permissions or status." : "Open someone to suspend or ban their account."}
      />

      <ListToolbar
        chips={
          <FilterChips
            label="Filter users"
            items={viewLabels.map(([v, label]) => ({ label, href: listHref(PATH, { view: viewParam(v), q }), on: v === view, count: counts[v] }))}
          />
        }
        search={
          <AdminSearch
            q={q}
            path={PATH}
            keep={{ view: viewParam(view) }}
            label="Search users"
            placeholder={owner ? "Name, email or Discord ID" : "Name or Discord ID"}
          />
        }
      />

      <div className="mt-4">
        {users.length ? (
          <MemberList members={users} show="joined" />
        ) : q ? (
          <EmptyState title={`No one matches “${q}”`} text="Check the spelling, or look under Everyone." />
        ) : (
          <EmptyState title="No one here" text="There are no accounts in this list right now." />
        )}
      </div>

      <Pager
        page={page}
        pages={Math.ceil(total / USERS_PER_PAGE)}
        href={(p) => listHref(PATH, { view: viewParam(view), q, page: p > 1 ? p : null })}
      />
    </>
  );
}
