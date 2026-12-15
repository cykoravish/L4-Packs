import { Check, Pencil } from "lucide-react";
import { cn } from "@/lib/utils";

/** Ek step: khula, ya ho chuka toh ek line ki summary + "Change" */
export function Step({ n, title, summary, open, done, onEdit, children }: { n: number; title: string; summary?: string | null; open: boolean; done: boolean; onEdit: () => void; children: React.ReactNode }) {
  return (
    <li className={cn("rounded-2xl border transition-colors", open ? "border-white/12 bg-white/[0.02] p-4 sm:p-5" : "border-white/[0.07] bg-white/[0.015] px-4 py-3")}>
      <div className="flex items-center gap-3">
        <span className={cn("grid size-6 shrink-0 place-items-center rounded-full font-mono text-[11px]", open ? "bg-accent-400 text-on-accent" : done ? "bg-accent-400/15 text-accent-300" : "bg-white/[0.06] text-white/50")}>
          {done && !open ? <Check className="size-3.5" /> : n}
        </span>
        <h2 className={cn("min-w-0 flex-1", open ? "text-[15px] font-semibold" : "text-[13.5px] text-white/55")}>
          {title}
          {!open && summary && <span className="font-medium text-white wrap-anywhere max-sm:block sm:ml-2">{summary}</span>}
        </h2>
        {!open && done && (
          <button type="button" onClick={onEdit} aria-label={`Change: ${title}`} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[12px] text-white/55 transition-colors hover:bg-white/[0.05] hover:text-white">
            <Pencil className="size-3" /> Change
          </button>
        )}
      </div>
      {open && <div className="mt-4">{children}</div>}
    </li>
  );
}

export function Choice({ on, icon, title, text, note, disabled, onClick }: { on: boolean; icon?: React.ReactNode; title: string; text: string; note?: string; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex h-full gap-3 rounded-xl border p-3.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45",
        on ? "border-accent-400/60 bg-accent-400/[0.07]" : "border-white/[0.08] bg-white/[0.02] enabled:hover:border-white/20",
      )}
    >
      {icon && <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg [&>svg]:size-4.5", on ? "bg-accent-400 text-on-accent" : "bg-white/[0.05] text-white/70")}>{icon}</span>}
      <span className="min-w-0">
        <span className="flex items-center gap-2 text-[14px] font-semibold text-white">
          {title}
          {on && <Check className="size-3.5 text-accent-300" />}
        </span>
        <span className="mt-0.5 block text-[12.5px] leading-snug text-white/55">{text}</span>
        {note && <span className="mt-1.5 block text-[11.5px] leading-snug text-amber-200/80">{note}</span>}
      </span>
    </button>
  );
}
