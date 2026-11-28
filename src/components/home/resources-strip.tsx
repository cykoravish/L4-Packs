import { music } from "@/lib/mock-resources";
import { AudioRow } from "@/components/audio/audio-row";
import { ResourceCards } from "@/components/resources/resource-cards";
import { SectionHeading } from "@/components/ui/section-heading";

/** Homepage section: chaar resource cards + trending audio ki chhoti list */
export function ResourcesStrip() {
  const trending = [...music].sort((a, b) => b.downloads - a.downloads).slice(0, 6);

  return (
    <section id="resources" aria-labelledby="resources-title" className="shell scroll-mt-24">
      <SectionHeading title={<span id="resources-title">Audio &amp; resources</span>} meta="Music · SFX · Voice lines · Pictures" href="/resources" />
      <div className="mt-5 grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] xl:gap-8">
        <ResourceCards />
        <div>
          <p className="mb-3 font-mono text-[10.5px] tracking-[0.16em] text-white/40 uppercase">Trending audio</p>
          <div className="space-y-2">
            {trending.map((m) => (
              <AudioRow key={m.id} item={m} compact />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
