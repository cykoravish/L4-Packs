import { ChevronRight } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { cn, statLabel } from "@/lib/utils";

type Stat = { value: string | number; label: string };

/**
 * Listing pages (/trending, /new, /packs) ka header: category page jaisa hi look (breadcrumb, lime
 * icon tile + bada naam, ek line text, mono stats). `aside` = right side ka chhota panel (lg+),
 * `children` = header ke neeche wali line (tabs / chips). `actions` = text ke theek neeche buttons
 * (info pages: Premium, Advertise).
 */
export function PageHeader({
  crumb,
  icon,
  title,
  text,
  stats,
  aside,
  actions,
  children,
}: {
  crumb: string;
  icon: React.ReactNode;
  title: React.ReactNode;
  text: string;
  stats?: Stat[];
  aside?: React.ReactNode;
  actions?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <header className="shell pt-8 sm:pt-10">
      <div className={cn("grid gap-8", !!aside && "lg:grid-cols-[minmax(0,1fr)_380px] xl:gap-14")}>
        <div className="cfh-in min-w-0">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[12.5px] text-white/60">
            <Link href="/" className="hover:text-white">Home</Link>
            <ChevronRight className="size-3.5" />
            <span className="text-white/70">{crumb}</span>
          </nav>
          <div className="mt-4 flex items-center gap-3.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent-400 text-on-accent sm:size-12 [&>svg]:size-6">
              {icon}
            </span>
            <h1 className="live-head font-display text-[clamp(1.9rem,4.4vw,3rem)] leading-none font-extrabold tracking-[-0.04em]">{title}</h1>
          </div>
          <p className="mt-3 max-w-xl text-[14.5px] leading-relaxed text-white/60">{text}</p>
          {stats && stats.length > 0 && (
            <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-white/55">
              {stats.map((s) => (
                <div key={s.label} className="flex gap-1.5">
                  <dt className="order-2">{statLabel(s.value, s.label)}</dt>
                  <dd className="text-white">{s.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {actions && <div className="mt-5">{actions}</div>}
        </div>
        {aside && <div className="cfh-in [animation-delay:100ms] max-lg:hidden">{aside}</div>}
      </div>
      {children && <div className="cfh-in mt-6 [animation-delay:140ms]">{children}</div>}
    </header>
  );
}
