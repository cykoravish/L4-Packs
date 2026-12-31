import type { Metadata } from "next";
import { CloudUpload } from "lucide-react";
import { primaryBtn } from "@/components/site/button-styles";
import { AdminHeading } from "@/components/admin/admin-bits";
import { AdminLink as Link } from "@/components/admin/admin-link";
import { AdminSearch } from "@/components/admin/admin-search";
import { FilterChips, listHref, ListToolbar, Pager, parsePage, parseQuery } from "@/components/admin/list-controls";
import { EmptyState } from "@/components/admin/member-list";
import { MyUploads } from "@/components/admin/my-uploads";
import { countUploads, listUploads } from "@/db/queries/review";
import { uploadSections } from "@/lib/admin-nav";
import { requireAdmin } from "@/lib/guard";
import type { PackStatus } from "@/lib/pack-rules";
import { isOwner } from "@/lib/permissions";
import { REVIEW_PAGE } from "@/lib/review-rules";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "My uploads" };
const PATH = "/admin/uploads";
const tabs: [PackStatus, string][] = [
  ["pending", "Waiting"],
  ["published", "Approved"],
  ["rejected", "Rejected"],
];

/** Apne uploads aur unka haal (client spec §5): waiting, approved, rejected + wajah. Edit sirf approve hone se pehle. */
export default async function MyUploadsPage({ searchParams }: PageProps<"/admin/uploads">) {
  const actor = await requireAdmin("upload.any");
  const params = await searchParams;
  const status = tabs.find(([s]) => s === params.status)?.[0] ?? null;
  const q = parseQuery(params.q);
  const page = parsePage(params.page);
  const [{ items, total }, count] = await Promise.all([listUploads({ status, userId: actor.id, q, page }), countUploads(actor.id)]);
  const upload = uploadSections(actor)[0]?.href;
  const uploadButton = upload && (
    <Link href={upload} className={cn(primaryBtn, "h-10")}>
      <CloudUpload className="size-4" /> Upload
    </Link>
  );

  return (
    <>
      <AdminHeading title="My uploads" text={isOwner(actor) ? "Everything you uploaded yourself." : "The owner reviews every upload. You can edit yours until it's approved."} action={count(null) > 0 && uploadButton} />
      {count(null) === 0 ? (
        <div className="mt-6">
          <EmptyState title="Nothing uploaded yet" text="Your packs and kit files show up here, with their approval status.">
            {uploadButton}
          </EmptyState>
        </div>
      ) : (
        <>
          <ListToolbar
            chips={
              <FilterChips
                label="Filter by status"
                items={[
                  { label: "All", href: listHref(PATH, { q }), on: !status, count: count(null) },
                  ...tabs.map(([s, label]) => ({ label, href: listHref(PATH, { q, status: s }), on: s === status, count: count(s) })),
                ]}
              />
            }
            search={<AdminSearch q={q} path={PATH} keep={{ status }} label="Search my uploads" placeholder="Name or title" />}
          />
          {items.length ? (
            <MyUploads rows={items} owner={isOwner(actor)} />
          ) : (
            <div className="mt-6">
              <EmptyState title="No uploads match" text={q ? "Try another name." : "Nothing has this status right now."} />
            </div>
          )}
          <Pager page={page} pages={Math.ceil(total / REVIEW_PAGE)} href={(p) => listHref(PATH, { status, q, page: p > 1 ? p : null })} />
        </>
      )}
    </>
  );
}
