import { ChevronRight, LayoutGrid } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { ResourceIcon } from "@/components/ui/category-icon";
import { kitPages as resources, type ResourceId } from "@/lib/kit-pages";
import { cn, statLabel } from "@/lib/utils";
import { CenterActive } from "./center-active";

// Creator Kit (music, SFX, voice lines, pictures, overlays, tutorials) ke saare pages ka shared header + tabs.

type KitId = ResourceId | "all";

/** Chhota header: breadcrumb, icon + naam, ek line text (+ ginti), neeche kit ke tabs. `crumb`: SFX folder ka naam */
export function KitHeader({ active, title, text, stats = [], crumb }: { active: KitId; title: string; text: string; stats?: { value: string | number; label: string }[]; crumb?: string }) {
  // Khaali kit mein "0 lines, 0 characters" nahi
  const shown = stats.filter((s) => s.value !== 0);
  return (
    <header className="shell pt-8 sm:pt-10">
      <div className="cfh-in">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[12.5px] text-white/60">
          <Link href="/" className="hover:text-white">Home</Link>
          <ChevronRight className="size-3.5" />
          {active === "all" ? <span className="text-white/70">Creator Kit</span> : <Link href="/resources" className="hover:text-white">Creator Kit</Link>}
          {crumb && active !== "all" && (
            <>
              <ChevronRight className="size-3.5" />
              <Link href={`/${active}`} className="hover:text-white">{resources.find((r) => r.id === active)!.label}</Link>
            </>
          )}
        </nav>
        <div className="mt-4 flex items-center gap-3.5">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent-400 text-on-accent sm:size-12">
            {active === "all" ? <LayoutGrid className="size-6" /> : <ResourceIcon id={active} className="size-6" />}
          </span>
          <h1 className="live-head min-w-0 font-display text-[clamp(1.9rem,4.4vw,3rem)] leading-none font-extrabold tracking-[-0.04em]">{title}</h1>
        </div>
        <p className="mt-3 max-w-2xl text-[14.5px] leading-relaxed text-white/60">
          {text}
          {shown.length > 0 && <span className="text-white/45"> {shown.map((s) => `${s.value} ${statLabel(s.value, s.label)}`).join(" · ")}</span>}
        </p>
      </div>
      <div className="cfh-in mt-5 [animation-delay:120ms]">
        <KitNav active={active} />
      </div>
    </header>
  );
}

/** Kit ke pages ke beech tabs (asli links), phone pe side-scroll */
export function KitNav({ active }: { active?: KitId }) {
  const tabs: { id: KitId; label: string; href: string }[] = [{ id: "all", label: "Overview", href: "/resources" }, ...resources];
  return (
    <nav aria-label="Creator Kit" className="cfs-chips no-scrollbar -mx-(--gutter) overflow-x-auto px-(--gutter)">
      <CenterActive />
      <div className="flex w-max gap-1 rounded-2xl border border-white/[0.07] bg-[#0c0d0e]/70 p-1 backdrop-blur-xl">
        {tabs.map((t) => {
          const on = t.id === active;
          return (
            <Link
              key={t.id}
              href={t.href}
              aria-current={on ? "page" : undefined}
              className={cn(
                "flex h-9 items-center gap-2 rounded-xl px-3 text-[13px] whitespace-nowrap transition-colors pointer-coarse:h-11",
                on ? "bg-accent-400 font-semibold text-on-accent" : "text-white/60 hover:bg-white/[0.04] hover:text-white",
              )}
            >
              {t.id === "all" ? <LayoutGrid className="size-4" /> : <ResourceIcon id={t.id} className="size-4" />}
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/** Kit pages ke filter chips (genre, folder, app …) count ke saath */
export function KitChip({ on, onClick, label, count }: { on: boolean; onClick: () => void; label: string; count?: number }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[12.5px] whitespace-nowrap transition-colors pointer-coarse:h-10",
        on ? "bg-accent-400 font-semibold text-on-accent" : "bg-white/[0.04] text-white/65 ring-1 ring-white/[0.06] hover:text-white",
      )}
    >
      {label}
      {count !== undefined && <span className={cn("font-mono text-[10px]", on ? "text-on-accent/60" : "text-white/35")}>{count}</span>}
    </button>
  );
}

/** Kit lists ka toolbar: search + (optional) select, neeche chips. Source page jaisa look. */
export function KitToolbar({ search, controls, chips }: { search: React.ReactNode; controls?: React.ReactNode; chips?: React.ReactNode }) {
  return (
    <div className="@container z-30 -mx-1.5 rounded-2xl border border-white/[0.07] bg-[#0c0d0e]/[0.97] p-1.5 shadow-[0_18px_40px_-26px_rgb(0_0_0/0.9)] backdrop-blur-xl md:sticky md:top-[62px]">
      <div className="flex flex-wrap items-center gap-1.5">
        {search}
        {controls}
      </div>
      {chips && <div className="cfs-chips no-scrollbar mt-1.5 flex gap-1 overflow-x-auto">{chips}</div>}
    </div>
  );
}
