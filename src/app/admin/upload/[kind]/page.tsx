import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminHeading } from "@/components/admin/admin-bits";
import { KitForm } from "@/components/admin/kit-form";
import { TutorialForm } from "@/components/admin/tutorial-form";
import { UploadTabs } from "@/components/admin/upload-tabs";
import { listKitGroups } from "@/db/queries/kit";
import { uploadRights } from "@/db/queries/upload-common";
import { requireAdmin } from "@/lib/guard";
import { isGroupedKit, isKitKind, kits } from "@/lib/kit-rules";
import { can, isOwner } from "@/lib/permissions";

type Props = PageProps<"/admin/upload/[kind]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { kind } = await params;
  return { title: isKitKind(kind) ? kits[kind].title : "Upload" };
}

/** /admin/upload/music, /sfx, /voice-line, /picture, /overlay, /tutorial. Packs ka apna page hai (upload/pack). */
export default async function UploadKitPage({ params }: Props) {
  const { kind } = await params;
  if (!isKitKind(kind)) notFound();
  const actor = await requireAdmin(`upload.${kind}`);
  const [rights, groups, topics] = await Promise.all([uploadRights(actor), isGroupedKit(kind) ? listKitGroups(kind) : [], kind === "tutorial" ? listKitGroups("topic") : []]);
  const manage = can(actor, "content.manage");
  return (
    <>
      <AdminHeading title={kits[kind].title} text={kits[kind].text} />
      <UploadTabs actor={actor} current={`upload.${kind}`} />
      <div className="mt-5">
        {kind === "tutorial" ? (
          <TutorialForm direct={rights.direct} groups={groups} topics={topics} canAddGroups={manage} />
        ) : (
          <KitForm key={kind} kind={kind} owner={isOwner(actor)} {...rights} groups={groups} canManage={manage} />
        )}
      </div>
    </>
  );
}
