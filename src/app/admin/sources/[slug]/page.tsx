import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminHeading } from "@/components/admin/admin-bits";
import { BackLink } from "@/components/admin/back-link";
import { CharacterPanel } from "@/components/admin/character-panel";
import { DeleteSource, SourceForm } from "@/components/admin/source-form";
import { TitleReview } from "@/components/admin/title-review";
import { canEditSource, getSourceDetail, listCategories } from "@/db/queries/sources";
import { requireAdmin } from "@/lib/guard";
import { can, canAddTitle } from "@/lib/permissions";

export const metadata: Metadata = { title: "Edit title" };

export default async function SourcePage({ params }: PageProps<"/admin/sources/[slug]">) {
  const actor = await requireAdmin("title.add");
  const manage = can(actor, "content.manage");
  const { slug } = await params;
  const [source, all] = await Promise.all([getSourceDetail(slug), listCategories()]);
  if (!source || !canEditSource(actor, source)) notFound();
  const categories = all.filter((c) => canAddTitle(actor, c.id));
  const category = all.find((c) => c.id === source.categoryId)!;

  return (
    <>
      <BackLink href="/admin/sources">{manage ? "Sources" : "My titles"}</BackLink>
      <AdminHeading title={source.title} text={`l4packs.com/source/${source.slug}`} />
      <div className="mt-6 grid gap-4">
        {source.pending && <TitleReview slug={source.slug} by={source.by} manage={manage} />}
        <CharacterPanel slug={source.slug} sourceRef={source.ref} groupLabel={category.groupLabel} characters={source.characters} />
        {/* key: ek title se doosre pe jaate hi form naye title ka ho */}
        <SourceForm key={source.slug} manage={manage} categories={categories} source={source} />
        <DeleteSource source={source} manage={manage} />
      </div>
    </>
  );
}
