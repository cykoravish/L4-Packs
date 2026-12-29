import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminHeading } from "@/components/admin/admin-bits";
import { BackLink } from "@/components/admin/back-link";
import { KitEditForm } from "@/components/admin/kit-edit-form";
import { PackForm } from "@/components/admin/pack-form";
import { UploadMedia } from "@/components/admin/upload-media";
import { listKitGroups } from "@/db/queries/kit";
import { getKitEdit, getPackEdit, getUpload } from "@/db/queries/review";
import { uploadRights } from "@/db/queries/upload-common";
import { requireAdmin } from "@/lib/guard";
import { isGroupedKit } from "@/lib/kit-rules";
import { can, isOwner } from "@/lib/permissions";
import { parseRef } from "@/lib/review-rules";

export const metadata: Metadata = { title: "Edit upload" };

/** Ek upload badlo. Creator: sirf apna, approve hone se pehle (warna 404). Owner: koi bhi. */
export default async function EditUploadPage({ params, searchParams }: PageProps<"/admin/uploads/[ref]">) {
  const actor = await requireAdmin("upload.any");
  const ref = parseRef((await params).ref);
  if (!ref) notFound();
  const owner = isOwner(actor);
  const key = `${ref.table}-${ref.id}`;
  const from = owner ? (await searchParams).from : null;
  const [back, backLabel] =
    from === "approvals" ? [`/admin/approvals/${key}`, "Back to the review"] : from === "content" ? [`/admin/content/${key}`, "Back to the upload"] : ["/admin/uploads", "My uploads"];
  const manage = can(actor, "content.manage");

  const pack = ref.table === "pack" ? await getPackEdit(actor, ref.id) : null;
  const kit = ref.table === "kit" ? await getKitEdit(actor, ref.id) : null;
  const u = pack ?? kit;
  if (!u) notFound();
  const [rights, groups, topics, detail] = await Promise.all([uploadRights(actor), kit && isGroupedKit(kit.kind) ? listKitGroups(kit.kind) : [], kit?.kind === "tutorial" ? listKitGroups("topic") : [], kit && kit.kind !== "tutorial" ? getUpload(key) : null]);

  return (
    <>
      <BackLink href={back}>{backLabel}</BackLink>
      <AdminHeading title={pack ? `Edit ${pack.character?.name ?? "pack"}` : `Edit ${kit!.title}`} text={owner || rights.direct ? undefined : "Saving sends it to the owner for approval again."} />
      {u.status === "rejected" && u.reason && (
        <p className="mt-5 rounded-2xl bg-rose-400/[0.08] p-4 text-[13.5px] leading-relaxed text-rose-100 wrap-anywhere">
          <b className="font-medium">Why it was rejected:</b> {u.reason}
        </p>
      )}
      <div className="mt-5">
        {pack ? (
          <PackForm key={pack.version} owner={owner} {...rights} edit={pack} back={back} />
        ) : (
          <KitEditForm key={kit!.version} item={kit!} owner={owner} direct={rights.direct} groups={groups} topics={topics} canManage={manage} back={back}>
            {detail && <UploadMedia type={detail.type} title={detail.title} image={detail.image} file={detail.file} format={detail.format} clipsUrl={null} clips={[]} video={null} link={null} />}
          </KitEditForm>
        )}
      </div>
    </>
  );
}
