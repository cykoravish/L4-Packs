import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { AdminHeading } from "@/components/admin/admin-bits";
import { AdminLink as Link } from "@/components/admin/admin-link";
import { FlaggedList } from "@/components/admin/flagged-list";
import { EmptyState } from "@/components/admin/member-list";
import { FreshNotice } from "@/components/admin/user-controls";
import { listFlagged } from "@/db/queries/flagged";
import { isFresh, requireAdmin } from "@/lib/guard";
import { IP_LIMIT } from "@/lib/stats-rules";

export const metadata: Metadata = { title: "Flagged downloads" };

/**
 * Flagged downloads (client, 18 Dec): ek network se ek upload pe IP_LIMIT se zyada accounts. Reject nahi, owner tay kare.
 */
export default async function FlaggedPage() {
  const actor = await requireAdmin("owner");
  const groups = await listFlagged();

  return (
    <>
      <Link href="/admin/creators" className="inline-flex items-center gap-1.5 text-[13px] text-white/55 transition-colors hover:text-white">
        <ArrowLeft className="size-4" /> Creators
      </Link>
      <div className="mt-4">
        <AdminHeading
          title="Flagged downloads"
          text={`More than ${IP_LIMIT} accounts downloaded the same upload from one network in a day. They don't count as valid until you decide.`}
        />
      </div>
      {groups.length > 0 && !isFresh(actor) && <FreshNotice />}
      <div className="mt-6">
        {groups.length ? (
          <FlaggedList groups={groups} />
        ) : (
          <EmptyState title="Nothing flagged" text="Suspicious downloads show up here, grouped by upload, network and day." />
        )}
      </div>
    </>
  );
}
