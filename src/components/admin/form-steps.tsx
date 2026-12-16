import { Check, CircleAlert, LoaderCircle, Pencil } from "lucide-react";
import { Field, input, primaryBtn } from "@/components/site/form-bits";
import { parseLength } from "@/lib/pack-rules";
import { cn } from "@/lib/utils";

/** Phone pe 16px: isse chhota ho toh iPhone input pe tap karte hi page zoom kar deta hai */
export const field = cn(input, "text-[16px] sm:text-[14px]");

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

/** Segmented ke liye: buttons ka group <label> ke andar nahi hona chahiye */
export function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="mb-1.5 text-[12.5px] font-medium text-white/75">{label}</p>
      {children}
    </div>
  );
}

export function LengthField({ value, onChange, hint = "Like 8:27" }: { value: string; onChange: (v: string) => void; hint?: string }) {
  return (
    <Field label="Length" hint={hint}>
      <input value={value} onChange={(e) => onChange(e.target.value.replace(/[^\d:]/g, "").slice(0, 8))} placeholder="8:27" className={cn(field, value && !parseLength(value) && "border-rose-400/50")} />
    </Field>
  );
}

/** "Still to do" ki list + save button. Sab bhar jaaye tabhi button chalta hai. `label`: owner ka button */
export function SaveBox({ owner, todo, busy, error, label, ready, onSave }: { owner: boolean; todo: string[]; busy: string | null; error: string | null; label: string; ready?: string; onSave: () => void }) {
  return (
    <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
      {todo.length > 0 ? (
        <>
          <p className="text-[13px] font-medium text-white/85">Still to do</p>
          <ul className="mt-2 space-y-1.5 text-[12.5px] text-white/60">
            {todo.map((m) => (
              <li key={m} className="flex gap-2">
                <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-white/35" />
                {m}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="flex items-center gap-2 text-[13px] font-medium text-accent-300">
          <Check className="size-4" /> {ready ?? (owner ? "Ready to publish" : "Ready to send")}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 rounded-xl bg-rose-400/10 px-3 py-2.5 text-[12.5px] leading-relaxed text-rose-200">
          {error}
        </p>
      )}
      <button type="button" disabled={busy !== null || todo.length > 0} onClick={onSave} className={cn(primaryBtn, "mt-4 h-11 w-full")}>
        {busy ? (
          <>
            <LoaderCircle className="size-4 animate-spin" /> <span aria-live="polite">{busy}</span>
          </>
        ) : owner ? (
          label
        ) : (
          "Send for approval"
        )}
      </button>
      {!owner && <p className="mt-2 text-center text-[12px] text-white/50">{APPROVAL_NOTE}</p>}
    </div>
  );
}

export const APPROVAL_NOTE = "It goes live when the owner approves it.";
/** Phase 4 tak: public pages abhi mock data dikhate hain */
export const DEMO_NOTE = "The public pages still show demo content, they switch to the real uploads in a later update.";

/** Save ke baad. Pehla action = mukhya button */
export function DoneCard({ title, text, actions }: { title: string; text: string; actions: [label: string, onClick: () => void][] }) {
  return (
    <section className="flex flex-col items-center rounded-2xl border border-white/[0.07] bg-white/[0.02] px-5 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-accent-400 text-on-accent">
        <Check className="size-6" strokeWidth={3} />
      </span>
      <h2 className="mt-4 font-display text-[1.4rem] font-bold tracking-[-0.02em]">{title}</h2>
      <p className="mt-1.5 max-w-md text-[13.5px] leading-relaxed text-white/60">{text}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {actions.map(([label, onClick], n) => (
          <button
            key={label}
            type="button"
            autoFocus={n === 0}
            onClick={onClick}
            className={n === 0 ? cn(primaryBtn, "min-h-10 py-2") : "h-10 rounded-xl border border-white/12 px-4 text-[13.5px] text-white/85 transition-colors hover:border-white/30 hover:text-white"}
          >
            {label}
          </button>
        ))}
      </div>
    </section>
  );
}
