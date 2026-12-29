import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { CfHeading } from "@/components/site/cf";
import { CreatorAvatar, CreatorCard, RoleChip, VerifiedBadge } from "@/components/site/creator-bits";
import { CreatorWork } from "@/components/site/creator-work";
import { getCatalog, getKit } from "@/db/queries/site";
import type { KitItems } from "@/lib/kit-pages";
import { pageMeta } from "@/lib/seo";
import { countOf, dots } from "@/lib/utils";

export const revalidate = 21600;
export async function generateStaticParams() {
  return (await getCatalog()).creators.map((c) => ({ slug: c.slug }));
}

/**
 * Slug = naam + id ka tukda ("ravi-cuts-nv9t2h"). Naam badla toh purana link bhi id ke tukde se mil jaata hai
 * (`moved` = naya slug, page wahan bhej deta hai).
 */
async function findCreator(slug: string) {
  const [{ creators, packs }, { groups: _groups, ...kit }] = await Promise.all([getCatalog(), getKit()]);
  const exact = creators.find((c) => c.slug === slug);
  const tail = slug.slice(slug.lastIndexOf("-") + 1);
  const creator = exact ?? (tail.length === 6 ? creators.find((c) => c.slug.endsWith(`-${tail}`)) : undefined);
  if (!creator) return null;
  const own = <T extends { creatorSlug: string | null }>(list: T[]) => list.filter((x) => x.creatorSlug === creator.slug);
  const theirs: KitItems = {
    music: own(kit.music),
    sfx: own(kit.sfx),
    voice: own(kit.voice),
    pictures: own(kit.pictures),
    overlays: own(kit.overlays),
    tutorials: own(kit.tutorials),
  };
  return { creator, creators, moved: !exact, packs: own(packs), kit: theirs };
}

export async function generateMetadata({ params }: PageProps<"/creators/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const c = (await findCreator(slug))?.creator;
  if (!c) return {};
  return pageMeta({
    title: `${c.name} · Creator`,
    description: `Everything ${c.name} has published on L4PACKS: packs, music, SFX and more.`,
    path: `/creators/${c.slug}`,
  });
}

/**
 * Creator profile (12 Dec, client point 5): upar avatar, naam, verified, role, packs + downloads;
 * neeche unka saara kaam (packs aur Creator Kit, alag tabs mein). Background ka halka rang creator ke avatar se.
 */
export default async function CreatorPage({ params }: PageProps<"/creators/[slug]">) {
  const { slug } = await params;
  const found = await findCreator(slug);
  if (!found) notFound();
  if (found.moved) permanentRedirect(`/creators/${found.creator.slug}`);
  const { creator, creators, packs, kit } = found;
  const others = creators.filter((c) => c.slug !== creator.slug).slice(0, 4);

  return (
    <div className="pt-14">
      <header className="relative">
        {/* Creator ke rang ka glow (L4 Team = lime), neeche fade: site background se seam na bane */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-72 [mask-image:linear-gradient(black,transparent)]"
          style={{
            background: `radial-gradient(60% 100% at 18% 0%, oklch(0.7 0.14 ${creator.role === "official" ? 125 : creator.hue} / 0.22), transparent 70%)`,
          }}
        />
        <div className="shell relative pt-8 sm:pt-12">
          <nav aria-label="Breadcrumb" className="cfh-in flex items-center gap-1.5 text-[12.5px] text-white/45">
            <Link href="/" className="hover:text-white">Home</Link>
            <ChevronRight className="size-3.5" />
            <Link href="/creators" className="hover:text-white">Creators</Link>
            <ChevronRight className="size-3.5" />
            <span className="text-white/70">{creator.name}</span>
          </nav>
          <div className="cfh-in mt-6 flex items-center gap-5 [animation-delay:60ms] sm:gap-6">
            <CreatorAvatar creator={creator} className="size-20 text-[80px] shadow-[0_18px_50px_-18px_rgb(0_0_0/0.9)] sm:size-24 sm:text-[96px]" />
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <h1 className="live-head truncate font-display text-[clamp(1.9rem,4.4vw,3rem)] leading-none font-extrabold tracking-[-0.04em]">
                  {creator.name}
                </h1>
                {creator.verified && <VerifiedBadge className="size-6 sm:size-7" />}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
                <RoleChip creator={creator} />
                <p className="text-[13.5px] text-white/70">
                  {dots(creator.packs > 0 && countOf(creator.packs, "pack"), creator.kit > 0 && countOf(creator.kit, "kit file"), countOf(creator.downloads, "download"))}
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <section className="shell cfh-in mt-8 [animation-delay:120ms]">
        <CreatorWork name={creator.name} packs={packs} kit={kit} />
      </section>

      {others.length > 0 && (
      <section className="shell mt-16">
        <CfHeading title="More creators" href="/creators" linkLabel="All creators" />
        <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {others.map((c) => (
            <li key={c.slug}>
              <CreatorCard creator={c} />
            </li>
          ))}
        </ul>
      </section>
      )}
    </div>
  );
}
