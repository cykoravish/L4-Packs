import { trending } from "@/lib/mock-data";
import { PosterCard } from "@/components/ui/poster-card";
import { Rail } from "@/components/ui/rail";

/**
 * Top 10 row: baaki rows jaisi hi saaf row; rank card ke top-left kone pe chhote notch mein (PosterCard `rank`).
 * Pehle bade ghost numbers card ke peeche the, Ravish ko pasand nahi aaye (1 Dec).
 */
export function TrendingTop10({ viewAll = true }: { viewAll?: boolean }) {
  return (
    <section id="trending" className="scroll-mt-24">
      <Rail title="Top 10 trending" meta="This week" href={viewAll ? "/trending" : undefined}>
        {trending.map((s, i) => (
          <PosterCard key={s.slug} source={s} rank={i + 1} />
        ))}
      </Rail>
    </section>
  );
}
