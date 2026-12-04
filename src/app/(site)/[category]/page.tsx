import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Hero } from "@/components/home/hero";
import { Browse } from "@/components/home/browse";
import { SourceRow } from "@/components/home/source-row";
import { TitleGrid } from "@/components/browse/title-grid";
import { pageMeta } from "@/lib/seo";
import { categories, featuredSlides, findCategoryBySlug, sourcesByCategory } from "@/lib/mock-data";

// /anime, /movies, /series, /games — prerendered at build time
export function generateStaticParams() {
  return categories.map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[category]">): Promise<Metadata> {
  const category = findCategoryBySlug((await params).category);
  if (!category) return {};
  return pageMeta({
    title: `${category.plural} scenepacks & clip packs`,
    description: category.description,
    path: category.href,
  });
}

export default async function CategoryPage({ params }: PageProps<"/[category]">) {
  const category = findCategoryBySlug((await params).category);
  // any other top-level path that isn't a real page lands here
  if (!category) notFound();

  const titles = sourcesByCategory(category.id);
  const fresh = titles.filter((s) => s.status === "new");

  return (
    <>
      <Hero slides={featuredSlides(category.id)} />

      <div className="mt-10 space-y-10 sm:mt-12">
        <Browse active={category.id} heading={false} />

        <TitleGrid
          title={category.plural}
          description={category.description}
          sources={titles}
          searchPlaceholder={`Search ${category.plural.toLowerCase()}…`}
          pageSize={12}
        >
          {fresh.length > 0 && (
            <div className="mt-10">
              <SourceRow title="New this week" meta={`${fresh.length} titles`} sources={fresh} showCategory={false} />
            </div>
          )}
        </TitleGrid>
      </div>
    </>
  );
}
