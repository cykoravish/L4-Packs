import type { Source } from "@/lib/mock-data";
import { PosterCard } from "@/components/ui/poster-card";
import { Rail } from "@/components/ui/rail";

type SourceRowProps = {
  id?: string;
  eyebrow?: string;
  title: React.ReactNode;
  description?: string;
  href?: string;
  sources: Source[];
  showCategory?: boolean;
};

export function SourceRow({ id, eyebrow, title, description, href, sources, showCategory = true }: SourceRowProps) {
  return (
    <section id={id} className="scroll-mt-28">
      <Rail eyebrow={eyebrow} title={title} description={description} href={href}>
        {sources.map((s) => (
          <PosterCard key={s.slug} source={s} showCategory={showCategory} />
        ))}
      </Rail>
    </section>
  );
}
