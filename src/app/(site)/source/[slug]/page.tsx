import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PosterCard } from "@/components/ui/poster-card";
import { CfHeading } from "@/components/site/cf";
import { SourcePacks, type CharacterHead } from "@/components/site/source-packs";
import { TitleHeader } from "@/components/site/title-header";
import { PromoRail } from "@/components/site/promo-rail";
import { getSitePromos } from "@/db/queries/promos";
import { placesFor } from "@/lib/promo-rules";
import { getCatalog, getCredits } from "@/db/queries/site";
import { catalogIndex, characterSlug, describeSource } from "@/lib/catalog";
import { ogImage, pageMeta } from "@/lib/seo";
import { hoursSince, pluralIn } from "@/lib/utils";

// Title page (client, 27 Dec): upar backdrop + poster + facts + cast (TitleHeader), phir packs, bagal mein sponsors, aakhir mein related.
// Deploy ka build saare pages live data se bana leta hai (scripts/deploy.mjs). Uske baad aaya naya: pehli visit pe, phir cache.
// Admin change → "catalog" tag → naya.
export const revalidate = 21600;
export async function generateStaticParams() {
  return catalogIndex(await getCatalog()).listed().map((s) => ({ slug: s.slug }));
}

/** Site pe sirf wahi title jiska kam se kam ek pack ho (khaali title ka page nahi) */
async function load(slug: string) {
  const catalog = await getCatalog();
  const index = catalogIndex(catalog);
  const source = index.findSource(slug);
  if (!source || source.packs === 0) return null;
  return { catalog, index, source, category: index.getCategory(source.category) };
}

export async function generateMetadata({ params }: PageProps<"/source/[slug]">): Promise<Metadata> {
  const data = await load((await params).slug);
  if (!data) return {};
  const { source, category } = data;
  // preview image: wide backdrop (people / manga ke paas nahi, toh poster)
  const wide = !category.ambient && source.backdrop;
  return pageMeta({
    title: `${source.title} scenepacks & clips`,
    description: describeSource(source),
    path: `/source/${source.slug}`,
    image: ogImage(wide ? source.backdrop : source.poster, `${source.title} scenepacks on L4PACKS`),
  });
}

export default async function SourcePage({ params }: PageProps<"/source/[slug]">) {
  const data = await load((await params).slug);
  if (!data) notFound();
  const { catalog, index, source, category } = data;

  const packs = index.packsForSource(source.slug).map((p) => ({ ...p, hours: hoursSince(p.published) }));
  const updated = [...packs].sort((a, b) => a.hours - b.hours)[0]?.ago ?? "—";
  // Character headings: title ke cast ke order mein (bina character wale packs title ke naam se, aakhir mein);
  // photo tabhi jab asli portrait ho (poster nahi)
  const entries = new Map(catalog.characters.filter((c) => c.sourceSlug === source.slug).map((c) => [c.name, c]));
  const names = [...new Set([...source.characters, ...packs.flatMap((p) => p.cast.map((c) => c.name))])];
  const characters: CharacterHead[] = names
    .map((name) => {
      const own = packs.filter((p) => p.cast.some((c) => c.name === name));
      const e = entries.get(name);
      return { name, slug: characterSlug(name), image: e?.portrait ? e.image : null, count: own.length };
    })
    .filter((c) => c.count > 0);
  const qualities = [...new Set(packs.map((p) => p.quality))].join(" · ");
  const promos = placesFor(await getSitePromos(), "source");
  const related = index.relatedSources(source, 6);
  // Admin ka likha description, warna packs se bana ek line
  const blurb = source.description || describeSource(source);

  const credits = await getCredits(source.slug);

  return (
    // pt-14: header ki jagah
    <div className="pt-14">
      <TitleHeader source={source} category={category} packs={packs.length} characters={characters.length} qualities={qualities} updated={updated} blurb={blurb} credits={credits} />

      {/* Packs poori chaudai mein; sponsors xl+ pe bagal ki patli rail, warna list ke neeche (client §21: title aur packs ke beech nahi) */}
      <div className="shell relative mt-9 grid grid-cols-1 gap-10 xl:grid-cols-[minmax(0,1fr)_256px] 2xl:grid-cols-[minmax(0,1fr)_296px] 2xl:gap-12">
        <div id="packs" className="min-w-0 scroll-mt-20">
          <SourcePacks packs={packs} characters={characters} sourceTitle={source.title} groupLabel={category.groupLabel} />
          <div className="mt-12 xl:hidden">
            <PromoRail promos={promos} layout="strip" />
          </div>
        </div>
        <div className="hidden xl:block">
          <div className="[@media(min-height:820px)]:sticky [@media(min-height:820px)]:top-[72px]">
            <PromoRail promos={promos} layout="rail" />
          </div>
        </div>
      </div>

      {/* -------- Related -------- */}
      {related.length > 0 && (
        <section className="shell mt-24">
          <CfHeading title={`More ${pluralIn(category.plural)}`} text="Titles editors are cutting right now." href={category.href} linkLabel={`All ${pluralIn(category.plural)}`} />
          <div className="poster-grid mt-6">
            {related.map((s) => (
              <PosterCard key={s.slug} source={s} fluid showCategory={false} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
