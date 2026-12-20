import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminHeading } from "@/components/admin/admin-bits";
import { BackLink } from "@/components/admin/back-link";
import { SponsorForm } from "@/components/admin/sponsor-form";
import { getDownloadSettingsFresh } from "@/db/queries/downloads";
import { getPromo } from "@/db/queries/promos";
import { requireAdmin } from "@/lib/guard";

export const metadata: Metadata = { title: "Sponsor" };

/** `new-site`, `new-gateway`, `site-3`, `gateway-2` */
export default async function SponsorPage({ params }: PageProps<"/admin/sponsors/[ref]">) {
  const actor = await requireAdmin("owner");
  const m = /^(new-)?(site|gateway)(?:-(\d{1,9}))?$/.exec((await params).ref);
  if (!m || !!m[1] === !!m[3]) notFound();
  const k = m[2] as "site" | "gateway";
  const [found, settings] = await Promise.all([m[3] ? getPromo(actor, k, Number(m[3])) : null, getDownloadSettingsFresh()]);
  if (m[3] && !found) notFound();
  const title = found ? (k === "site" ? "Edit card" : "Edit gateway sponsor") : k === "site" ? "New site card" : "New gateway sponsor";

  return (
    <>
      <BackLink href="/admin/sponsors">Sponsors &amp; ads</BackLink>
      <AdminHeading
        title={title}
        text={k === "site" ? "A card next to the pack lists on title and pack pages." : "Shown on the download page while the download gets ready."}
      />
      <div className="mt-6">
        {k === "site" ? (
          <SponsorForm k="site" item={(found?.row as never) ?? null} videoPreview={found?.videoPreview ?? null} countdown={settings.countdownSeconds} />
        ) : (
          <SponsorForm k="gateway" item={(found?.row as never) ?? null} videoPreview={found?.videoPreview ?? null} countdown={settings.countdownSeconds} />
        )}
      </div>
    </>
  );
}
