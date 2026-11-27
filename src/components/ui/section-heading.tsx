import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

type SectionHeadingProps = {
  eyebrow?: string;
  title: React.ReactNode;
  description?: string;
  href?: string;
  hrefLabel?: string;
  actions?: React.ReactNode;
  className?: string;
};

export function SectionHeading({
  eyebrow,
  title,
  description,
  href,
  hrefLabel = "View all",
  actions,
  className,
}: SectionHeadingProps) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-x-6 gap-y-4", className)}>
      <div className="min-w-0">
        {eyebrow && (
          <p className="eyebrow mb-2 flex items-center gap-2 text-[10px]">
            <span className="size-1 rounded-full bg-accent-400" />
            {eyebrow}
          </p>
        )}
        <h2 className="font-display text-[clamp(1.4rem,2.4vw,1.9rem)] leading-[1.1] font-bold tracking-[-0.025em] text-white">
          {title}
        </h2>
        {description && <p className="mt-2 max-w-lg text-[14px] leading-relaxed text-(--subtle)">{description}</p>}
      </div>
      <div className="flex items-center gap-2 max-sm:w-full max-sm:justify-between">
        {href && (
          <Link
            href={href}
            className="group inline-flex items-center gap-1.5 rounded-full py-2 font-mono max-sm:order-last sm:px-3 text-[11px] font-medium tracking-[0.16em] text-(--muted) uppercase transition-colors hover:text-white"
          >
            {hrefLabel}
            <ArrowUpRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
        )}
        {actions}
      </div>
    </div>
  );
}
