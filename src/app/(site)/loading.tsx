import { PosterGridSkeleton } from "@/components/ui/skeleton";

// Click ke turant baad yeh dikhta hai jab tak naya page server se aa raha ho (zyada tar listing pages grid hi hain)
export default function Loading() {
  return (
    <div className="pt-28 sm:pt-32">
      <PosterGridSkeleton />
    </div>
  );
}
