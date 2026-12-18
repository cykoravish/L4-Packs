import type { Metadata } from "next";
import { Suspense } from "react";
import { Layers } from "lucide-react";
import { PackLibrary } from "@/components/site/pack-library";
import { PageHeader } from "@/components/site/page-header";
import { TicketGridSkeleton } from "@/components/ui/skeleton";
import { getCatalog } from "@/db/queries/site";
import { pageMeta } from "@/lib/seo";
import { formatCount } from "@/lib/utils";

export const metadata: Metadata = pageMeta({
  title: "All packs",
  description: "Every scenepack and clip pack on L4PACKS: search, filter by category, type and quality.",
  path: "/packs",
});

export const revalidate = 3600;

// /packs (naya design, 12 Dec): poori pack library. PackLibrary ?type= padhta hai, isliye Suspense.
// Abhi saare packs page ke saath jaate hain (filter browser mein); bahut packs hon toh server pe pages.
export default async function PacksPage() {
  const now = Date.now();
  const packs = (await getCatalog()).packs.map((p) => ({ ...p, hours: (now - p.published) / 36e5 }));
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
          { value: totalGb >= 1024 ? `${(totalGb / 1024).toFixed(1)} TB` : `${Math.round(totalGb)} GB`, label: "of footage" },
        ]}
      />
      <div className="mt-10">
        <Suspense fallback={<TicketGridSkeleton />}>
          <PackLibrary packs={packs} />
        </Suspense>
      </div>
    </div>
  );
}
