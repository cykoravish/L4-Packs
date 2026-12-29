import type { Metadata } from "next";
import { AdminHeading } from "@/components/admin/admin-bits";
import { PackForm } from "@/components/admin/pack-form";
import { UploadTabs } from "@/components/admin/upload-tabs";
import { uploadRights } from "@/db/queries/upload-common";
import { requireAdmin } from "@/lib/guard";
import { isOwner } from "@/lib/permissions";

export const metadata: Metadata = { title: "Upload a pack" };

export default async function UploadPackPage() {
  const actor = await requireAdmin("upload.pack");
  return (
    <>
      <AdminHeading title="Upload a pack or intro" text="A few quick choices, then the details. You only see what your pack needs." />
      <UploadTabs actor={actor} current="upload.pack" />
      <div className="mt-5">
        <PackForm owner={isOwner(actor)} {...(await uploadRights(actor))} />
      </div>
    </>
  );
}
