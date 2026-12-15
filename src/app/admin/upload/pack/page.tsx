import type { Metadata } from "next";
import { AdminHeading } from "@/components/admin/admin-bits";
import { PackForm } from "@/components/admin/pack-form";
import { requireAdmin } from "@/lib/guard";
import { can, isOwner } from "@/lib/permissions";

export const metadata: Metadata = { title: "Upload a pack" };

export default async function UploadPackPage() {
  const actor = await requireAdmin("upload.pack");
  return (
    <>
      <AdminHeading title="Upload a pack" text="A few quick choices, then the details. You only see what your pack needs." />
      <div className="mt-6">
        <PackForm owner={isOwner(actor)} canAddTitles={can(actor, "content.manage")} />
      </div>
    </>
  );
}
