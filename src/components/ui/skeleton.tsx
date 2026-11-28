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
