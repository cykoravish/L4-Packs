import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, KeyRound } from "lucide-react";
import { UserAvatar } from "@/components/layout/user-menu";
import { RoleTag } from "@/components/admin/admin-bits";
import { AdminLink as Link } from "@/components/admin/admin-link";
import { CreatorStatsView } from "@/components/admin/creator-stats";
import { listHref, parsePage } from "@/components/admin/list-controls";
import { getCreatorHead, getCreatorStats, listItemStats, STATS_PAGE } from "@/db/queries/stats";
import { requireAdmin } from "@/lib/guard";

export const metadata: Metadata = { title: "Creator" };

/** Ek creator ki poori analytics, sirf owner (client: "i should be able to see everyone's") */
export default async function CreatorPage({ params, searchParams }: PageProps<"/admin/creators/[id]">) {
  await requireAdmin("owner");
  const { id } = await params;
  const page = parsePage((await searchParams).page);
  const [head, stats, { items, total }] = await Promise.all([getCreatorHead(id), getCreatorStats(id), listItemStats(id, page)]);
  if (!head) notFound();
  const path = `/admin/creators/${id}`;

  return (
    <>
      <Link href="/admin/creators" className="inline-flex items-center gap-1.5 text-[13px] text-white/55 transition-colors hover:text-white">
        <ArrowLeft className="size-4" /> Creators
      </Link>
      <header className="mt-4 flex flex-wrap items-center gap-4">
        <UserAvatar user={head} className="size-14 shrink-0 text-[20px]" />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[clamp(1.4rem,2.4vw,1.8rem)] leading-tight font-bold tracking-[-0.03em] wrap-anywhere">{head.name}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-white/55">
            {head.role === "user" ? "Member" : <RoleTag role={head.role} />}
            {head.status !== "active" && <RoleTag role={head.role} status={head.status} />}
          </p>
        </div>
        <Link
          href={`/admin/users/${id}`}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/12 px-4 text-[13.5px] text-white/85 transition-colors hover:border-white/30 hover:text-white"
        >
          <KeyRound className="size-4" /> Permissions
        </Link>
      </header>
      <div className="mt-6">
        <CreatorStatsView
          stats={stats}
          items={items}
          total={total}
          page={page}
          pages={Math.ceil(total / STATS_PAGE)}
          pageHref={(p) => listHref(path, { page: p > 1 ? p : null })}
          owner
        />
      </div>
    </>
  );
}
