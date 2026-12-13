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

/** Listing pages ka placeholder (naya PageHeader jaisa): breadcrumb, icon tile + naam, text, toolbar, cards. */
export function PosterGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className="shell pt-8 sm:pt-12" role="status" aria-label="Loading">
      <Skeleton className="h-3.5 w-28" />
      <div className="mt-5 flex items-center gap-4">
        <Skeleton className="size-12 shrink-0 rounded-2xl sm:size-14" />
        <Skeleton className="h-11 w-64 max-w-[70%] sm:h-14" />
      </div>
      <Skeleton className="mt-5 h-4 w-96 max-w-full" />
      <Skeleton className="mt-2 h-4 w-72 max-w-[80%]" />
      <Skeleton className="mt-10 h-12 w-full rounded-2xl" />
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

/** Search page: heading + bada search box, phir cards ki ek row. */
export function SearchSkeleton() {
  return (
    <div className="pt-14" role="status" aria-label="Loading">
      <div className="shell pt-10 sm:pt-16">
        <div className="mx-auto flex max-w-3xl flex-col items-center">
          <Skeleton className="h-11 w-72 max-w-full" />
          <Skeleton className="mt-7 h-14 w-full rounded-2xl sm:h-16" />
          <Skeleton className="mt-5 h-8 w-96 max-w-full" />
        </div>
      </div>
      <div className="shell mt-16">
        <Skeleton className="h-7 w-56" />
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className={cn("aspect-[2/3] w-full", i > 1 && "max-sm:hidden", i > 2 && "max-lg:hidden")} />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Category page (/anime …): naam + numbers | top 5, category tabs, top characters, title grid. */
export function CategorySkeleton() {
  return (
    <div className="pt-14" role="status" aria-label="Loading">
      <div className="shell pt-8 sm:pt-12">
        <div className="grid items-end gap-8 lg:grid-cols-[minmax(0,1fr)_380px] xl:gap-14">
          <div>
            <Skeleton className="h-3.5 w-28" />
            <div className="mt-5 flex items-center gap-4">
              <Skeleton className="size-12 rounded-2xl sm:size-14" />
              <Skeleton className="h-12 w-56" />
            </div>
            <Skeleton className="mt-5 h-4 w-full max-w-md" />
            <Skeleton className="mt-6 h-3.5 w-72 max-w-full" />
          </div>
          <Skeleton className="h-[300px] w-full rounded-2xl max-sm:hidden" />
        </div>
        <Skeleton className="mt-10 h-11 w-full max-w-4xl rounded-2xl" />
      </div>
      <div className="shell mt-16">
        <Skeleton className="h-7 w-48" />
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className={cn("aspect-[2/3] w-full", i > 1 && "max-sm:hidden", i > 2 && "max-lg:hidden")} />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Naye source page ka placeholder: poster + info | title + pack rows | sponsor rail (xl+). */
export function SourceSkeleton() {
  return (
    <div className="pt-14" role="status" aria-label="Loading">
      <div className="shell grid gap-7 pt-8 sm:pt-12 lg:grid-cols-[232px_minmax(0,1fr)] lg:gap-9 xl:grid-cols-[232px_minmax(0,1fr)_256px] 2xl:grid-cols-[272px_minmax(0,1fr)_296px] 2xl:gap-11">
        <div className="flex gap-4 lg:block">
          <Skeleton className="aspect-[2/3] w-24 shrink-0 rounded-2xl sm:w-36 lg:w-full" />
          <div className="flex-1 space-y-3 lg:mt-5">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-4 w-full" />
            ))}
          </div>
        </div>
        <div className="min-w-0">
          <Skeleton className="h-3.5 w-32" />
          <Skeleton className="mt-4 h-12 w-3/4 max-w-xl" />
          <Skeleton className="mt-4 h-4 w-full max-w-lg" />
          <Skeleton className="mt-7 h-12 w-full" />
          <div className="mt-6 space-y-2">
            {Array.from({ length: 7 }, (_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="aspect-video w-24 shrink-0 rounded-md" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-1/2" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
                <Skeleton className="h-8 w-9 rounded-lg sm:w-24" />
              </div>
            ))}
          </div>
        </div>
        <div className="hidden space-y-4 xl:block">
          <Skeleton className="h-56 w-full rounded-2xl" />
          <Skeleton className="h-44 w-full rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

/** Naye pack page ka placeholder: breadcrumb, 16:9 preview | info panel. */
export function PackSkeleton() {
  return (
    // Page jaisa: 2xl+ pe left mein source aside (poster + facts)
    <div className="pt-14 [--shell-max:1320px] 2xl:[--shell-max:1640px]" role="status" aria-label="Loading">
      <div className="shell pt-6 sm:pt-10">
        <Skeleton className="h-3.5 w-64 max-w-full" />
        <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(360px,1fr)] lg:gap-8 2xl:grid-cols-[224px_minmax(0,1.55fr)_minmax(360px,1fr)] 2xl:gap-x-10">
          <div className="hidden space-y-3 2xl:block">
            <Skeleton className="aspect-[2/3] w-full rounded-xl" />
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-24 w-full" />
          </div>
          <Skeleton className="aspect-video w-full rounded-2xl" />
          <div className="rounded-3xl border border-white/10 p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <Skeleton className="size-10 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5 w-32" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
            <Skeleton className="mt-5 h-8 w-3/4" />
            <Skeleton className="mt-3 h-3.5 w-full" />
            <Skeleton className="mt-5 h-32 w-full" />
            <Skeleton className="mt-6 h-12 w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Download page ka placeholder: sponsor | download card. */
export function DownloadSkeleton() {
  return (
    <div className="shell pt-6 sm:pt-10" role="status" aria-label="Loading">
      <Skeleton className="h-3.5 w-28" />
      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-8">
        <div>
          <Skeleton className="h-5 w-72 max-w-full" />
          <Skeleton className="mt-4 aspect-video w-full rounded-3xl" />
        </div>
        <div className="space-y-4">
          <Skeleton className="h-80 w-full rounded-3xl" />
          <Skeleton className="h-20 w-full rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

/** /packs ke toolbar + tickets ki jagah (PackLibrary URL padhta hai, isliye Suspense ke peeche) */
export function TicketGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className="shell" role="status" aria-label="Loading">
      <Skeleton className="h-[86px] w-full rounded-2xl" />
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
        {Array.from({ length: count }, (_, i) => (
          <Skeleton key={i} className="h-[124px] rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
