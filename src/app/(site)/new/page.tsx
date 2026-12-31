import type { Metadata } from "next";
import Image from "next/image";
import { Sparkles } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { FreshTimeline } from "@/components/site/fresh-timeline";
import { PageHeader } from "@/components/site/page-header";
import { getCatalog } from "@/db/queries/site";
import { catalogIndex, newestTitles } from "@/lib/catalog";
import { pageMeta } from "@/lib/seo";
import { cn, countOf, hoursSince } from "@/lib/utils";

export const metadata: Metadata = pageMeta({
  title: "New scenepacks & clip packs",
  description: "Every new scenepack and clip pack on L4PACKS, day by day.",
  path: "/new",
});

// /new (naya design, 12 Dec): "Fresh" timeline. Header ke saath is hafte ke naye titles,
// neeche FreshTimeline (Today / Yesterday / Earlier this week / This month).
export const revalidate = 21600;

export default async function NewPage() {
  const catalog = await getCatalog();
  const { getCategory } = catalogIndex(catalog);
  // Timeline sirf pichle 30 din dikhati hai, toh utne hi packs page ke saath jaate hain
  const packs = catalog.packs.map((p) => ({ ...p, hours: hoursSince(p.published) })).filter((p) => p.hours < 24 * 30);
  const today = packs.filter((p) => p.hours < 24).length;
  const week = packs.filter((p) => p.hours < 24 * 7).length;
  // Naye titles (purane title mein naya pack aana "naya title" nahi)
  const newest = newestTitles(catalog, Infinity);
  const titles = newest.titles.slice(0, 3).map((t) => t.source);

  return (
    // pt-14: fixed header ki jagah
    <div className="pt-14">
      <PageHeader
        crumb="Fresh"
        icon={<Sparkles />}
        title={
          <>
            Fresh <span className="text-accent-300">drops</span>
          </>
        }
        text="Every new pack from the last 30 days, newest first."
        stats={[
          { value: today, label: "today" },
          { value: week, label: "this week" },
          ...(newest.fresh ? [{ value: newest.titles.length, label: "new titles" }] : []),
        ]}
        aside={
          titles.length > 0 && (
          <aside aria-label={newest.fresh ? "New titles this week" : "Newest titles"} className="rounded-2xl border border-white/[0.07] bg-[#0c0d0e]/80 p-1.5 shadow-[0_30px_60px_-30px_rgb(0_0_0/0.9)] backdrop-blur-xl">
            <p className="flex items-center justify-between px-2.5 pt-2 pb-2.5 text-[13px] font-semibold text-white/80">
              {newest.fresh ? "New titles this week" : "Newest titles"} <Sparkles className="size-3.5 text-accent-300" />
            </p>
            <ul>
              {titles.map((s) => {
                const category = getCategory(s.category);
                return (
                  <li key={s.slug}>
                    <Link href={`/source/${s.slug}`} className="group flex items-center gap-3 rounded-xl p-1.5 pr-2.5 transition-colors hover:bg-white/[0.045]">
                      <span suppressHydrationWarning className="img-skeleton relative aspect-[2/3] w-9 shrink-0 overflow-hidden rounded-md bg-ink-800">
                        <Image src={s.poster} alt="" fill sizes="96px" className={cn("object-cover transition-transform duration-500 group-hover:scale-110", category.people && "object-top")} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-semibold text-white/90 group-hover:text-white">{s.title}</span>
                        <span className="block truncate text-[11.5px] text-white/45">
                          {category.label} · {countOf(s.packs, "pack")}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </aside>
          )
        }
      />

      <div className="mt-8">
        <FreshTimeline packs={packs} />
      </div>
    </div>
  );
}
