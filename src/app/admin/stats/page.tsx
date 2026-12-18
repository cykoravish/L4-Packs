import type { Metadata } from "next";
import { AdminHeading } from "@/components/admin/admin-bits";
import { CreatorStatsView } from "@/components/admin/creator-stats";
import { listHref, parsePage } from "@/components/admin/list-controls";
import { getCreatorStats, listItemStats, STATS_PAGE } from "@/db/queries/stats";
import { requireAdmin } from "@/lib/guard";
import { isOwner } from "@/lib/permissions";

export const metadata: Metadata = { title: "My analytics" };
const PATH = "/admin/stats";

/** Creator ki apni analytics (client: creators sirf apni dekhein). Data hamesha actor.id ka, URL se koi id nahi aati. */
export default async function MyStatsPage({ searchParams }: PageProps<"/admin/stats">) {
  const actor = await requireAdmin("upload.any");
  const page = parsePage((await searchParams).page);
  const [stats, { items, total }] = await Promise.all([getCreatorStats(actor.id), listItemStats(actor.id, page)]);

  return (
    <>
      <AdminHeading title="My analytics" text="How your uploads are doing: views, downloads and valid downloads, by day and by month." />
      <div className="mt-6">
        <CreatorStatsView
          stats={stats}
          items={items}
          total={total}
          page={page}
          pages={Math.ceil(total / STATS_PAGE)}
          pageHref={(p) => listHref(PATH, { page: p > 1 ? p : null })}
          owner={isOwner(actor)}
        />
      </div>
    </>
  );
}
