import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { BackLink } from "@/components/admin/back-link";
import { ContentPanel } from "@/components/admin/content-panel";
import { SideNote, UploadView } from "@/components/admin/upload-view";
import { packSpotlight } from "@/db/queries/featured";
import { getUpload } from "@/db/queries/review";
import { requireAdmin } from "@/lib/guard";
import { can, isOwner } from "@/lib/permissions";
import { parseRef } from "@/lib/review-rules";

export const metadata: Metadata = { title: "Content" };

/** Site pe lagi (ya chhupi / trash wali) ek cheez. Trash sirf owner dekhta hai. */
export default async function ContentItemPage({ params }: PageProps<"/admin/content/[ref]">) {
  const actor = await requireAdmin("content.manage");
  const owner = isOwner(actor);
  const { ref } = await params;
  const id = parseRef(ref);
  if (!id) notFound();
  const live = await getUpload(ref);
  const u = live ?? (owner ? await getUpload(ref, true) : null);
  if (!u) notFound();
  if (live && u.status !== "published" && u.status !== "hidden") {
    if (owner) redirect(`/admin/approvals/${ref}`);
    notFound();
  }
  const spotlight = live && id.table === "pack" ? await packSpotlight(id.id) : null;
  const view = !live ? "trash" : u.status === "published" ? "live" : "hidden";

  return (
    <>
      <BackLink href={view === "live" ? "/admin/content" : `/admin/content?view=${view}`}>All content</BackLink>
      <UploadView u={u} linkUser={can(actor, "user.manage")}>
        {!live && <SideNote>In the trash since {u.deletedAgo}. Its files stay in storage until you delete it for good.</SideNote>}
        {live && u.titleHidden && <SideNote>{u.place} is hidden, so this stays off the site until the title is shown in Sources.</SideNote>}
        <ContentPanel refId={u.ref} title={u.title} view={view} owner={owner} spotlight={spotlight && { id: spotlight.id, name: spotlight.name, on: spotlight.featured === 1 }} />
      </UploadView>
    </>
  );
}
