import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { CfHeading } from "@/components/site/cf";
import { CreatorAvatar, CreatorCard, RoleChip, VerifiedBadge } from "@/components/site/creator-bits";
import { CreatorPacks } from "@/components/site/creator-packs";
import { getCatalog } from "@/db/queries/site";
import { pageMeta } from "@/lib/seo";
import { formatCount } from "@/lib/utils";

export const revalidate = 21600;
export async function generateStaticParams() {
  return (await getCatalog()).creators.map((c) => ({ slug: c.slug }));
}

/**
 * Slug = naam + id ka tukda ("ravi-cuts-nv9t2h"). Naam badla toh purana link bhi id ke tukde se mil jaata hai
 * (`moved` = naya slug, page wahan bhej deta hai).
 */
async function findCreator(slug: string) {
  const { creators, packs } = await getCatalog();
  const exact = creators.find((c) => c.slug === slug);
  const tail = slug.slice(slug.lastIndexOf("-") + 1);
  const creator = exact ?? (tail.length === 6 ? creators.find((c) => c.slug.endsWith(`-${tail}`)) : undefined);
  if (!creator) return null;
  return { creator, creators, moved: !exact, packs: packs.filter((p) => p.creatorSlug === creator.slug) };
}

export async function generateMetadata({ params }: PageProps<"/creators/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const c = (await findCreator(slug))?.creator;
  if (!c) return {};
  return pageMeta({
    title: `${c.name} · Creator`,
    description: `Every scenepack and clip pack cut by ${c.name} on L4PACKS.`,
    path: `/creators/${c.slug}`,
  });
}

/**
 * Creator profile (12 Dec, client point 5): upar avatar, naam, verified, role, packs + downloads;
 * neeche us creator ke saare packs. Background ka halka rang creator ke avatar se.
 */
export default async function CreatorPage({ params }: PageProps<"/creators/[slug]">) {
  const { slug } = await params;
  const found = await findCreator(slug);
  if (!found) notFound();
  if (found.moved) permanentRedirect(`/creators/${found.creator.slug}`);
  const { creator, creators, packs } = found;
  const t = creator;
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
                <h1 className="truncate font-display text-[clamp(1.9rem,4.4vw,3rem)] leading-none font-extrabold tracking-[-0.04em]">
                  {creator.name}
                </h1>
                {creator.verified && <VerifiedBadge className="size-6 sm:size-7" />}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
                <RoleChip creator={creator} />
                <dl className="flex gap-5 font-mono text-[12px] text-white/50">
                  <div className="flex gap-1.5">
                    <dd className="text-white">{formatCount(t.packs)}</dd>
                    <dt>packs</dt>
                  </div>
                  <div className="flex gap-1.5">
                    <dd className="text-white">{formatCount(t.downloads)}</dd>
                    <dt>downloads</dt>
                  </div>
                </dl>
              </div>
              {creator.verified && <p className="mt-3 text-[12.5px] text-white/45">Verified creator: approved by L4.</p>}
            </div>
          </div>
        </div>
      </header>

      <section className="shell cfh-in mt-10 [animation-delay:120ms]">
        <CreatorPacks name={creator.name} packs={packs} />
      </section>

      {others.length > 0 && (
      <section className="shell mt-20">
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
