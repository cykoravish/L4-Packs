import type { Source } from "@/lib/mock-data";
import { PosterCard } from "@/components/ui/poster-card";
import { Rail } from "@/components/ui/rail";

type SourceRowProps = {
  id?: string;
  title: React.ReactNode;
  meta?: string;
  href?: string;
  sources: Source[];
  showCategory?: boolean;
};

export function SourceRow({ id, title, meta, href, sources, showCategory = true }: SourceRowProps) {
  return (
    <section id={id} className="scroll-mt-24">
      <Rail title={title} meta={meta} href={href}>
        {sources.map((s) => (
          <PosterCard key={s.slug} source={s} showCategory={showCategory} />
        ))}
      </Rail>
    </section>
  );
}
