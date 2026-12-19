import type { Metadata } from "next";
import { ChevronRight } from "lucide-react";
import { UserAvatar } from "@/components/layout/user-menu";
import { AdminHeading, RoleTag } from "@/components/admin/admin-bits";
import { AdminLink as Link } from "@/components/admin/admin-link";
import { EmptyState } from "@/components/admin/member-list";
import { flaggedCount } from "@/db/queries/flagged";
import { listCreatorStats } from "@/db/queries/stats";
import { requireAdmin } from "@/lib/guard";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Creators" };
const fmt = (n: number) => n.toLocaleString("en-US");

/**
 * Har creator ka overview (client, 17 Dec): uploads ka haal + views / downloads / valid downloads. Isme wo sab hain
 * jo creator hain ya jinhone kuch upload kiya (owner + staff bhi). Row → us creator ki analytics; permissions wahan se.
 */
export default async function CreatorsPage() {
  await requireAdmin("owner");
  const [creators, flagged] = await Promise.all([listCreatorStats(), flaggedCount()]);
  const pick = (
    <Link href="/admin/users?view=creators" className="inline-flex h-10 items-center rounded-xl border border-white/12 px-4 text-[13.5px] text-white/85 transition-colors hover:border-white/30 hover:text-white">
      Permissions
    </Link>
  );

  return (
    <>
      <AdminHeading title="Creators" text="Everyone who uploads, with their uploads, views and downloads. Open one for the full numbers." action={pick} />
      <Link
        href="/admin/creators/flagged"
        className={cn(
          "mt-6 flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-[13.5px] transition-colors",
          flagged > 0 ? "bg-amber-300/10 text-amber-100 hover:bg-amber-300/15" : "border border-white/[0.07] text-white/60 hover:text-white",
        )}
      >
        <span>{flagged > 0 ? `${flagged === 1 ? "1 flagged download" : `${flagged} flagged downloads`} waiting for you` : "Flagged downloads: nothing to review"}</span>
        <ChevronRight className="size-4 shrink-0" />
      </Link>
      <div className="mt-4">
        {creators.length ? (
          <ul className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02]">
            {creators.map((c) => {
              const numbers: [string, number][] = [
                ["Published", c.published],
                ["Waiting", c.pending],
                ["Views", c.views],
                ["Downloads", c.downloads],
                ["Valid", c.valid],
              ];
              return (
                <li key={c.id} className="@container">
                  <Link href={`/admin/creators/${c.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-2.5 px-4 py-3 transition-colors hover:bg-white/[0.03]">
                    <UserAvatar user={c} className="size-9 shrink-0" />
                    <span className="min-w-0 flex-1 basis-32">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-[13.5px] font-medium text-white/90">{c.name}</span>
                        <RoleTag role={c.role} status={c.status} />
                      </span>
                      <span className="mt-0.5 block text-[12px] text-white/50">
                        {c.total === 1 ? "1 upload" : `${fmt(c.total)} uploads`}
                        {c.rejected > 0 && `, ${fmt(c.rejected)} rejected`}
                      </span>
                    </span>
                    <dl className="grid w-full grid-cols-5 gap-2 @2xl:w-auto @2xl:gap-4">
                      {numbers.map(([label, n]) => (
                        <div key={label} className="@2xl:w-[4.5rem] @2xl:text-right">
                          <dt className="text-[11px] text-white/45">{label}</dt>
                          <dd className={cn("text-[14px] font-medium tabular-nums", n === 0 && "text-white/35")}>{fmt(n)}</dd>
                        </div>
                      ))}
                    </dl>
                    <ChevronRight className="size-4 shrink-0 text-white/30 @max-2xl:hidden" />
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState title="No creators yet" text="Open a user, set their role to Creator and turn on what they can upload.">
            <Link href="/admin/users" className="inline-flex h-10 items-center rounded-xl bg-accent-400 px-4 text-[13.5px] font-semibold text-on-accent transition-colors hover:bg-accent-300">
              Find a user
            </Link>
          </EmptyState>
        )}
      </div>
    </>
  );
}
