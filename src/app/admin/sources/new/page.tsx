import type { Metadata } from "next";
import { AdminHeading } from "@/components/admin/admin-bits";
import { BackLink } from "@/components/admin/back-link";
import { SourceForm } from "@/components/admin/source-form";
import { listCategories } from "@/db/queries/sources";
import { requireAdmin } from "@/lib/guard";

export const metadata: Metadata = { title: "Add title" };

export default async function NewSourcePage({ searchParams }: PageProps<"/admin/sources/new">) {
  await requireAdmin("content.manage");
  const [categories, { category }] = await Promise.all([listCategories(), searchParams]);
  return (
    <>
      <BackLink href="/admin/sources">Sources</BackLink>
      <AdminHeading title="Add a title" text="You can add its characters on the next page." />
      <div className="mt-6">
        <SourceForm categories={categories} source={null} startCategory={categories.find((c) => c.id === category)?.id} />
      </div>
    </>
  );
}
