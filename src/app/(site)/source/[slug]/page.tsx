import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PosterCard } from "@/components/ui/poster-card";
import { CfHeading } from "@/components/site/cf";
import { SourcePacks, type CharacterHead } from "@/components/site/source-packs";
import { TitleAside, TitleBackdrop, TitleIntro, type TitleInfo } from "@/components/site/title-header";
import { JsonLd } from "@/components/site/json-ld";
import { PromoRail } from "@/components/site/promo-rail";
import { getSitePromos } from "@/db/queries/promos";
import { placesFor } from "@/lib/promo-rules";
import { getCatalog, getCredits } from "@/db/queries/site";
import { catalogIndex, characterSlug, describeSource, sourceMeta } from "@/lib/catalog";
import { breadcrumbs, ogImage, pageMeta } from "@/lib/seo";
import { formatCount, hoursSince, pluralIn } from "@/lib/utils";

// Title page. Phone: poster + naam, details, cast, packs. Desktop (client, 29 Dec: pehle jaisa): baayein poster + details jo saath
// chalte hain, beech mein naam + cast + packs, daayein sponsors. Peeche saaf dikhta backdrop.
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
    description: sourceMeta(source, data.index.packsForSource(source.slug)),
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

  const info: TitleInfo = [
    ["Category", category.label],
    [category.people ? "Active since" : "Year", source.year ? String(source.year) : ""],
    ["Genres", source.genres.join(", ")],
    ["Packs", String(packs.length)],
    [category.groupLabel, String(characters.length)],
    ["Downloads", formatCount(source.downloads)],
    ["Quality", qualities],
    ["Last pack", updated],
  ];

  return (
    // pt-14: header ki jagah
    <div className="relative isolate pt-14">
      <JsonLd data={breadcrumbs([category.plural, category.href], [source.title, `/source/${source.slug}`])} />
      <TitleBackdrop source={source} category={category} />

      <div className="shell grid grid-cols-[104px_minmax(0,1fr)] items-end gap-x-4 gap-y-5 pt-20 sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-x-7 sm:pt-36 lg:grid-cols-[232px_minmax(0,1fr)] lg:items-start lg:gap-x-9 lg:pt-24 xl:grid-cols-[232px_minmax(0,1fr)_256px] 2xl:grid-cols-[272px_minmax(0,1fr)_296px] 2xl:gap-x-11">
        <TitleAside source={source} category={category} info={info} />

        {/* Phone pe iske bachche seedha grid mein (naam poster ke bagal, baaki poori chaudai); lg pe beech ka column */}
        <div className="contents lg:block lg:min-w-0">
          <TitleIntro source={source} category={category} packs={packs.length} characters={characters.length} info={info} blurb={blurb} credits={credits} />
          <div id="packs" className="col-span-2 mt-4 min-w-0 scroll-mt-20 lg:mt-9">
            <SourcePacks packs={packs} characters={characters} sourceTitle={source.title} groupLabel={category.groupLabel} />
            {/* Sponsors xl+ pe bagal ki rail, warna list ke neeche (client §21: title aur packs ke beech nahi) */}
            <div className="mt-12 xl:hidden">
              <PromoRail promos={promos} layout="strip" />
            </div>
          </div>
        </div>

        <div className="hidden self-stretch xl:block">
          <div className="[@media(min-height:820px)]:sticky [@media(min-height:820px)]:top-(--stick)">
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
