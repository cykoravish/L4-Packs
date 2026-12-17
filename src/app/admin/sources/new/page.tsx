import type { Metadata } from "next";
import { AdminHeading } from "@/components/admin/admin-bits";
import { BackLink } from "@/components/admin/back-link";
import { SourceForm } from "@/components/admin/source-form";
import { listCategories } from "@/db/queries/sources";
import { requireAdmin } from "@/lib/guard";
import { can, canAddTitle } from "@/lib/permissions";

export const metadata: Metadata = { title: "Add title" };

export default async function NewSourcePage({ searchParams }: PageProps<"/admin/sources/new">) {
  const actor = await requireAdmin("title.add");
  const manage = can(actor, "content.manage");
  const [all, { category }] = await Promise.all([listCategories(), searchParams]);
  const categories = all.filter((c) => canAddTitle(actor, c.id));
  return (
    <>
      <BackLink href="/admin/sources">{manage ? "Sources" : "My titles"}</BackLink>
      <AdminHeading title="Add a title" text={manage ? undefined : "The owner approves it before it shows on the site. You can upload packs for it right away."} />
      <div className="mt-6">
        <SourceForm manage={manage} categories={categories} source={null} startCategory={categories.find((c) => c.id === category)?.id} />
      </div>
    </>
  );
}
