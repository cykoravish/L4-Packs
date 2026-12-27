import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ChevronRight, MessageSquarePlus } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { PosterCard } from "@/components/ui/poster-card";
import { posterFrameClass } from "@/components/ui/poster-frame";
import { StatusBadge } from "@/components/ui/badges";
import { CfHeading } from "@/components/site/cf";
import { SourcePacks, type CharacterHead } from "@/components/site/source-packs";
import { PromoRail } from "@/components/site/promo-rail";
import { getSitePromos } from "@/db/queries/promos";
import { placesFor } from "@/lib/promo-rules";
import { getCatalog } from "@/db/queries/site";
import { catalogIndex, describeSource } from "@/lib/catalog";
import { ogImage, pageMeta } from "@/lib/seo";
import { cn, formatCount, hoursSince } from "@/lib/utils";

// Source page (naya design, client ne 10 Dec approve kiya): left poster + info, beech mein packs
// character headings ke neeche compact list mein (preview popup), right mein sponsor / promo rail.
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
  const names = [...new Set([...source.characters, ...packs.map((p) => p.character)])];
  const characters: CharacterHead[] = names
    .map((name) => {
      const own = packs.filter((p) => p.character === name);
      const e = entries.get(name);
      return { name, slug: own[0]?.characterSlug ?? "", image: e?.portrait ? e.image : null, count: own.length };
    })
    .filter((c) => c.count > 0);
  const qualities = [...new Set(packs.map((p) => p.quality))].join(" · ");
  const promos = placesFor(await getSitePromos(), "source");
  const related = index.relatedSources(source, 6);
  // Admin ka likha description, warna packs se bana ek line
  const blurb = source.description || describeSource(source);

  const info = [
    { label: "Category", value: <Link href={category.href} className="hover:text-accent-300">{category.label}</Link> },
    { label: category.people ? "Active since" : "Year", value: source.year ?? "—" },
    { label: "Packs", value: packs.length },
    { label: "Downloads", value: formatCount(source.downloads) },
    { label: "Quality", value: qualities },
    { label: "Updated", value: updated },
  ];

  return (
    // pt-14: fixed header ki jagah
    <div className="pt-14">
      <div className="relative isolate">
        {/* Peeche faded backdrop (people / manga: blurred poster) */}
        <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[560px] overflow-hidden [mask-image:linear-gradient(to_bottom,black_50%,transparent)]">
          {category.ambient ? (
            <Image src={source.poster} alt="" fill sizes="320px" quality={50} className="scale-125 object-cover opacity-40 blur-3xl saturate-150" />
          ) : (
            <Image src={source.backdrop} alt="" fill preload sizes="100vw" quality={60} className="object-cover opacity-30" />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-[#08090a]/40 via-[#08090a]/80 to-[#08090a]" />
          <div className="cfh-grid absolute inset-0" />
        </div>

        {/* lg: poster | packs. xl+: poster | packs | sponsor rail (client, 8 Dec) */}
        <div className="shell grid grid-cols-1 gap-7 pt-8 sm:pt-12 lg:grid-cols-[232px_minmax(0,1fr)] lg:gap-9 xl:grid-cols-[232px_minmax(0,1fr)_256px] 2xl:grid-cols-[272px_minmax(0,1fr)_296px] 2xl:gap-11">
          {/* -------- Left: poster + info -------- */}
          <aside className="cfh-in lg:sticky lg:top-24 lg:self-start">
            <div className="flex gap-4 lg:block">
              <div data-tilt className="w-24 shrink-0 sm:w-36 lg:w-full">
                {/* Card ke click pe usi naam se poster yahan tak "udta" hai (MorphLayer) */}
                <div
                  suppressHydrationWarning
                  style={{ viewTransitionName: `poster-${source.slug}`, viewTransitionClass: "morph" } as React.CSSProperties}
                  className={cn(posterFrameClass("card"), "rounded-2xl shadow-[0_30px_60px_-24px_rgb(0_0_0/0.9)]")}
                >
                  <Image src={source.poster} alt={`${source.title} poster`} fill preload sizes="(min-width: 1024px) 280px, 144px" className={cn("poster-img object-cover", category.people && "object-top")} />
                  <div className="poster-glare" />
                  <div className="poster-edge" />
                  {source.status && <StatusBadge status={source.status} className="poster-badge absolute top-2.5 left-2.5" />}
                </div>
              </div>
              <dl className="min-w-0 flex-1 divide-y divide-white/[0.06] text-[13px] lg:mt-5">
                {info.map((r, i) => (
                  <div key={r.label} className={cn("flex items-baseline justify-between gap-4 py-2", i > 3 && "max-lg:hidden")}>
                    <dt className="shrink-0 text-white/45">{r.label}</dt>
                    <dd className="min-w-0 truncate text-right text-white/85">{r.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </aside>

          {/* -------- Beech: title + packs -------- */}
          <div className="min-w-0">
            <div className="cfh-in [animation-delay:80ms]">
              <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-white/45">
                <Link href="/" className="hover:text-white">Home</Link>
                <ChevronRight className="size-3.5" />
                <Link href={category.href} className="hover:text-white">{category.plural}</Link>
              </nav>
              <h1 className="mt-3 font-display text-[clamp(2rem,4.2vw,3.4rem)] leading-[0.98] font-extrabold tracking-[-0.04em] text-balance">
                {source.title} {!category.people && source.year && <span className="font-bold text-white/30">({source.year})</span>}
              </h1>
              <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-white/60">{blurb}</p>
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[11.5px] text-white/50">
                <span><span className="text-white">{packs.length}</span> packs</span>
                <span><span className="text-white">{characters.length}</span> {category.groupLabel.toLowerCase()}</span>
                <span><span className="text-white">{formatCount(source.downloads)}</span> downloads</span>
                <Link href={`/request?q=${encodeURIComponent(source.title)}`} className="inline-flex items-center gap-1.5 font-sans text-[12.5px] text-white/70 hover:text-accent-300">
                  <MessageSquarePlus className="size-3.5" /> Missing {category.people ? "a moment" : "a character"}? Request it
                </Link>
              </div>
            </div>

            <div id="packs" className="cfh-in mt-7 [animation-delay:160ms]">
              <SourcePacks packs={packs} characters={characters} sourceTitle={source.title} groupLabel={category.groupLabel} />
            </div>

            {/* Chhote screens: sponsors list ke neeche, side-scroll */}
            <div className="mt-12 xl:hidden">
              <PromoRail promos={promos} layout="strip" />
            </div>
          </div>

          {/* -------- Right: sponsor cards + promo banners (admin se on / off, Phase D) -------- */}
          <div className="hidden xl:block">
            <div className="[@media(min-height:820px)]:sticky [@media(min-height:820px)]:top-[72px]">
              <PromoRail promos={promos} layout="rail" />
            </div>
          </div>
        </div>
      </div>

      {/* -------- Related -------- */}
      {related.length > 0 && (
      <section className="shell mt-24">
        <CfHeading title={`More ${category.plural.toLowerCase()}`} text="Titles editors are cutting right now." href={category.href} linkLabel={`All ${category.plural.toLowerCase()}`} />
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
          {related.map((s) => (
            <PosterCard key={s.slug} source={s} fluid showCategory={false} />
          ))}
        </div>
      </section>
      )}
    </div>
  );
}
