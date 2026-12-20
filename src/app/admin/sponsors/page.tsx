import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { AdminHeading, Panel } from "@/components/admin/admin-bits";
import { AdminLink } from "@/components/admin/admin-link";
import { SponsorList } from "@/components/admin/sponsor-list";
import { button } from "@/components/admin/sponsor-bits";
import { listPromos } from "@/db/queries/promos";
import { getDownloadSettingsFresh } from "@/db/queries/downloads";
import { requireAdmin } from "@/lib/guard";

export const metadata: Metadata = { title: "Sponsors & ads" };

/**
 * Do alag system (client, 19 Dec): site ke cards (title / pack page ki rail) aur download gateway ke sponsors.
 * Har ek on / off, views + clicks (7 din aur kul). Sirf owner.
 */
export default async function SponsorsPage() {
  const actor = await requireAdmin("owner");
  const [{ site, gateway, today }, settings] = await Promise.all([listPromos(actor), getDownloadSettingsFresh()]);
  const liveGateway = gateway.some((g) => g.enabled === 1 && (!g.startsOn || g.startsOn <= today) && (!g.endsOn || g.endsOn >= today));

  return (
    <>
      <AdminHeading title="Sponsors & ads" text="Cards next to the pack lists, and the sponsor on the download page. Views count when a card is on screen, clicks when someone opens the link." />
      <div className="mt-6 space-y-5">
        <Panel
          title="Site cards"
          text="Shown on title and pack pages (right side on big screens, under the list on phones), in this order."
          action={
            <AdminLink href="/admin/sponsors/new-site" className={button}>
              <Plus className="size-4" /> Add a card
            </AdminLink>
          }
        >
          <SponsorList k="site" items={site} today={today} />
        </Panel>
        <Panel
          title="Download gateway"
          text="Shown while the download gets ready. With more than one, each download picks one (higher “how often” = picked more)."
          action={
            <AdminLink href="/admin/sponsors/new-gateway" className={button}>
              <Plus className="size-4" /> Add a sponsor
            </AdminLink>
          }
        >
          {!settings.gatewayEnabled ? (
            <p className="mb-3 rounded-xl bg-amber-300/10 px-3.5 py-2.5 text-[13px] text-amber-100">
              The gateway is off, so nobody sees these right now.{" "}
              <AdminLink href="/admin/gateway" className="font-medium underline underline-offset-2">
                Download gateway settings
              </AdminLink>
            </p>
          ) : (
            !liveGateway && (
              <p className="mb-3 rounded-xl bg-amber-300/10 px-3.5 py-2.5 text-[13px] text-amber-100">
                No sponsor is on right now, so downloads start without a wait.
              </p>
            )
          )}
          <SponsorList k="gateway" items={gateway} today={today} />
        </Panel>
      </div>
    </>
  );
}
