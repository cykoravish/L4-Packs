import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { CategoryNav } from "@/components/site/category-nav";
import { TitleLibrary } from "@/components/site/title-library";
import { CategoryIcon } from "@/components/ui/category-icon";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { getCatalog } from "@/db/queries/site";
import { catalogIndex, wideArt } from "@/lib/catalog";
import { BACKDROP_SIZES, metaText, pageMeta } from "@/lib/seo";
import { countOf, dots, pluralIn } from "@/lib/utils";

// /anime, /movies … (10 fixed categories; ids permissions + routes mein hain, isliye admin badal nahi sakta).
// Koi aur top-level path = asli 404 (dynamicParams false).
export const revalidate = 21600;
export const dynamicParams = false;
export async function generateStaticParams() {
  return (await getCatalog()).categories.map((c) => ({ category: c.slug }));
}

const findCategory = async (slug: string) => catalogIndex(await getCatalog()).findCategoryBySlug(slug);

export async function generateMetadata({ params }: PageProps<"/[category]">): Promise<Metadata> {
  const category = await findCategory((await params).category);
  if (!category) return {};
  return pageMeta({
    title: `${category.label} scenepacks & clip packs`,
    description: metaText(category.description, `Free ${category.plural} scenepacks and clip packs for video editors. Search a character, preview and download on L4PACKS.`),
    path: category.href,
  });
}

// Category page (client, 27 Dec): chhota header (naam + ginti), category tabs, aur seedha titles. Beech mein kuch nahi
export default async function CategoryPage({ params }: PageProps<"/[category]">) {
  const catalog = await getCatalog();
  const index = catalogIndex(catalog);
  const category = index.findCategoryBySlug((await params).category);
  // koi bhi aur top-level path jo asli page nahi, yahan aata hai
  if (!category) notFound();

  const titles = index.sourcesByCategory(category.id).sort((a, b) => b.downloads - a.downloads);
  const lead = titles[0];
  const wide = lead && wideArt(lead, category);

  return (
    <div className="pt-14">
      <header className="relative isolate">
        {/* Peeche sabse zyada download hone wale title ki art (people / manga: blurred poster) */}
        {lead && (
          <div aria-hidden className="absolute inset-x-0 -top-14 lg:-top-19 -z-10 h-[340px] overflow-hidden">
            {!wide ? (
              <Image src={lead.poster} alt="" fill sizes="160px" quality={60} className="scale-125 object-cover opacity-40 blur-3xl saturate-150" />
            ) : (
              <Image src={wide} alt="" fill preload sizes={BACKDROP_SIZES} quality={60} className="object-cover object-[50%_25%] opacity-45" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#08090a] via-[#08090a]/65 to-[#08090a]/30" />
          </div>
        )}
        <div className="shell pt-8 sm:pt-12">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[12.5px] text-white/60">
            <Link href="/" className="hover:text-white">Home</Link>
            <ChevronRight className="size-3.5" />
            <Link href="/#library" className="hover:text-white">Library</Link>
          </nav>
          <div className="cfh-in mt-4 flex items-center gap-3.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent-400 text-on-accent sm:size-12">
              <CategoryIcon id={category.id} className="size-6" />
            </span>
            <div className="min-w-0">
              <h1 className="live-head font-display text-[clamp(1.9rem,4.4vw,3rem)] leading-none font-extrabold tracking-[-0.04em]">{category.plural}</h1>
              {titles.length > 0 && <p className="mt-1.5 text-[13.5px] text-white/70">{dots(countOf(category.titles, "title"), countOf(category.packs, "pack"))}</p>}
            </div>
          </div>
          <div className="mt-7">
            <CategoryNav active={category.id} />
          </div>
        </div>
      </header>

      <div className="shell relative mt-4">
        <TitleLibrary sources={titles} searchPlaceholder={`Search ${pluralIn(category.plural)} or a ${category.people ? "name" : "character"}…`} people={category.people} />
      </div>
    </div>
  );
}
