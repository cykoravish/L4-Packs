import type { Metadata } from "next";
import { AdminHeading } from "@/components/admin/admin-bits";
import { SiteSettingsForm } from "@/components/admin/site-settings-form";
import { getSiteSettingsFresh } from "@/db/queries/site-settings";
import { requireAdmin } from "@/lib/guard";
import { isOwner } from "@/lib/permissions";

export const metadata: Metadata = { title: "Settings" };

/** Site settings (Phase 6). Staff with `content.manage`: sirf announcement. Owner: maintenance, links, emails bhi. */
export default async function SettingsPage() {
  const actor = await requireAdmin("content.manage");
  const settings = await getSiteSettingsFresh();
  const owner = isOwner(actor);
  return (
    <>
      <AdminHeading
        title="Settings"
        text={owner ? "Site-wide things: the announcement bar, upload approval, maintenance mode, social links and the official emails." : "The announcement bar at the top of the site."}
      />
      <div className="mt-6">
        <SiteSettingsForm settings={settings} owner={owner} />
      </div>
    </>
  );
}
