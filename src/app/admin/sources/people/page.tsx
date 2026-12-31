import type { Metadata } from "next";
import { AdminHeading } from "@/components/admin/admin-bits";
import { AdminSearch } from "@/components/admin/admin-search";
import { BackLink } from "@/components/admin/back-link";
import { FilterChips, listHref, ListToolbar, Pager, parsePage, parseQuery } from "@/components/admin/list-controls";
import { EmptyState } from "@/components/admin/member-list";
import { PeopleList } from "@/components/admin/people-list";
import { FillMissing } from "@/components/admin/title-facts";
import { listPeople, PEOPLE_PER_PAGE } from "@/db/queries/people";
import { requireAdmin } from "@/lib/guard";

export const metadata: Metadata = { title: "Cast & crew" };
const PATH = "/admin/sources/people";

/** Actors, directors, studios: naam theek karo, do baar aaya insaan jodo (merge). Naye log title ke form se aate hain. */
export default async function PeoplePage({ searchParams }: PageProps<"/admin/sources/people">) {
  const actor = await requireAdmin("content.manage");
  const params = await searchParams;
  const q = parseQuery(params.q);
  const page = parsePage(params.page);
  const twins = params.view === "twins";
  const view = twins ? "twins" : null;
  const { people, total } = await listPeople(actor, { q, page, twins });
  return (
    <>
      <BackLink href="/admin/sources">Sources</BackLink>
      <AdminHeading title="Cast & crew" text="Everyone linked to your titles. Fix a name, or merge two profiles of the same person." />
      <div className="mt-6">
        <FillMissing />
      </div>
      <ListToolbar
        chips={
          <FilterChips
            label="Filter people"
            items={[
              { label: "Everyone", on: !twins, href: listHref(PATH, { q }) },
              { label: "Same name twice", on: twins, href: listHref(PATH, { q, view: "twins" }) },
            ]}
          />
        }
        search={<AdminSearch q={q} path={PATH} keep={{ view }} label="Search people" placeholder="Name" />}
      />
      <div className="mt-4">
        {people.length ? (
          <PeopleList people={people} />
        ) : (
          <EmptyState title={q ? `Nothing matches “${q}”` : twins ? "No duplicates" : "Nobody here yet"} text={q ? "Check the spelling." : twins ? "No two profiles share a name." : "They come from the titles you add."} />
        )}
      </div>
      <Pager page={page} pages={Math.ceil(total / PEOPLE_PER_PAGE)} href={(p) => listHref(PATH, { q, view, page: p > 1 ? p : null })} />
    </>
  );
}
