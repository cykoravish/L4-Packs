import type { Metadata } from "next";
import { AdminHeading } from "@/components/admin/admin-bits";
import { BackLink } from "@/components/admin/back-link";
import { FeaturedEditor } from "@/components/admin/featured-editor";
import { listFeatured } from "@/db/queries/featured";
import { requireAdmin } from "@/lib/guard";

export const metadata: Metadata = { title: "Homepage" };

/** Homepage pe kya aage dikhe. Khaali chhodo toh site sabse zyada download hone wale khud dikhati hai. */
export default async function HomepagePage() {
  await requireAdmin("content.manage");
  const { spotlight, library } = await listFeatured();
  return (
    <>
      <BackLink href="/admin/content">All content</BackLink>
      <AdminHeading title="Homepage" text="Choose what visitors see first. An empty list fills itself with the most downloaded. Your choices show up once the site runs on real content." />
      <div className="mt-6 grid items-start gap-4 xl:grid-cols-2">
        <FeaturedEditor slot="spotlight" saved={spotlight} />
        <FeaturedEditor slot="library" saved={library} />
      </div>
    </>
  );
}
