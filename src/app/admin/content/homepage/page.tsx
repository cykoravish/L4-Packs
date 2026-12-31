import type { Metadata } from "next";
import { AdminHeading } from "@/components/admin/admin-bits";
import { BackLink } from "@/components/admin/back-link";
import { FeaturedEditor } from "@/components/admin/featured-editor";
import { listFeatured } from "@/db/queries/featured";
import { requireAdmin } from "@/lib/guard";

export const metadata: Metadata = { title: "Homepage" };

/** Homepage ki category rows mein kaunse titles pehle. Trending, naye titles aur baaki rows khud banti hain. */
export default async function HomepagePage() {
  await requireAdmin("content.manage");
  const saved = await listFeatured();
  return (
    <>
      <BackLink href="/admin/content">All content</BackLink>
      <AdminHeading title="Homepage" text="Titles you pick here come first in their category on the homepage. The rest are sorted by downloads." />
      <div className="mt-6 max-w-5xl">
        <FeaturedEditor saved={saved} />
      </div>
    </>
  );
}
