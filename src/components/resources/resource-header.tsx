import { IntentLink as Link } from "@/components/ui/intent-link";
import { LayoutGrid, Wrench } from "lucide-react";
import { resources, type ResourceId } from "@/lib/mock-resources";
import { ResourceIcon } from "@/components/ui/category-icon";
import { cn, formatCount } from "@/lib/utils";

type ResourceHeaderProps = {
  /** Kaunsa tab active hai ("all" = /resources hub) */
  active: ResourceId | "all";
  title: string;
  description: string;
  /** Title ke saath chhota mono count, jaise "450 tracks" */
  meta?: string;
  children?: React.ReactNode;
};

/**
 * Har resource page ka header: H1 + description + tabs, jinse Music / SFX / Voice lines /
 * Pictures ke beech ek click mein ja sakte ho (editpacks ki chip row jaisa).
 */
export function ResourceHeader({ active, title, description, meta, children }: ResourceHeaderProps) {
  return (
    <header className="shell pt-24 sm:pt-28">
      <p className="eyebrow">Resources</p>
      <h1 className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1 font-display text-[clamp(2rem,4vw,3rem)] leading-[1.02] font-extrabold tracking-[-0.035em] text-white">
        {title}
        {meta && <span className="font-mono text-[12px] font-normal tracking-normal text-white/35">{meta}</span>}
      </h1>
      <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-(--subtle)">{description}</p>

      <nav aria-label="Resource types" className="no-scrollbar -mx-1 mt-6 flex gap-2 overflow-x-auto px-1 pb-1">
        <Tab href="/resources" active={active === "all"} icon={<LayoutGrid className="size-3.5" />}>
          All
        </Tab>
        {resources.map((r) => (
          <Tab key={r.id} href={r.href} active={active === r.id} icon={<ResourceIcon id={r.id} className="size-3.5" />}>
            {r.label}
            <span className={cn("font-mono text-[10.5px]", active === r.id ? "text-ink-950/50" : "text-white/35")}>
              {formatCount(r.count)}
            </span>
          </Tab>
        ))}
        <Tab href="/tools" icon={<Wrench className="size-3.5" />} muted>
          Tools
          <span className="rounded-full bg-accent-500/20 px-1.5 py-px font-mono text-[9px] tracking-[0.14em] text-accent-200">SOON</span>
        </Tab>
      </nav>

      {children}
    </header>
  );
}

function Tab({
  href,
  active,
  muted,
  icon,
  children,
}: {
  href: string;
  active?: boolean;
  muted?: boolean;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-2 rounded-full px-3.5 text-[13px] font-medium whitespace-nowrap transition-colors duration-300",
        active
          ? "bg-white text-ink-950"
          : cn(
              "bg-white/[0.04] ring-1 ring-white/10 hover:bg-white/[0.08] hover:text-white",
              muted ? "text-white/45" : "text-white/70",
            ),
      )}
    >
      {icon}
      {children}
    </Link>
  );
}
