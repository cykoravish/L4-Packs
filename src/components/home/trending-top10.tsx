import { trending } from "@/lib/mock-data";
import { PosterCard } from "@/components/ui/poster-card";
import { Rail } from "@/components/ui/rail";

/** Top 10 row: same poster size as every other row, with a large rank number behind each card. */
export function TrendingTop10({ viewAll = true }: { viewAll?: boolean }) {
  return (
    <section id="trending" className="scroll-mt-24">
      <Rail title="Top 10 trending" meta="This week" href={viewAll ? "/trending" : undefined} trackClassName="gap-1 sm:gap-2">
        {trending.map((s, i) => (
          <div key={s.slug} className="relative flex shrink-0 snap-start pl-[calc(var(--poster-w)*0.36)]">
            <span
              aria-hidden
              className="text-ghost pointer-events-none absolute left-0 font-display leading-[0.75] font-extrabold tracking-[-0.08em] select-none"
              style={{
                fontSize: "calc(var(--poster-w) * 0.74)",
                // sit the number's baseline on the poster's bottom edge
                top: "calc(var(--poster-w) * 1.5 - var(--poster-w) * 0.74 * 0.75)",
              }}
            >
              {i + 1}
            </span>
            <PosterCard source={s} className="relative" />
          </div>
        ))}
      </Rail>
    </section>
  );
}
