import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { categories, sourcesByCategory } from "@/lib/mock-data";
import { Reveal } from "@/components/ui/reveal";
import { SectionHeading } from "@/components/ui/section-heading";
import { formatCount } from "@/lib/utils";

/** Fan positions for the 3 posters inside each tile (rest → hover). Kept subtle on purpose. */
const fan = [
  "left-1/2 -translate-x-[108%] rotate-[-8deg] translate-y-2 opacity-70 group-hover:-translate-x-[115%] group-hover:rotate-[-10deg]",
  "left-1/2 translate-x-[8%] rotate-[8deg] translate-y-2 opacity-70 group-hover:translate-x-[15%] group-hover:rotate-[10deg]",
  "left-1/2 -translate-x-1/2 z-10",
];

export function CategoryTiles() {
  return (
    <section id="browse" className="mx-auto max-w-6xl scroll-mt-24 px-5 sm:px-8">
      <SectionHeading eyebrow="Categories" title="Browse by category" />

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {categories.map((c, i) => {
          const posters = sourcesByCategory(c.id).slice(0, 3);
          return (
            <Reveal key={c.id} delay={i * 60}>
              <Link
                href={c.href}
                className="group relative flex aspect-square flex-col justify-end sm:aspect-[5/4] overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 transition-colors duration-300 hover:border-white/15 hover:bg-white/[0.04]"
              >
                {/* poster fan */}
                <div className="absolute inset-x-0 top-[9%] h-[46%] sm:h-[50%]">
                  {posters.map((p, j) => (
                    <div
                      key={p.slug}
                      className={`absolute top-0 aspect-[2/3] h-full overflow-hidden rounded-lg ring-1 ring-white/10 transition-transform duration-500 ease-out ${fan[j]}`}
                    >
                      <Image src={p.poster} alt="" fill sizes="(min-width: 1024px) 96px, 22vw" quality={60} className="object-cover" />
                    </div>
                  ))}
                </div>
                <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-ink-950 via-ink-950/80 to-transparent" />

                <div className="relative flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-[15px] font-semibold text-white sm:text-[16px]">{c.plural}</h3>
                    <p className="mt-0.5 font-mono text-[10.5px] text-white/40">
                      {c.titles} titles<span className="hidden sm:inline"> · {formatCount(c.packs)} packs</span>
                    </p>
                  </div>
                  <ArrowRight className="size-4 shrink-0 text-white/40 transition-all duration-300 group-hover:translate-x-0.5 group-hover:text-white" />
                </div>
              </Link>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}
