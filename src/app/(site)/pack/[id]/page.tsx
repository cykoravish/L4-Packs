import type { Metadata } from "next";
import Image from "next/image";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import {
  characterSlug,
  findPack,
  getCategory,
  getSource,
  latestPacks,
  packsForSource,
  relatedSources,
} from "@/lib/mock-data";
import { packLabel } from "@/lib/search";
import { ogImage, pageMeta } from "@/lib/seo";
import { SourceRow } from "@/components/home/source-row";
import { PackActions, PreviewPlayer } from "@/components/packs/pack-actions";
import { PackRow, PackTag } from "@/components/packs/pack-row";
import { TitleAside } from "@/components/packs/title-aside";
import { formatCount } from "@/lib/utils";

// Pack ki files kahan hain: R2 pe upload, ya Mega / Google Drive ka link (client ko dono chahiye)
const hostLabel = { r2: "L4Packs storage", mega: "Mega", drive: "Google Drive" } as const;

// Sirf homepage wale curated packs build pe bante hain; baaki pehli visit pe render hoke cache ho jaate hain.
// (120 titles ke saath "har title ka pehla pack" bhi prerender karne se build 5 min le raha tha.)
export function generateStaticParams() {
  return latestPacks.map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: PageProps<"/pack/[id]">): Promise<Metadata> {
  const pack = findPack((await params).id);
  if (!pack) return {};
  const source = getSource(pack.sourceSlug);
  const category = getCategory(source.category);
  const wide = !category.ambient && source.backdrop;
  return pageMeta({
    title: `${packLabel(pack)} — ${source.title}${pack.season ? ` ${pack.season}` : ""} [${pack.quality}]`,
    description: pack.description,
    path: `/pack/${pack.id}`,
    // preview: title ki wide backdrop (people / manga: character ka portrait)
    image: ogImage(wide ? source.backdrop : pack.image, `${pack.character} — ${source.title} pack on L4PACKS`),
  });
}

export default async function PackPage({ params }: PageProps<"/pack/[id]">) {
  const pack = findPack((await params).id);
  if (!pack) notFound();

  const source = getSource(pack.sourceSlug);
  const category = getCategory(source.category);
  const siblings = packsForSource(source.slug).filter((p) => p.id !== pack.id);
  const sameCharacter = siblings.filter((p) => p.character === pack.character);
  const more = sameCharacter.length > 0 ? sameCharacter : siblings.slice(0, 6);
  const typeLabel = pack.type === "scenepack" ? "Scenepack" : "Clip pack";

  return (
    <>
      <div className="relative isolate">
        <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[520px] overflow-hidden [mask-image:linear-gradient(to_bottom,black_55%,transparent)]">
          {category.ambient ? (
            <Image src={source.poster} alt="" fill sizes="40vw" quality={50} preload className="scale-125 object-cover opacity-35 blur-3xl saturate-150" />
          ) : (
            <Image src={source.backdrop} alt="" fill sizes="100vw" quality={60} preload className="object-cover opacity-25" />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-ink-950/50 via-ink-950/85 to-ink-950/90" />
        </div>

        <div className="shell grid gap-8 pt-24 sm:pt-28 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[280px_minmax(0,1fr)] xl:gap-12">
          <TitleAside
            // character ka portrait (PackCard wala), taaki card se yahan tak wahi image morph ho
            poster={pack.image}
            alt={`${pack.character} — ${source.title}`}
            morph={`pack-${pack.id}`}
            rows={[
              { label: "From", value: <Link href={`/source/${source.slug}`} className="hover:text-accent-300">{source.title}</Link> },
              { label: "Type", value: typeLabel },
              ...(pack.audio ? [{ label: "Audio", value: pack.audio === "dub" ? "Dub" : "Sub" }] : []),
              ...(pack.season ? [{ label: "Season", value: pack.season }] : []),
              { label: "Quality", value: pack.quality },
              { label: "Length", value: pack.duration },
              { label: "Size", value: `${pack.sizeGb} GB`, wide: true },
              { label: "Hosted on", value: hostLabel[pack.host], wide: true },
              ...(pack.clips ? [{ label: "Clips", value: pack.clips, wide: true }] : []),
              { label: "Downloads", value: pack.downloads.toLocaleString("en-US"), wide: true },
              {
                label: category.groupLabel.replace(/s$/, ""),
                wide: true,
                value: (
                  <Link href={`/source/${source.slug}#c-${characterSlug(pack.character)}`} className="hover:text-accent-300">
                    {pack.character}
                  </Link>
                ),
              },
              { label: "Credit", value: pack.credit, wide: true },
              { label: "Added", value: pack.ago, wide: true },
            ]}
          />

          <div className="min-w-0">
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 font-mono text-[11px] text-white/40">
              <Link href="/" className="hover:text-white">Home</Link>
              <ChevronRight className="size-3" />
              <Link href={category.href} className="hover:text-white">{category.plural}</Link>
              <ChevronRight className="size-3" />
              <Link href={`/source/${source.slug}`} className="hover:text-white">{source.title}</Link>
            </nav>

            <h1 className="mt-3 font-display text-[clamp(1.8rem,3.6vw,2.75rem)] leading-[1.05] font-extrabold tracking-[-0.035em] text-balance text-white">
              {packLabel(pack)}
            </h1>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <Link
                href={`/source/${source.slug}`}
                className="mr-1 text-[14px] font-medium text-white/85 underline-offset-4 hover:text-accent-300 hover:underline"
              >
                {source.title}
              </Link>
              {pack.season && <PackTag accent>{pack.season}</PackTag>}
              <PackTag>{typeLabel}</PackTag>
              {pack.audio && <PackTag>{pack.audio}</PackTag>}
              <PackTag>{pack.quality}</PackTag>
              <PackTag>{pack.duration}</PackTag>
              <span className="ml-1 font-mono text-[11px] text-white/45">
                {pack.sizeGb} GB · ↓ {formatCount(pack.downloads)} · by {pack.credit}
              </span>
            </div>

            <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-white/65 italic">{pack.description}</p>

            <div className="mt-6 max-w-4xl">
              <PreviewPlayer poster={pack.thumb} label={packLabel(pack)} />
            </div>

            <div className="mt-6">
              <PackActions sizeGb={pack.sizeGb} host={pack.host} />
            </div>

            {more.length > 0 && (
              <section aria-labelledby="more-packs" className="mt-14">
                <h2 id="more-packs" className="font-mono text-[11px] tracking-[0.16em] text-white/45 uppercase">
                  {sameCharacter.length > 0 ? `More ${pack.character}` : `More from ${source.title}`}
                </h2>
                <div className="mt-4 space-y-2">
                  {more.map((p) => (
                    <PackRow key={p.id} pack={p} />
                  ))}
                </div>
                <Link
                  href={`/source/${source.slug}`}
                  className="mt-4 inline-flex items-center gap-1 text-[13px] font-medium text-accent-300 hover:text-accent-200"
                >
                  All {source.title} packs <ChevronRight className="size-4" />
                </Link>
              </section>
            )}
          </div>
        </div>
      </div>

      <div className="mt-20">
        <SourceRow title={`More ${category.plural.toLowerCase()}`} href={category.href} sources={relatedSources(source)} showCategory={false} />
      </div>
    </>
  );
}
