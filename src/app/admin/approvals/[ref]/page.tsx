import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { UserAvatar } from "@/components/layout/user-menu";
import { AdminHeading, RoleTag } from "@/components/admin/admin-bits";
import { AdminLink as Link } from "@/components/admin/admin-link";
import { BackLink } from "@/components/admin/back-link";
import { ReviewPanel } from "@/components/admin/review-panel";
import { UploadMedia } from "@/components/admin/upload-media";
import { StatusTag } from "@/components/admin/upload-row";
import { getUpload } from "@/db/queries/review";
import { requireAdmin } from "@/lib/guard";
import { toAccess } from "@/lib/permissions";

export const metadata: Metadata = { title: "Review upload" };

/** Ek upload: asli file, saari details, duplicates, faisla */
export default async function ReviewPage({ params }: PageProps<"/admin/approvals/[ref]">) {
  await requireAdmin("owner");
  const { ref } = await params;
  const u = await getUpload(ref);
  if (!u) notFound();
  const open = u.status === "pending" || u.status === "rejected";

  return (
    <>
      <BackLink href="/admin/approvals">Upload approvals</BackLink>
      <AdminHeading title={u.title} text={[u.place, u.facts].filter(Boolean).join(", ")} action={<StatusTag status={u.status} />} />

      <div className="mt-6 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">
          <UploadMedia type={u.type} title={u.title} image={u.image} file={u.file} clipsUrl={u.clipsUrl} clips={u.clips} video={u.video} link={u.link} />
          <dl className="divide-y divide-white/[0.06] rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 max-lg:hidden">
            <Details rows={u.details} isNew={u.newName !== null} />
          </dl>
        </div>

        <aside className="min-w-0 space-y-3 lg:sticky lg:top-[72px]">
          <Link href={`/admin/users/${u.uploader.id}`} className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 transition-colors hover:border-white/15">
            <UserAvatar user={u.uploader} className="size-10 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-medium">{u.uploader.name}</span>
              <span className="block text-[12.5px] text-white/50">Uploaded {u.when}</span>
            </span>
            <RoleTag role={toAccess({ role: u.uploader.role }).role} />
          </Link>
          {u.reason && (
            <p className="rounded-2xl bg-rose-400/[0.08] p-4 text-[13px] leading-relaxed text-rose-100 wrap-anywhere">
              <b className="font-medium">{u.status === "rejected" ? "You rejected this:" : "Sent again. You rejected it before:"}</b> {u.reason}
            </p>
          )}
          {u.titleHidden && (
            <p className="rounded-2xl bg-white/[0.04] p-4 text-[13px] leading-relaxed text-white/70">{u.place} is hidden, so this stays off the site until you show the title in Sources.</p>
          )}
          {open ? (
            <ReviewPanel key={u.version} pick={{ ref: u.ref, version: u.version }} title={u.title} status={u.status} twins={u.twinList} duplicateNote={u.duplicateNote} />
          ) : (
            <p className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 text-[13.5px] text-white/65">This upload is already approved.</p>
          )}
        </aside>
        {/* Phone pe faisle ke neeche, warna button tak pahunchne mein bahut scroll */}
        <dl className="divide-y divide-white/[0.06] rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 lg:hidden">
          <Details rows={u.details} isNew={u.newName !== null} />
        </dl>
      </div>
    </>
  );
}

function Details({ rows, isNew }: { rows: [string, string][]; isNew: boolean }) {
  return rows.map(([label, value]) => (
    <div key={label} className="flex gap-4 py-2.5 text-[13.5px]">
      <dt className="w-32 shrink-0 text-white/50">{label}</dt>
      <dd className="min-w-0 text-white/90 wrap-anywhere">
        {value}
        {label === "Character" && isNew && <span className="text-white/50">, new, added when you approve</span>}
      </dd>
    </div>
  ));
}
