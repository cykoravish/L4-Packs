import type { Metadata } from "next";
import { Suspense } from "react";
import { Layers } from "lucide-react";
import { PackLibrary } from "@/components/site/pack-library";
import { PageHeader } from "@/components/site/page-header";
import { TicketGridSkeleton } from "@/components/ui/skeleton";
import { getCatalog } from "@/db/queries/site";
import { packTypes, typeLabel, typePlural } from "@/lib/catalog";
import { pageMeta } from "@/lib/seo";
import { formatCount, formatGb, hoursSince } from "@/lib/utils";

export const metadata: Metadata = pageMeta({
  title: "All scenepacks & clip packs",
  description: "Every ScenePack, Clip Pack and Intro on L4PACKS: search, filter by category, type and quality.",
  path: "/packs",
});

export const revalidate = 21600;

// /packs (naya design, 12 Dec): poori pack library. PackLibrary ?type= padhta hai, isliye Suspense.
// Abhi saare packs page ke saath jaate hain (filter browser mein); bahut packs hon toh server pe pages.
export default async function PacksPage() {
  const packs = (await getCatalog()).packs.map((p) => ({ ...p, hours: hoursSince(p.published) }));
  // Har type jiske packs hain: ScenePacks, Clip Packs, Intros
  const types = packTypes.map(([t]) => ({ n: packs.filter((p) => p.type === t).length, t })).filter((x) => x.n > 0);
  const totalGb = packs.reduce((n, p) => n + p.sizeGb, 0);

  return (
    // pt-14: fixed header ki jagah
    <div className="pt-14">
      <PageHeader
        crumb="All packs"
        icon={<Layers />}
        title={
          <>
            The pack <span className="text-accent-300">library</span>
          </>
        }
        text="Every ScenePack, Clip Pack and Intro we've cut. Search a character, then narrow it down by category, type or quality."
        stats={[
          { value: formatCount(packs.length), label: "packs" },
          ...types.map(({ n, t }) => ({ value: formatCount(n), label: n === 1 ? typeLabel[t] : typePlural[t] })),
          { value: totalGb >= 1000 ? `${(totalGb / 1000).toFixed(1)} TB` : formatGb(Math.round(totalGb * 10) / 10), label: "of footage" },
        ]}
      />
      <Suspense fallback={<div className="mt-8"><TicketGridSkeleton /></div>}>
        <div className="shell mt-8">
          <PackLibrary packs={packs} />
        </div>
      </Suspense>
    </div>
  );
}
