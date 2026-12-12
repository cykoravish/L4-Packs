import type { Metadata } from "next";
import { Suspense } from "react";
import { Layers } from "lucide-react";
import { PackLibrary } from "@/components/site/pack-library";
import { PageHeader } from "@/components/site/page-header";
import { TicketGridSkeleton } from "@/components/ui/skeleton";
import { packs } from "@/lib/mock-data";
import { pageMeta } from "@/lib/seo";
import { formatCount } from "@/lib/utils";

export const metadata: Metadata = pageMeta({
  title: "All packs",
  description: "Every scenepack and clip pack on L4PACKS: search, filter by category, type and quality.",
  path: "/packs",
});

// /packs (naya design, 12 Dec): poori pack library. PackLibrary ?type= padhta hai, isliye Suspense.
export default function PacksPage() {
  const scenepacks = packs.filter((p) => p.type === "scenepack").length;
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
        text="Every scenepack and clip pack we've cut. Search a character, then narrow it down by category, type or quality."
        stats={[
          { value: formatCount(packs.length), label: "packs" },
          { value: formatCount(scenepacks), label: "scenepacks" },
          { value: formatCount(packs.length - scenepacks), label: "clip packs" },
          { value: `${(totalGb / 1024).toFixed(1)} TB`, label: "of footage" },
        ]}
      />
      <div className="mt-10">
        <Suspense fallback={<TicketGridSkeleton />}>
          <PackLibrary />
        </Suspense>
      </div>
    </div>
  );
}
