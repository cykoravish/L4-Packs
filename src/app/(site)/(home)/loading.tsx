import { Skeleton } from "@/components/ui/skeleton";

/** Homepage ka dhaancha: heading + search, Library ke bade cards, titles ki row */
export default function Loading() {
  return (
    <div className="overflow-x-clip pt-14" role="status" aria-label="Loading">
      <div className="shell flex flex-col items-center pt-10 pb-10 sm:pt-16 sm:pb-12">
        <Skeleton className="h-[clamp(2.5rem,7vw,5.2rem)] w-[min(90%,52rem)]" />
        <Skeleton className="mt-5 h-4 w-[min(80%,30rem)]" />
        <Skeleton className="mt-8 h-14 w-full max-w-2xl rounded-2xl sm:h-16" />
        <Skeleton className="mt-4 h-7 w-80 max-w-full" />
      </div>
      <div className="shell">
        <Skeleton className="h-7 w-40" />
        <div className="mt-6 flex gap-3 sm:gap-4">
          {Array.from({ length: 9 }, (_, i) => (
            <Skeleton key={i} className="aspect-[4/5] w-[clamp(176px,17vw,250px)] shrink-0 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="mt-20 h-7 w-48" />
        <div className="mt-6 flex gap-3 sm:gap-4">
          {Array.from({ length: 12 }, (_, i) => (
            <Skeleton key={i} className="aspect-[2/3] w-(--poster-w) shrink-0" />
          ))}
        </div>
      </div>
    </div>
  );
}
