import type { Metadata } from "next";
import { AdminHeading } from "@/components/admin/admin-bits";
import { AdminLink } from "@/components/admin/admin-link";
import { AdminSearch } from "@/components/admin/admin-search";
import { FilterChips, listHref, ListToolbar, Pager, parsePage, parseQuery } from "@/components/admin/list-controls";
import { EmptyState } from "@/components/admin/member-list";
import { ReportAdminList } from "@/components/admin/report-admin-list";
import { listReports, REPORTS_PER_PAGE, type ReportFilter, type ReportKindFilter } from "@/db/queries/reports";
import { requireAdmin } from "@/lib/guard";
import { isOwner } from "@/lib/permissions";
import { isReportStatus } from "@/lib/report-rules";

export const metadata: Metadata = { title: "Reports" };

const PATH = "/admin/reports";
const statusChips: [ReportFilter, string][] = [
  ["open", "Open"],
  ["resolved", "Fixed"],
  ["dismissed", "Dismissed"],
  ["all", "All"],
];
const kindChips: [ReportKindFilter, string][] = [
  ["all", "Everything"],
  ["problem", "Pack problems"],
  ["copyright", "Copyright notices"],
];

/**
 * Pack page ke "Report a problem" + /dmca ke copyright notices (Phase 6). `?pack=<id>` = ek pack ki poori history.
 * Staff (`report.manage`) sirf pack problems dekhta hai; copyright notices (personal data + legal) sirf owner.
 */
export default async function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  const actor = await requireAdmin("report.manage");
  const owner = isOwner(actor);
  const params = await searchParams;
  const status: ReportFilter = params.status === "all" ? "all" : isReportStatus(params.status) ? params.status : "open";
  const kind: ReportKindFilter = owner && (params.kind === "problem" || params.kind === "copyright") ? params.kind : "all";
  const pack = Number(params.pack) > 0 ? Math.floor(Number(params.pack)) : null;
  const q = parseQuery(params.q);
  const page = parsePage(params.page);
  const { items, total, counts } = await listReports(actor, { status, kind, q, page, pack });
  const keep = { status: status === "open" ? null : status, kind: kind === "all" ? null : kind, pack: pack ? String(pack) : null };

  return (
    <>
      <AdminHeading
        title="Reports"
        text={
          owner
            ? "Problems members found on packs, and copyright notices from the DMCA page. Fix or remove the pack, then mark the report."
            : "Problems members found on packs. Fix the pack (or tell the owner), then mark the report."
        }
      />
      <ListToolbar
        chips={<FilterChips label="Filter by status" items={statusChips.map(([s, label]) => ({ label, href: listHref(PATH, { ...keep, status: s === "open" ? null : s, q }), on: s === status, count: counts[s] }))} />}
        search={<AdminSearch q={q} path={PATH} keep={keep} label="Search reports" placeholder="Pack, details or name" />}
      >
        {pack && (
          <p className="text-[13px] text-white/60">
            Showing every report for pack #{pack}.{" "}
            <AdminLink href={listHref(PATH, { ...keep, pack: null })} className="text-accent-300 hover:text-accent-200">
              Show all packs
            </AdminLink>
          </p>
        )}
        {owner && <FilterChips label="Filter by type" items={kindChips.map(([k, label]) => ({ label, href: listHref(PATH, { ...keep, kind: k === "all" ? null : k, q }), on: k === kind }))} />}
      </ListToolbar>
      <div className="mt-5">
        {items.length ? (
          <ReportAdminList items={items} owner={owner} />
        ) : q ? (
          <EmptyState title="No reports match" text="Try another name, or look in All." />
        ) : (
          <EmptyState title={status === "open" ? "No open reports" : "Nothing here yet"} text="Reports from the pack pages (and copyright notices) show up here." />
        )}
      </div>
      <Pager page={page} pages={Math.ceil(total / REPORTS_PER_PAGE)} href={(p) => listHref(PATH, { ...keep, q, page: p > 1 ? p : null })} />
    </>
  );
}
