import type { Metadata } from "next";
import { AdminHeading } from "@/components/admin/admin-bits";
import { AdminSearch } from "@/components/admin/admin-search";
import { FilterChips, listHref, Pager, parsePage, parseQuery } from "@/components/admin/list-controls";
import { EmptyState } from "@/components/admin/member-list";
import { RequestAdminList } from "@/components/admin/request-admin-list";
import { listAdminRequests, REQUESTS_PER_PAGE, type RequestFilter } from "@/db/queries/requests";
import { requireAdmin } from "@/lib/guard";
import { isRequestStatus } from "@/lib/request-rules";

export const metadata: Metadata = { title: "Requests" };

const PATH = "/admin/requests";
const chips: [RequestFilter, string][] = [
  ["open", "Queued"],
  ["in-progress", "Cutting now"],
  ["done", "Done"],
  ["rejected", "Rejected"],
  ["all", "All"],
];

/** Members ki pack requests (client spec §10). Queued → Cutting now → Done, ya Rejected (wajah ke saath). */
export default async function RequestsPage({ searchParams }: PageProps<"/admin/requests">) {
  const actor = await requireAdmin("request.manage");
  const params = await searchParams;
  const status: RequestFilter = params.status === "all" ? "all" : isRequestStatus(params.status) ? params.status : "open";
  const q = parseQuery(params.q);
  const page = parsePage(params.page);
  const { items, total, counts } = await listAdminRequests(actor, { status, q, page });
  const statusParam = status === "open" ? null : status;

  return (
    <>
      <AdminHeading title="Requests" text="What members want next. Priority requests (Premium and server boosters) sit at the top. Members see the status on the request page." />
      <div className="mt-6 space-y-3">
        <AdminSearch q={q} path={PATH} keep={{ status: statusParam }} label="Search requests" placeholder="Character, title or member" />
        <FilterChips label="Filter requests" items={chips.map(([s, label]) => ({ label, href: listHref(PATH, { status: s === "open" ? null : s, q }), on: s === status, count: counts[s] }))} />
      </div>
      <div className="mt-5">
        {items.length ? (
          <RequestAdminList items={items} />
        ) : q ? (
          <EmptyState title="No requests match" text="Try another name, or look in All." />
        ) : (
          <EmptyState title={status === "open" ? "The queue is empty" : "Nothing here yet"} text="Requests from the website (and later the Discord bot) show up here." />
        )}
      </div>
      <Pager page={page} pages={Math.ceil(total / REQUESTS_PER_PAGE)} href={(p) => listHref(PATH, { status: statusParam, q, page: p > 1 ? p : null })} />
    </>
  );
}
