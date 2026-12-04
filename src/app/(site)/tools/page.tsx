import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { AudioLines, Captions, Eraser, Lock, ScanSearch, Sparkles, Wand2 } from "lucide-react";
import { tools } from "@/lib/mock-data";
import { InstagramIcon } from "@/components/ui/brand-icons";

export const metadata: Metadata = pageMeta({
  title: "Editor tools — coming soon",
  description: "Free tools for the boring parts of editing: upscaling, background removal, captions and more. Coming soon.",
  path: "/tools",
});

const icons = [Sparkles, Eraser, Captions, ScanSearch, AudioLines, Wand2];

// Tools are out of scope for the initial build — this page only sets expectations.
export default function ToolsPage() {
  return (
    <section className="shell pt-28 sm:pt-32" aria-labelledby="tools-title">
      <div className="mx-auto max-w-2xl text-center">
        <span className="inline-flex items-center rounded-full bg-accent-400/12 px-2.5 py-1 font-mono text-[10px] font-semibold tracking-[0.16em] text-accent-200 ring-1 ring-accent-400/30">
          COMING SOON
        </span>
        <h1
          id="tools-title"
          className="mt-4 font-display text-[clamp(2rem,4.5vw,3.25rem)] leading-[1.05] font-extrabold tracking-[-0.035em] text-white"
        >
          Editor tools
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-(--subtle)">
          Free tools for the boring parts of editing — so you can spend your time on the cut, not the prep.
        </p>
        <a
          href="https://www.instagram.com/l4scenepacks/"
          target="_blank"
          rel="noreferrer"
          className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-accent-gradient px-5 text-[14px] font-semibold text-on-accent"
        >
          <InstagramIcon className="size-4" /> Get notified on Instagram
        </a>
      </div>

      <ul className="mx-auto mt-14 grid max-w-5xl gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tools.map((t, i) => {
          const Icon = icons[i % icons.length];
          return (
            <li key={t.name} className="relative rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5">
              <span className="grid size-11 place-items-center rounded-xl bg-white/[0.04] text-white/60 ring-1 ring-white/[0.08]">
                <Icon className="size-5" />
              </span>
              <h2 className="mt-4 text-[15px] font-semibold text-white/90">{t.name}</h2>
              <p className="mt-1 text-[13.5px] text-white/45">{t.desc}</p>
              <Lock className="absolute top-5 right-5 size-4 text-white/25" aria-label="Locked" />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
