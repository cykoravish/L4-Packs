import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { Suspense } from "react";
import { RequestBoard } from "@/components/request/request-board";
import { RequestForm } from "@/components/request/request-form";
import { Skeleton } from "@/components/ui/skeleton";
import { listRequests } from "@/db/queries/requests";

// ISR: page static banta hai, aur har 60 sec mein (pehle visitor pe) background mein naya banta hai
export const revalidate = 60;

export const metadata: Metadata = pageMeta({
  title: "Request a pack",
  description: "Can't find a character? Request a scenepack — the most-voted requests get cut and uploaded first.",
  path: "/request",
});

const steps = [
  { n: "01", title: "Request it", text: "Tell us the character and the title." },
  { n: "02", title: "Others vote", text: "The most-wanted requests rise to the top." },
  { n: "03", title: "We cut it", text: "Top requests get cut, upscaled and uploaded." },
];

export default function RequestPage() {
  return (
    <section className="shell pt-28 sm:pt-32" aria-labelledby="request-title">
      <div className="max-w-2xl">
        <h1
          id="request-title"
          className="flex items-center gap-3 font-display text-[clamp(1.75rem,3vw,2.4rem)] leading-tight font-bold tracking-[-0.03em] text-white"
        >
          <span aria-hidden className="h-[0.8em] w-1 shrink-0 rounded-full bg-accent-400" />
          Request a pack
        </h1>
        <p className="mt-2 text-[14.5px] leading-relaxed text-(--subtle)">
          Can&apos;t find your character? Ask for it. The most-voted requests get cut and uploaded first — usually within the week.
        </p>
      </div>

      <ol className="mt-8 grid gap-3 sm:grid-cols-3">
        {steps.map((s) => (
          <li key={s.n} className="flex items-start gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
            <span className="font-mono text-[11px] text-accent-300">{s.n}</span>
            <div>
              <p className="text-[14px] font-semibold text-white">{s.title}</p>
              <p className="mt-0.5 text-[13px] text-white/50">{s.text}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-8">
        {/* The form reads ?q= to prefill, so it renders in the browser */}
        <Suspense fallback={<Skeleton className="h-[460px] w-full rounded-2xl" />}>
          <RequestForm />
        </Suspense>
        <Suspense fallback={<Skeleton className="h-[460px] w-full rounded-2xl" />}>
          <DbRequestBoard />
        </Suspense>
      </div>
    </section>
  );
}

// Server pe DB se requests laata hai (cached), phir browser wale board ko de deta hai
async function DbRequestBoard() {
  const requests = await listRequests();
  return <RequestBoard requests={requests} />;
}
