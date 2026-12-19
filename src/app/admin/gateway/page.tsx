import type { Metadata } from "next";
import { AdminHeading } from "@/components/admin/admin-bits";
import { DownloadSettingsForm } from "@/components/admin/download-settings-form";
import { getDownloadSettingsFresh } from "@/db/queries/downloads";
import { requireAdmin } from "@/lib/guard";

export const metadata: Metadata = { title: "Download gateway" };

/** Gateway + free limit (client spec §6, Phase 5). Sponsor kaunsa dikhe woh "Sponsors & ads" mein aayega (Phase 6). */
export default async function GatewayPage() {
  await requireAdmin("owner");
  const settings = await getDownloadSettingsFresh();
  return (
    <>
      <AdminHeading title="Download gateway" text="The sponsor wait before each download, and how many free downloads members get." />
      <div className="mt-6 max-w-2xl">
        <DownloadSettingsForm settings={settings} />
      </div>
    </>
  );
}
