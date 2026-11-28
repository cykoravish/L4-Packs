import { AudioLines, Captions, Eraser, ScanSearch, Sparkles, Wand2, Wrench } from "lucide-react";
import { tools } from "@/lib/mock-data";
import { InstagramIcon } from "@/components/ui/brand-icons";

const icons = [Sparkles, Eraser, Captions, ScanSearch, AudioLines, Wand2];

/** Slim "coming soon" strip — Tools are out of scope for now, this just sets expectations. */
export function ToolsTeaser() {
  return (
    <section id="tools" className="shell scroll-mt-24">
      <div className="flex flex-col gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 sm:p-5 lg:flex-row lg:items-center lg:gap-8 lg:px-6">
        <div className="flex shrink-0 items-center gap-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/[0.04] text-white/60 ring-1 ring-white/[0.08]">
            <Wrench className="size-5" />
          </span>
          <div>
            <h2 className="flex items-center gap-2 font-display text-[17px] leading-tight font-bold tracking-[-0.01em] text-white sm:text-[19px]">
              Editor tools
              <span className="rounded-full bg-accent-500/15 px-1.5 py-px font-mono text-[9px] font-semibold tracking-[0.14em] text-accent-200 ring-1 ring-accent-400/30">
                SOON
              </span>
            </h2>
            <p className="mt-1 text-[13.5px] text-(--subtle)">Free tools for the boring parts of editing.</p>
          </div>
        </div>

        <ul className="flex flex-1 flex-wrap gap-1.5 lg:justify-center">
          {tools.map((t, i) => {
            const Icon = icons[i % icons.length];
            return (
              <li
                key={t.name}
                title={t.desc}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.03] px-2.5 py-1 text-[12px] text-white/55 ring-1 ring-white/[0.07]"
              >
                <Icon className="size-3.5 text-white/40 lg:max-2xl:hidden" />
                {t.name}
              </li>
            );
          })}
        </ul>

        <a
          href="https://www.instagram.com/l4scenepacks/"
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-9 shrink-0 items-center gap-2 self-start rounded-full border border-white/10 px-4 text-[12.5px] font-medium text-white/80 transition-colors hover:border-white/25 hover:text-white lg:self-center"
        >
          <InstagramIcon className="size-3.5" /> Get notified
        </a>
      </div>
    </section>
  );
}
