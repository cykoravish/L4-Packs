import { AudioLines, Captions, Eraser, Lock, ScanSearch, Sparkles, Wand2 } from "lucide-react";
import { tools } from "@/lib/mock-data";
import { InstagramIcon } from "@/components/ui/brand-icons";
import { Reveal } from "@/components/ui/reveal";
import { SectionHeading } from "@/components/ui/section-heading";

const icons = [Sparkles, Eraser, Captions, ScanSearch, AudioLines, Wand2];

export function ToolsTeaser() {
  return (
    <section id="tools" className="mx-auto max-w-6xl scroll-mt-24 px-5 sm:px-8">
      <SectionHeading
        eyebrow="Coming soon"
        title="Editor tools"
        description="Free tools for the boring parts of editing — so you can spend your time on the cut, not the prep."
        actions={
          <a
            href="https://www.instagram.com/l4scenepacks/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center gap-2 rounded-full border border-white/10 px-4 text-[12.5px] font-medium text-white/80 transition-colors hover:border-white/25 hover:text-white"
          >
            <InstagramIcon className="size-3.5" /> Get notified
          </a>
        }
      />

      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tools.map((t, i) => {
          const Icon = icons[i % icons.length];
          return (
            <Reveal key={t.name} delay={i * 50}>
              <div className="flex h-full items-center gap-3.5 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/[0.04] text-white/45 ring-1 ring-white/[0.08]">
                  <Icon className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-[14px] font-medium text-white/85">{t.name}</h3>
                  <p className="mt-0.5 truncate text-[12.5px] text-white/40">{t.desc}</p>
                </div>
                <Lock className="size-3.5 shrink-0 text-white/25" />
              </div>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}
