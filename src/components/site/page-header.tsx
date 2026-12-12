import { ChevronRight } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { cn } from "@/lib/utils";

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
    <header className="shell pt-8 sm:pt-12">
      <div className={cn("grid items-end gap-8 lg:items-center", !!aside && "lg:grid-cols-[minmax(0,1fr)_380px] xl:gap-14")}>
        <div className="cfh-in min-w-0">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[12.5px] text-white/45">
            <Link href="/" className="hover:text-white">Home</Link>
            <ChevronRight className="size-3.5" />
            <span className="text-white/70">{crumb}</span>
          </nav>
          <div className="mt-5 flex items-center gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent-400 text-on-accent shadow-[0_14px_40px_-12px_rgb(195_239_46/0.45)] sm:size-14 [&>svg]:size-6 sm:[&>svg]:size-7">
              {icon}
            </span>
            <h1 className="font-display text-[clamp(2.2rem,5vw,3.6rem)] leading-[0.95] font-extrabold tracking-[-0.045em]">{title}</h1>
          </div>
          <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-white/60">{text}</p>
          {stats && (
            <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-2 font-mono text-[11.5px] text-white/50">
              {stats.map((s) => (
                <div key={s.label} className="flex gap-1.5">
                  <dt className="order-2">{s.label}</dt>
                  <dd className="text-white">{s.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {actions && <div className="mt-7">{actions}</div>}
        </div>
        {aside && <div className="cfh-in [animation-delay:100ms] max-lg:hidden">{aside}</div>}
      </div>
      {children && <div className="cfh-in mt-8 [animation-delay:140ms]">{children}</div>}
    </header>
  );
}
