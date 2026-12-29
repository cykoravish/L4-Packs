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
    <div className="shell pt-8 sm:pt-10" role="status" aria-label="Loading">
      <Skeleton className="h-3.5 w-28" />
      <div className="mt-4 flex items-center gap-3.5">
        <Skeleton className="size-11 shrink-0 rounded-2xl sm:size-12" />
        <Skeleton className="h-10 w-64 max-w-[70%]" />
      </div>
      <Skeleton className="mt-3 h-4 w-96 max-w-full" />
      <Skeleton className="mt-8 h-12 w-full rounded-2xl" />
      <Posters className="mt-6" count={count} />
    </div>
  );
}

/** Search page: heading + search box, phir posters */
export function SearchSkeleton() {
  return (
    <div className="pt-14" role="status" aria-label="Loading">
      <div className="shell pt-10 sm:pt-14">
        <div className="mx-auto flex max-w-3xl flex-col items-center">
          <Skeleton className="h-10 w-72 max-w-full" />
          <Skeleton className="mt-6 h-14 w-full rounded-2xl" />
          <Skeleton className="mt-5 h-9 w-96 max-w-full" />
        </div>
      </div>
      <div className="shell mt-14">
        <Skeleton className="h-7 w-56" />
        <Posters className="mt-6" />
      </div>
    </div>
  );
}

/** Category page (/anime …): icon + naam, category tabs, toolbar, posters */
export function CategorySkeleton() {
  return (
    <div className="shell pt-22 sm:pt-26" role="status" aria-label="Loading">
      <Skeleton className="h-3.5 w-28" />
      <div className="mt-4 flex items-center gap-3.5">
        <Skeleton className="size-11 rounded-2xl sm:size-12" />
        <Skeleton className="h-10 w-48" />
      </div>
      <Skeleton className="mt-7 h-11 w-full max-w-4xl rounded-2xl" />
      <Skeleton className="mt-4 h-12 w-full rounded-2xl" />
      <Posters className="mt-6" count={12} />
    </div>
  );
}

function Posters({ count = 6, className }: { count?: number; className?: string }) {
  return (
    <div className={cn("poster-grid", className)}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i}>
          <Skeleton className="aspect-[2/3] w-full" />
          <Skeleton className="mt-2.5 h-3.5 w-3/4" />
          <Skeleton className="mt-1.5 h-3 w-1/2" />
        </div>
      ))}
    </div>
  );
}

/** Title page: poster + naam, facts, phir tabs, character cards aur pack cards | sponsor rail (xl+). */
export function SourceSkeleton() {
  return (
    <div className="pt-14" role="status" aria-label="Loading">
      <div className="shell pt-20 sm:pt-36 lg:pt-44">
        <div className="grid grid-cols-[104px_minmax(0,1fr)] items-end gap-x-4 sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-x-7 lg:grid-cols-[176px_minmax(0,1fr)]">
          <Skeleton className="aspect-[2/3] w-full rounded-2xl" />
          <div>
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="mt-3 h-10 w-3/4 max-w-xl sm:h-14" />
            <Skeleton className="mt-4 h-4 w-full max-w-md" />
            <Skeleton className="mt-5 h-9 w-full max-w-xl max-sm:hidden" />
          </div>
        </div>
      </div>
      <div className="shell mt-9 grid grid-cols-1 gap-10 xl:grid-cols-[minmax(0,1fr)_256px] 2xl:grid-cols-[minmax(0,1fr)_296px] 2xl:gap-12">
        <div className="min-w-0">
          <Skeleton className="h-11 w-full max-w-lg" />
          <div className="mt-5 flex gap-3 overflow-hidden">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="size-[84px] shrink-0 rounded-2xl sm:size-24" />
            ))}
          </div>
          <Skeleton className="mt-5 h-12 w-full rounded-2xl" />
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-[92px] rounded-2xl sm:h-[300px]" />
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

/** Pack page: breadcrumb, photo + naam, phir preview | info panel. */
export function PackSkeleton() {
  return (
    // Page jaisa: 2xl+ pe left mein source aside (poster + facts)
    <div className="pt-14 [--shell-max:1320px] 2xl:[--shell-max:1640px]" role="status" aria-label="Loading">
      <div className="shell pt-8 sm:pt-14">
        <Skeleton className="h-3.5 w-64 max-w-full" />
        <div className="2xl:grid 2xl:grid-cols-[224px_minmax(0,1fr)] 2xl:gap-10">
          <div className="mt-5 hidden space-y-3 2xl:block">
            <Skeleton className="aspect-[2/3] w-full rounded-xl" />
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-24 w-full" />
          </div>
          <div>
            <div className="mt-5 flex items-start gap-4 sm:gap-5">
              <Skeleton className="size-16 shrink-0 rounded-2xl sm:size-[84px]" />
              <div className="flex-1">
                <Skeleton className="h-8 w-3/4 max-w-lg sm:h-10" />
                <Skeleton className="mt-3 h-4 w-2/3 max-w-xs" />
              </div>
            </div>
            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(360px,1fr)] lg:gap-8">
              <Skeleton className="aspect-video w-full rounded-2xl" />
              <div className="rounded-3xl border border-white/10 p-5 sm:p-6">
                <Skeleton className="h-32 w-full" />
                <Skeleton className="mt-5 h-12 w-full" />
                <Skeleton className="mt-4 h-4 w-2/3" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Download page: sponsor upar, download card neeche. */
export function DownloadSkeleton() {
  return (
    <div className="shell pt-6 [--shell-max:1080px] sm:pt-8" role="status" aria-label="Loading">
      <Skeleton className="h-3.5 w-28" />
      <Skeleton className="mt-4 h-5 w-72 max-w-full" />
      <Skeleton className="mt-4 h-[56vw] w-full rounded-3xl lg:h-[min(438px,36vw,max(240px,calc(100svh-460px)))]" />
      <Skeleton className="mt-5 h-[210px] w-full rounded-3xl max-md:h-80" />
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
