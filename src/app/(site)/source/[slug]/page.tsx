import type { Metadata } from "next";
import Image from "next/image";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { notFound } from "next/navigation";
import { ChevronRight, MessageSquarePlus } from "lucide-react";
import {
  agoToHours,
  describeSource,
  findSource,
  getCategory,
  packsForSource,
  relatedSources,
  sources,
} from "@/lib/mock-data";
import { ogImage, pageMeta } from "@/lib/seo";
import { SourceRow } from "@/components/home/source-row";
import { PackBrowser } from "@/components/packs/pack-browser";
import { TitleAside } from "@/components/packs/title-aside";
import { StatusBadge } from "@/components/ui/badges";
import { formatCount } from "@/lib/utils";

export function generateStaticParams() {
  return sources.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: PageProps<"/source/[slug]">): Promise<Metadata> {
  const source = findSource((await params).slug);
  if (!source) return {};
  const category = getCategory(source.category);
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
  const source = findSource((await params).slug);
  if (!source) notFound();

  const category = getCategory(source.category);
  const packs = packsForSource(source.slug);
  const [latest] = [...packs].sort((a, b) => agoToHours(a.ago) - agoToHours(b.ago));
  const castPreview = source.characters.slice(0, 4).join(", ");
  const moreCast = source.characters.length - 4;

  return (
    <>
      <div className="relative isolate">
        {/* Faded backdrop behind the header */}
        <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[520px] overflow-hidden [mask-image:linear-gradient(to_bottom,black_55%,transparent)]">
          {category.ambient ? (
            // people / manga ke paas wide artwork nahi: uski jagah blurred poster se rang
            <Image src={source.poster} alt="" fill sizes="40vw" quality={50} preload className="scale-125 object-cover opacity-40 blur-3xl saturate-150" />
          ) : (
            <Image src={source.backdrop} alt="" fill sizes="100vw" quality={60} preload className="object-cover opacity-30" />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-ink-950/50 via-ink-950/80 to-ink-950/90" />
        </div>

        <div className="shell grid gap-8 pt-24 sm:pt-28 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[280px_minmax(0,1fr)] xl:gap-12">
          <TitleAside
            poster={source.poster}
            alt={`${source.title} poster`}
            morph={`poster-${source.slug}`}
            rows={[
              { label: "Category", value: <Link href={category.href} className="hover:text-accent-300">{category.label}</Link> },
              { label: category.people ? "Active since" : "Year", value: source.year },
              { label: "Packs", value: source.packs },
              { label: "Downloads", value: source.downloads.toLocaleString("en-US") },
              { label: "Updated", value: latest?.ago ?? "—" },
              {
                label: category.groupLabel,
                wide: true,
                value: `${castPreview}${moreCast > 0 ? ` +${moreCast}` : ""}`,
              },
            ]}
          />

          <div className="min-w-0">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1 font-mono text-[11px] text-white/40">
              <Link href="/" className="hover:text-white">Home</Link>
              <ChevronRight className="size-3" />
              <Link href={category.href} className="hover:text-white">{category.plural}</Link>
            </nav>

            <h1 className="mt-3 font-display text-[clamp(1.9rem,4vw,3rem)] leading-[1.05] font-extrabold tracking-[-0.035em] text-balance text-white">
              {source.title} {!category.people && <span className="font-bold text-white/30">({source.year})</span>}
            </h1>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[11.5px] text-white/50">
              {source.status && <StatusBadge status={source.status} />}
              <span>{source.packs} packs</span>
              <span>{formatCount(source.downloads)} downloads</span>
              <span>4K · 1080p</span>
            </div>

            <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-white/65">{describeSource(source)}</p>

            <Link
              href={`/request?q=${encodeURIComponent(source.title)}`}
              className="mt-5 inline-flex h-10 items-center gap-2 rounded-full border border-white/12 px-4 text-[13px] font-medium text-white/80 transition-colors hover:border-white/25 hover:text-white"
            >
              <MessageSquarePlus className="size-4" />
              Missing {category.people ? "a moment" : "a character"}? Request it
            </Link>

            <div id="packs" className="mt-8 scroll-mt-24">
              <PackBrowser packs={packs} characters={source.characters} sourceTitle={source.title} groupLabel={category.groupLabel} />
            </div>
          </div>
        </div>
      </div>

      <div className="mt-20">
        <SourceRow title={`More ${category.plural.toLowerCase()}`} href={category.href} sources={relatedSources(source)} showCategory={false} />
      </div>
    </>
  );
}
