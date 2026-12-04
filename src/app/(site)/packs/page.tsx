import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { Suspense } from "react";
import { PackGrid } from "@/components/packs/pack-grid";
import { PosterGridSkeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = pageMeta({
  title: "Latest packs",
  description: "Every scenepack and clip pack on L4PACKS, newest first.",
  path: "/packs",
});

export default function PacksPage() {
  return (
    <div className="pt-28 sm:pt-32">
      {/* PackGrid reads ?type= from the URL, so it renders in the browser behind a skeleton */}
      <Suspense fallback={<PosterGridSkeleton />}>
        <PackGrid />
      </Suspense>
    </div>
  );
}
