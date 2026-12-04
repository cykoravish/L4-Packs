import { cn } from "@/lib/utils";

/** Shimmering placeholder block (design-system skeleton loader). */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "animate-shimmer rounded-xl bg-[linear-gradient(90deg,rgb(255_255_255/0.03)_0%,rgb(255_255_255/0.07)_50%,rgb(255_255_255/0.03)_100%)] bg-[length:200%_100%]",
        className,
      )}
    />
  );
}

/** Placeholder for a listing page: title, filter row and a grid of 2:3 cards. */
export function PosterGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className="shell" role="status" aria-label="Loading">
      <Skeleton className="h-10 w-56" />
      <Skeleton className="mt-3 h-4 w-80 max-w-full" />
      <Skeleton className="mt-8 h-8 w-full max-w-lg rounded-full" />
      <div className="poster-grid mt-6">
        {Array.from({ length: count }, (_, i) => (
          <div key={i}>
            <Skeleton className="aspect-[2/3] w-full" />
            <Skeleton className="mt-2.5 h-3.5 w-3/4" />
            <Skeleton className="mt-1.5 h-3 w-1/2" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Source / pack detail page ka placeholder: left mein 2:3 poster + details, right mein title aur pack rows. */
export function DetailSkeleton() {
  return (
    <div
      className="shell grid gap-8 pt-24 sm:pt-28 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[280px_minmax(0,1fr)] xl:gap-12"
      role="status"
      aria-label="Loading"
    >
      <div className="flex gap-4 lg:block">
        <Skeleton className="aspect-[2/3] w-28 shrink-0 rounded-2xl sm:w-36 lg:w-full" />
        <div className="flex-1 space-y-3 lg:mt-5">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-4 w-full" />
          ))}
        </div>
      </div>
      <div className="min-w-0">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="mt-4 h-11 w-3/4 max-w-xl" />
        <Skeleton className="mt-4 h-4 w-64 max-w-full" />
        <Skeleton className="mt-5 h-4 w-full max-w-2xl" />
        <Skeleton className="mt-2 h-4 w-2/3 max-w-xl" />
        <Skeleton className="mt-8 h-9 w-full max-w-lg rounded-full" />
        <div className="mt-6 space-y-3">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-2xl" />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Category page (/anime …): hero ki jagah ek bada block, phir poster grid. */
export function CategorySkeleton() {
  return (
    <div role="status" aria-label="Loading">
      <Skeleton className="h-[600px] w-full rounded-none sm:h-[640px] lg:h-[min(88svh,760px)]" />
      <div className="mt-10">
        <PosterGridSkeleton />
      </div>
    </div>
  );
}
