import type { Metadata } from "next";
import { AdminHeading } from "@/components/admin/admin-bits";
import { AdminLink as Link } from "@/components/admin/admin-link";
import { AdminSearch } from "@/components/admin/admin-search";
import { ContentList } from "@/components/admin/content-list";
import { EmptyTrash } from "@/components/admin/empty-trash";
import { FilterSelects } from "@/components/admin/filter-selects";
import { FilterChips, listHref, ListToolbar, Pager, parsePage, parseQuery } from "@/components/admin/list-controls";
import { EmptyState } from "@/components/admin/member-list";
import { PreviewBackfill } from "@/components/admin/preview-backfill";
import { FreshNotice } from "@/components/admin/user-controls";
import { countContent, listContent } from "@/db/queries/content";
import { countMissingPreviews } from "@/db/queries/previews";
import { listCategories } from "@/db/queries/sources";
import { contentSorts, contentViews, isContentSort, type ContentView } from "@/lib/content-rules";
import { isFresh, requireAdmin } from "@/lib/guard";
import { isOwner } from "@/lib/permissions";
import { isUploadType, REVIEW_PAGE, uploadTypes, type UploadType } from "@/lib/review-rules";
import { formatSize } from "@/lib/utils";

export const metadata: Metadata = { title: "All content" };
const PATH = "/admin/content";
const empty: Record<ContentView, [string, string]> = {
  live: ["Nothing here yet", "Uploads show up here once they are published."],
  hidden: ["Nothing is hidden", "Hide an upload and it waits here until you put it back."],
  trash: ["The trash is empty", "Deleted uploads stay here until you restore them or delete them for good."],
};

/** Site ka saara content (client spec §9): chhupao, edit, delete, trash se wapas. Approval wale yahan nahi, woh apni queue mein. */
export default async function ContentPage({ searchParams }: PageProps<"/admin/content">) {
  const actor = await requireAdmin("content.manage");
  const owner = isOwner(actor);
  const params = await searchParams;
  const view: ContentView = params.view === "hidden" ? "hidden" : params.view === "trash" && owner ? "trash" : "live";
  const type = isUploadType(params.type) ? params.type : null;
  const categories = await listCategories();
  const category = categories.find((c) => c.id === params.category)?.id ?? null;
  const sort = isContentSort(params.sort) ? params.sort : "new";
  const q = parseQuery(params.q);
  const page = parsePage(params.page);
  const [{ items, total }, { count, trashSize }, missing] = await Promise.all([
    listContent({ view, type, category, sort, q, page }),
    countContent(),
    owner && view === "live" ? countMissingPreviews() : 0,
  ]);

  const keep = { view: view === "live" ? null : view, type, category, sort: sort === "new" ? null : sort };
  const views = (["live", "hidden", ...(owner ? ["trash"] : [])] as ContentView[]).map((v) => ({
    label: contentViews[v],
    href: listHref(PATH, { view: v === "live" ? null : v }),
    on: v === view,
    count: count(v),
  }));
  const types = (Object.keys(uploadTypes) as UploadType[]).filter((t) => count(view, t) > 0 || t === type);

  return (
    <>
      <AdminHeading
        title="All content"
        text="Everything published on L4."
        action={
          <Link href={`${PATH}/homepage`} className="inline-flex h-10 items-center rounded-xl border border-white/12 px-4 text-[13.5px] text-white/85 transition-colors hover:border-white/30 hover:text-white">
            Edit homepage
          </Link>
        }
      />
      <ListToolbar
        chips={<FilterChips label="Filter by status" items={views} />}
        search={
          (count(view) > 0 || q) && (
            <>
              <AdminSearch key={view} q={q} path={PATH} keep={keep} label="Search content" placeholder="Name, title or uploader" />
              <FilterSelects
                path={PATH}
                keep={{ view: keep.view, type, q }}
                selects={[
                  { name: "category", label: "Category", value: category ?? "", options: [["", "Every category"], ...categories.map((c): [string, string] => [c.id, c.plural])] },
                  { name: "sort", label: "Sort by", value: sort, options: Object.entries(contentSorts) as [string, string][] },
                ]}
              />
            </>
          )
        }
      >
        {types.length > 1 && (
          <FilterChips
            label="Filter by type"
            items={[
              { label: "Everything", href: listHref(PATH, { ...keep, type: null, q }), on: !type },
              ...types.map((t) => ({ label: uploadTypes[t], href: listHref(PATH, { ...keep, q, type: t }), on: t === type, count: count(view, t) })),
            ]}
          />
        )}
      </ListToolbar>

      {view === "live" && missing > 0 && <PreviewBackfill count={missing} />}

      {view === "trash" && count("trash") > 0 && (
        <>
          {!isFresh(actor) && <FreshNotice />}
          <EmptyTrash text={trashSize > 0 ? `These files use ${formatSize(trashSize)} of your storage.` : "Nothing in here uses your storage."} />
        </>
      )}

      {items.length ? (
        <ContentList key={`${view}-${type}-${category}-${sort}-${page}`} rows={items} view={view} owner={owner} />
      ) : (
        <div className="mt-6">
          {q || type || category ? <EmptyState title="No uploads match" text="Try another name, type or category." /> : <EmptyState title={empty[view][0]} text={empty[view][1]} />}
        </div>
      )}
      <Pager page={page} pages={Math.ceil(total / REVIEW_PAGE)} href={(p) => listHref(PATH, { ...keep, q, page: p > 1 ? p : null })} />
    </>
  );
}
