import type { Metadata } from "next";
import { AdminHeading } from "@/components/admin/admin-bits";
import { BackLink } from "@/components/admin/back-link";
import { CategoryList } from "@/components/admin/category-list";
import { listCategories } from "@/db/queries/sources";
import { requireAdmin } from "@/lib/guard";

export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage() {
  await requireAdmin("content.manage");
  return (
    <>
      <BackLink href="/admin/sources">Sources</BackLink>
      <AdminHeading title="Categories" text="Names, descriptions and the order they show up in." />
      <div className="mt-6 max-w-3xl">
        <CategoryList categories={await listCategories()} />
      </div>
    </>
  );
}
