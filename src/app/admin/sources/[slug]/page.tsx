import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminHeading } from "@/components/admin/admin-bits";
import { BackLink } from "@/components/admin/back-link";
import { CharacterPanel } from "@/components/admin/character-panel";
import { DeleteSource, SourceForm } from "@/components/admin/source-form";
import { getSourceDetail, listCategories } from "@/db/queries/sources";
import { requireAdmin } from "@/lib/guard";

export const metadata: Metadata = { title: "Edit title" };

export default async function SourcePage({ params }: PageProps<"/admin/sources/[slug]">) {
  await requireAdmin("content.manage");
  const { slug } = await params;
  const [source, categories] = await Promise.all([getSourceDetail(slug), listCategories()]);
  if (!source) notFound();
  const category = categories.find((c) => c.id === source.categoryId)!;

  return (
    <>
      <BackLink href="/admin/sources">Sources</BackLink>
      <AdminHeading title={source.title} text={`l4packs.com/source/${source.slug}`} />
      <div className="mt-6 grid gap-4">
        <CharacterPanel slug={source.slug} sourceRef={source.ref} groupLabel={category.groupLabel} characters={source.characters} />
        {/* key: ek title se doosre pe jaate hi form naye title ka ho */}
        <SourceForm key={source.slug} categories={categories} source={source} />
        <DeleteSource source={source} />
      </div>
    </>
  );
}
