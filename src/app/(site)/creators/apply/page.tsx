import type { Metadata } from "next";
import { BadgeCheck, ChartNoAxesColumn, Film, UserRound } from "lucide-react";
import { PageHeader } from "@/components/site/page-header";
import { CreatorApply } from "@/components/site/creator-apply";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Apply as a creator",
  description: "Cut scenepacks, clip packs or make editing audio? Apply to upload on L4PACKS and get credit on every upload.",
  path: "/creators/apply",
});

// /creators/apply: form left, "kya milta hai" + "kaise hota hai" right (lg+), phone pe form ke neeche
const perks = [
  { icon: <Film />, title: "Your name on every pack", text: "“Cut by you” on the pack page, the source list and the preview." },
  { icon: <UserRound />, title: "A creator profile", text: "All your packs in one place, with their download totals." },
  { icon: <ChartNoAxesColumn />, title: "Real download stats", text: "See what editors grab the most and cut more of it." },
  { icon: <BadgeCheck />, title: "The verified badge", text: "Given by L4 to creators with a steady record of clean packs." },
];
const steps = ["You apply with your Discord and a sample of your work.", "The L4 team checks the quality, cuts and naming.", "Approved? You get upload access in the admin panel. Every upload is checked before it goes live."];

export default function ApplyPage() {
  return (
    // --shell-max 1320px: header aur form ek hi line pe (form zyada chauda na ho)
    <div className="pt-14 [--shell-max:1320px]">
      <PageHeader
        crumb="Apply as a creator"
        icon={<BadgeCheck />}
        title={
          <>
            Cut packs <span className="text-accent-300">for L4</span>
          </>
        }
        text="Creators upload their own scenepacks, clip packs and creator kit files, get credit on every one and a profile with their downloads. Tell us about your work."
      />

      <div className="shell mt-10 grid grid-cols-1 items-start gap-8 pb-6 lg:grid-cols-[minmax(0,1fr)_340px] xl:gap-12">
        <CreatorApply />

        <aside className="cfh-in space-y-4 [animation-delay:120ms] lg:sticky lg:top-(--stick)">
          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5">
            <p className="font-mono text-[10px] tracking-[0.16em] text-accent-300 uppercase">What you get</p>
            <ul className="mt-4 space-y-4">
              {perks.map((p) => (
                <li key={p.title} className="flex gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-400/10 text-accent-300 [&>svg]:size-4">{p.icon}</span>
                  <span>
                    <span className="block text-[13.5px] font-semibold">{p.title}</span>
                    <span className="mt-0.5 block text-[12.5px] leading-snug text-white/50">{p.text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5">
            <p className="font-mono text-[10px] tracking-[0.16em] text-white/45 uppercase">How it works</p>
            <ol className="mt-4 space-y-3">
              {steps.map((s, i) => (
                <li key={s} className="flex gap-3 text-[13px] leading-snug text-white/65">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-white/[0.06] font-mono text-[11px] text-white/70">{i + 1}</span>
                  {s}
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}
