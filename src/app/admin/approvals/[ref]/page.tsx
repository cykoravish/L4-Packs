import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AdminLink as Link } from "@/components/admin/admin-link";
import { BackLink } from "@/components/admin/back-link";
import { ReviewPanel } from "@/components/admin/review-panel";
import { SideNote, UploadView } from "@/components/admin/upload-view";
import { getUpload } from "@/db/queries/review";
import { requireAdmin } from "@/lib/guard";

export const metadata: Metadata = { title: "Review upload" };

/** Ek upload: asli file, saari details, duplicates, faisla. Approve ho chuka ho toh uska page All content mein hai. */
export default async function ReviewPage({ params }: PageProps<"/admin/approvals/[ref]">) {
  await requireAdmin("owner");
  const u = await getUpload((await params).ref);
  if (!u) notFound();
  if (u.status !== "pending" && u.status !== "rejected") redirect(`/admin/content/${u.ref}`);

  return (
    <>
      <BackLink href="/admin/approvals">Upload approvals</BackLink>
      <UploadView u={u} linkUser>
        {u.reason && (
          <SideNote tone="bad">
            <b className="font-medium">{u.status === "rejected" ? "You rejected this:" : "Sent again. You rejected it before:"}</b> {u.reason}
          </SideNote>
        )}
        {u.newTitle && (
          <SideNote>
            {u.place} is a new title too. Approving this upload also puts the title on the site.{" "}
            <Link href={`/admin/sources/${u.titleSlug}`} className="text-white underline underline-offset-2">
              Check the title
            </Link>
          </SideNote>
        )}
        {u.titleHidden && <SideNote>{u.place} is hidden, so this stays off the site until you show the title in Sources.</SideNote>}
        <ReviewPanel key={u.version} pick={{ ref: u.ref, version: u.version }} title={u.title} status={u.status} twins={u.twinList} duplicateNote={u.duplicateNote} />
      </UploadView>
    </>
  );
}
