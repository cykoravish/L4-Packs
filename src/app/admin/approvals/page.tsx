import type { Metadata } from "next";
import { AdminHeading } from "@/components/admin/admin-bits";
import { AdminLink as Link } from "@/components/admin/admin-link";
import { AdminSearch } from "@/components/admin/admin-search";
import { ApprovalQueue } from "@/components/admin/approval-queue";
import { FilterChips, listHref, ListToolbar, Pager, parsePage, parseQuery } from "@/components/admin/list-controls";
import { EmptyState } from "@/components/admin/member-list";
import { countUploads, listUploads } from "@/db/queries/review";
import { waitingTitles } from "@/db/queries/sources";
import { requireAdmin } from "@/lib/guard";
import { isUploadType, REVIEW_PAGE, uploadTypes, type UploadType } from "@/lib/review-rules";

export const metadata: Metadata = { title: "Upload approvals" };
const PATH = "/admin/approvals";

/** Creators ke uploads jo owner ka wait kar rahe hain (client spec §4). Sabse purana pehle. Faisla sirf owner ka. */
export default async function ApprovalsPage({ searchParams }: PageProps<"/admin/approvals">) {
  await requireAdmin("owner");
  const params = await searchParams;
  const rejected = params.status === "rejected";
  const type = isUploadType(params.type) ? params.type : null;
  const q = parseQuery(params.q);
  const page = parsePage(params.page);
  const status = rejected ? "rejected" : "pending";
  const [{ items, total }, count, titles] = await Promise.all([listUploads({ status, type, q, page, oldestFirst: !rejected, twins: true }), countUploads(), waitingTitles()]);

  const keep = { status: rejected ? "rejected" : null, type };
  const types = (Object.keys(uploadTypes) as UploadType[]).filter((t) => count(status, t) > 0 || t === type);

  return (
    <>
      <AdminHeading title="Upload approvals" text="Nothing from your creators goes live until you approve it here." />
      {titles > 0 && (
        <p className="mt-6 rounded-2xl bg-amber-300/[0.08] px-4 py-3 text-[13.5px] leading-relaxed text-amber-100">
          {titles === 1 ? "1 new title is" : `${titles} new titles are`} waiting for approval too.{" "}
          <Link href="/admin/sources?view=waiting" className="font-medium underline underline-offset-2">
            {titles === 1 ? "Open it" : "Open them"}
          </Link>
        </p>
      )}
      <ListToolbar
        chips={
          <FilterChips
            label="Filter by status"
            items={[
              { label: "Waiting", href: PATH, on: !rejected, count: count("pending") },
              { label: "Rejected", href: listHref(PATH, { status: "rejected" }), on: rejected, count: count("rejected") },
            ]}
          />
        }
        search={<AdminSearch key={status} q={q} path={PATH} keep={keep} label="Search uploads" placeholder="Name, title or uploader" />}
      >
        {types.length > 1 && (
          <FilterChips
            label="Filter by type"
            items={[
              { label: "Everything", href: listHref(PATH, { status: keep.status, q }), on: !type },
              ...types.map((t) => ({ label: uploadTypes[t], href: listHref(PATH, { status: keep.status, q, type: t }), on: t === type, count: count(status, t) })),
            ]}
          />
        )}
      </ListToolbar>

      {items.length ? (
        <ApprovalQueue key={`${status}-${type}-${page}`} rows={items} rejected={rejected} />
      ) : (
        <div className="mt-6">
          {q || type ? (
            <EmptyState title="No uploads match" text="Try another name or type." />
          ) : rejected ? (
            <EmptyState title="Nothing is rejected" text="Uploads you reject stay here until the uploader fixes or deletes them." />
          ) : (
            <EmptyState title="All caught up" text="When a creator uploads something, it waits here for you." />
          )}
        </div>
      )}
      <Pager page={page} pages={Math.ceil(total / REVIEW_PAGE)} href={(p) => listHref(PATH, { ...keep, q, page: p > 1 ? p : null })} />
    </>
  );
}
