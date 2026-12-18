import type { Metadata } from "next";
import Image from "next/image";
import { Sparkles } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { FreshTimeline } from "@/components/site/fresh-timeline";
import { PageHeader } from "@/components/site/page-header";
import { getCatalog } from "@/db/queries/site";
import { catalogIndex } from "@/lib/catalog";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const metadata: Metadata = pageMeta({
  title: "Fresh drops",
  description: "Every new scenepack and clip pack on L4PACKS, day by day.",
  path: "/new",
});

// /new (naya design, 12 Dec): "Fresh" timeline. Header ke saath is hafte ke naye titles,
// neeche FreshTimeline (Today / Yesterday / Earlier this week / This month).
export const revalidate = 3600;

export default async function NewPage() {
  const catalog = await getCatalog();
  const { getCategory, findSource } = catalogIndex(catalog);
  const now = Date.now();
  // Timeline sirf pichle 30 din dikhati hai, toh utne hi packs page ke saath jaate hain
  const packs = catalog.packs.map((p) => ({ ...p, hours: (now - p.published) / 36e5 })).filter((p) => p.hours < 24 * 30);
  const today = packs.filter((p) => p.hours < 24).length;
  const week = packs.filter((p) => p.hours < 24 * 7).length;
  // Is hafte jin titles mein naye packs aaye (sabse naya pehle)
  const newThisWeek = [...new Set(packs.filter((p) => p.hours < 24 * 7).map((p) => p.sourceSlug))].map((slug) => findSource(slug)!);
  const titles = newThisWeek.slice(0, 4);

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
        text="Every new pack, day by day, straight from the cutting room. New ones land every day, so check back often."
        stats={[
          { value: today, label: "today" },
          { value: week, label: "this week" },
          { value: newThisWeek.length, label: "new titles" },
        ]}
        aside={
          titles.length > 0 && (
          <aside aria-label="New titles this week" className="rounded-2xl border border-white/[0.07] bg-[#0c0d0e]/80 p-1.5 shadow-[0_30px_60px_-30px_rgb(0_0_0/0.9)] backdrop-blur-xl">
            <p className="flex items-center justify-between px-2.5 pt-2 pb-2.5 font-mono text-[10.5px] tracking-[0.14em] text-white/45 uppercase">
              New titles this week <Sparkles className="size-3.5 text-accent-300" />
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
                          {category.label} · {s.packs} packs
                        </span>
                      </span>
                      <span className="rounded-md bg-accent-400/12 px-1.5 py-0.5 font-mono text-[10px] text-accent-300">NEW</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </aside>
          )
        }
      />

      <div className="mt-10">
        <FreshTimeline packs={packs} />
      </div>
    </div>
  );
}
