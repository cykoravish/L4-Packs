import { IntentLink as Link } from "@/components/ui/intent-link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

type SectionHeadingProps = {
  title: React.ReactNode;
  /** Small mono note next to the title, e.g. "312 titles" */
  meta?: string;
  description?: string;
  href?: string;
  hrefLabel?: string;
  actions?: React.ReactNode;
  className?: string;
  as?: "h1" | "h2";
};

/** Row heading: accent bar + title (+ count), "View all" and optional controls on the right. */
export function SectionHeading({
  title,
  meta,
  description,
  href,
  hrefLabel = "View all",
  actions,
  className,
  as: Tag = "h2",
}: SectionHeadingProps) {
  const viewAll = (className: string) =>
    href && (
      <Link
        href={href}
        className={cn(
          "group inline-flex shrink-0 items-center gap-0.5 rounded-full py-1.5 pl-2 text-[13px] font-medium text-white/55 transition-colors hover:text-white",
          className,
        )}
      >
        {hrefLabel}
        <ChevronRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" />
      </Link>
    );

  return (
    // no row gap: controls that wrap below the title on phones add their own top margin
    <div className={cn("flex flex-wrap items-center gap-x-6", className)}>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-4">
          <Tag className="flex min-w-0 items-center gap-3 font-display text-[clamp(1.2rem,1.5vw,1.5rem)] leading-tight font-bold tracking-[-0.02em] text-white">
            <span aria-hidden className="heading-bar h-[0.85em] w-[3px] shrink-0 origin-bottom rounded-full bg-accent-400" />
            <span className="truncate">{title}</span>
            {meta && (
              <span className="hidden shrink-0 pt-1 font-mono text-[11px] font-normal tracking-normal text-white/35 sm:inline">
                {meta}
              </span>
            )}
          </Tag>
          {/* On phones "View all" stays next to the title; extra controls drop to their own line */}
          {viewAll("sm:hidden")}
        </div>
        {description && <p className="mt-2 max-w-lg text-[14px] leading-relaxed text-(--subtle)">{description}</p>}
      </div>
      {(href || actions) && (
        <div className="flex items-center gap-2 empty:hidden max-sm:w-full">
          {actions}
          {viewAll("max-sm:hidden")}
        </div>
      )}
    </div>
  );
}
