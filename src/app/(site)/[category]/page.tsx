import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ChevronRight, TrendingUp } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { CategoryIcon } from "@/components/ui/category-icon";
import { CfHeading, CharacterCard } from "@/components/site/cf";
import { CategoryNav } from "@/components/site/category-nav";
import { TitleLibrary } from "@/components/site/title-library";
import { getCatalog } from "@/db/queries/site";
import { catalogIndex, rankWeekly } from "@/lib/catalog";
import { pageMeta } from "@/lib/seo";
import { cn, formatCount } from "@/lib/utils";

// /anime, /movies … (10 fixed categories; ids permissions + routes mein hain, isliye admin badal nahi sakta).
// Build pe bante hain; deploy ke baad "catalog" tag naya hota hai (scripts/refresh-catalog.mjs), toh pehli visit
// live D1 se dobara banati hai. Koi aur top-level path = asli 404 (dynamicParams false).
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
    title: `${category.plural} scenepacks & clip packs`,
    description: category.description,
    path: category.href,
  });
}

// Category page (naya design, 11 Dec): header (naam, numbers, is hafte ke top 5), category tabs,
// top characters (Character First), phir saare titles ki library (search, daur, sort).
export default async function CategoryPage({ params }: PageProps<"/[category]">) {
  const catalog = await getCatalog();
  const category = catalogIndex(catalog).findCategoryBySlug((await params).category);
  // koi bhi aur top-level path jo asli page nahi, yahan aata hai
  if (!category) notFound();

  const titles = catalogIndex(catalog).sourcesByCategory(category.id).sort((a, b) => b.downloads - a.downloads);
  const ranked = rankWeekly(titles, (s) => s.title);
  const top = ranked.items.slice(0, 5);
  const topValue = (s: (typeof titles)[number]) => (ranked.weekly ? s.week : s.downloads);
  const lead = titles[0];
  const characterCount = titles.reduce((n, s) => n + s.characters.length, 0);
  const downloads = titles.reduce((n, s) => n + s.downloads, 0);
  // Is category ke characters, asli ranking ke kram mein (pehle photo wale upar the, #1 galat ho jaata tha)
  const own = new Set(titles.map((s) => s.slug));
  const rankedCharacters = rankWeekly(catalog.characters.filter((c) => own.has(c.sourceSlug)), (c) => c.name);
  const topCharacters = rankedCharacters.items.slice(0, 6);
  const group = category.groupLabel.toLowerCase();

  const stats = [
    { value: titles.length, label: titles.length === 1 ? "title" : "titles" },
    { value: formatCount(titles.reduce((n, s) => n + s.packs, 0)), label: "packs" },
    { value: characterCount, label: group },
    { value: formatCount(downloads), label: "downloads" },
  ];

  return (
    // pt-14: fixed header ki jagah
    <div className="pt-14">
      <header className="relative isolate">
        {/* Peeche sabse zyada download hone wale title ki faded art (people / manga: blurred poster) */}
        {lead && (
          <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[520px] overflow-hidden [mask-image:linear-gradient(to_bottom,black_45%,transparent)]">
            {category.ambient ? (
              <Image src={lead.poster} alt="" fill sizes="320px" quality={50} className="scale-125 object-cover opacity-35 blur-3xl saturate-150" />
            ) : (
              <Image src={lead.backdrop} alt="" fill preload sizes="100vw" quality={60} className="object-cover opacity-25" />
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-[#08090a]/30 via-[#08090a]/80 to-[#08090a]" />
            <div className="cfh-grid absolute inset-0" />
          </div>
        )}

        <div className="shell pt-8 sm:pt-12">
          <div className="grid grid-cols-1 items-end gap-8 lg:grid-cols-[minmax(0,1fr)_380px] xl:gap-14">
            <div className="cfh-in min-w-0">
              <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[12.5px] text-white/45">
                <Link href="/" className="hover:text-white">Home</Link>
                <ChevronRight className="size-3.5" />
                <Link href="/#library" className="hover:text-white">Library</Link>
              </nav>
              <div className="mt-5 flex items-center gap-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent-400 text-on-accent shadow-[0_14px_40px_-12px_rgb(195_239_46/0.45)] sm:size-14">
                  <CategoryIcon id={category.id} className="size-6 sm:size-7" />
                </span>
                <h1 className="font-display text-[clamp(2.4rem,5.5vw,4rem)] leading-[0.95] font-extrabold tracking-[-0.045em]">{category.plural}</h1>
              </div>
              <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-white/60">{category.description}</p>
              <dl className="mt-6 flex flex-wrap gap-x-6 gap-y-2 font-mono text-[11.5px] text-white/50">
                {/* Khaali category mein "0 titles, 0 packs" nahi */}
                {titles.length > 0 && stats.map((s) => (
                  <div key={s.label} className="flex gap-1.5">
                    <dt className="order-2">{s.label}</dt>
                    <dd className="text-white">{s.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* Is hafte ke top 5 titles: chhota leaderboard (phone pe nahi; wahan list khud downloads se sorted hai) */}
            {top.length > 0 && (
              <aside aria-label={`Top ${category.plural} ${ranked.weekly ? "this week" : "of all time"}`} className="cfh-in rounded-2xl border border-white/[0.07] bg-[#0c0d0e]/80 p-1.5 shadow-[0_30px_60px_-30px_rgb(0_0_0/0.9)] backdrop-blur-xl [animation-delay:100ms] max-sm:hidden">
                <p className="flex items-center justify-between px-2.5 pt-2 pb-2.5 font-mono text-[10.5px] tracking-[0.14em] text-white/45 uppercase">
                  {ranked.weekly ? "Top this week" : "Top of all time"} <TrendingUp className="size-3.5 text-accent-300" />
                </p>
                <ol>
                  {top.map((s, i) => (
                    <li key={s.slug}>
                      <Link href={`/source/${s.slug}`} className="group flex items-center gap-3 rounded-xl p-1.5 pr-2.5 transition-colors hover:bg-white/[0.045]">
                        <span className={cn("w-4 text-center font-mono text-[12px]", i < 3 ? "font-semibold text-accent-300" : "text-white/40")}>{i + 1}</span>
                        <span suppressHydrationWarning className="img-skeleton relative aspect-[2/3] w-9 shrink-0 overflow-hidden rounded-md bg-ink-800">
                          <Image src={s.poster} alt="" fill sizes="96px" className={cn("object-cover transition-transform duration-500 group-hover:scale-110", category.people && "object-top")} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13.5px] font-semibold text-white/90 group-hover:text-white">{s.title}</span>
                          {/* Patli bar: #1 ke mukable kitne downloads */}
                          <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-white/[0.06]">
                            <span className="block h-full rounded-full bg-accent-400/70" style={{ width: `${Math.max(8, (topValue(s) / Math.max(1, topValue(top[0]))) * 100)}%` }} />
                          </span>
                        </span>
                        <span className="w-11 text-right font-mono text-[11px] text-white/50">{formatCount(topValue(s))}</span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </aside>
            )}
          </div>

          <div className="cfh-in mt-10 [animation-delay:160ms]">
            <CategoryNav active={category.id} />
          </div>
        </div>
      </header>

      <div className="mt-16 space-y-16">
        {topCharacters.length > 0 && (
          <section className="shell">
            <CfHeading title={`Top ${group}`} text={`The most downloaded ${group} ${rankedCharacters.weekly ? "in the last 7 days" : "of all time"}.`} />
            <ol className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
              {topCharacters.map((c, i) => (
                <li key={c.key}>
                  <CharacterCard c={c} rank={i + 1} weekly={rankedCharacters.weekly} />
                </li>
              ))}
            </ol>
          </section>
        )}

        <section className="shell">
          <CfHeading id="titles" title={`All ${category.plural.toLowerCase()}`} text={!titles.length ? "Nothing here yet, the first packs are on the way." : category.people ? `Everyone on L4, with their ${group} as scenepacks and clip packs.` : `Every title with its ${group}, as scenepacks and clip packs.`} />
          <div className="mt-6">
            <TitleLibrary
              sources={titles}
              searchPlaceholder={`Search ${category.plural.toLowerCase()} or a ${category.people ? "name" : "character"}…`}
              people={category.people}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
