"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { saveCategory, saveCategoryOrder } from "@/app/admin/sources/actions";
import { Field, input, primaryBtn } from "@/components/site/form-bits";
import type { AdminCategory } from "@/db/queries/sources";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "./confirm-dialog";
import { DoneNote } from "./user-controls";

const field = cn(input, "text-[16px] sm:text-[14px]");
const arrow = "grid size-9 place-items-center rounded-lg text-white/55 transition-colors hover:bg-white/[0.06] hover:text-white disabled:opacity-20 disabled:hover:bg-transparent";

/** Categories: order (upar / neeche) aur naam + text. Nayi category yahan se nahi banti, uske saath permission bhi chahiye. */
export function CategoryList({ categories }: { categories: AdminCategory[] }) {
  const router = useRouter();
  const [order, setOrder] = useState<string[] | null>(null); // null = jaisa DB mein hai
  const [editing, setEditing] = useState<AdminCategory | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const ids = order ?? categories.map((c) => c.id);
  const list = ids.map((id) => categories.find((c) => c.id === id)!);
  const move = (i: number, by: 1 | -1) => {
    const next = [...ids];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setDone(null);
    setOrder(next);
  };

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const r = await saveCategoryOrder(ids);
      if (r.ok) {
        setDone(r.message);
        setOrder(null);
        router.refresh();
      } else setError(r.message);
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    }
    setBusy(false);
  }

  return (
    <>
      <ul className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02]">
        {list.map((c, i) => (
          <li key={c.id} className="flex items-center gap-2 py-2 pr-3 pl-2 sm:gap-3">
            <span className="flex shrink-0">
              <button type="button" aria-label={`Move ${c.plural} up`} disabled={i === 0 || busy} onClick={() => move(i, -1)} className={arrow}>
                <ArrowUp className="size-4" />
              </button>
              <button type="button" aria-label={`Move ${c.plural} down`} disabled={i === list.length - 1 || busy} onClick={() => move(i, 1)} className={arrow}>
                <ArrowDown className="size-4" />
              </button>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13.5px] font-medium text-white/90">{c.plural}</span>
              <span className="block truncate text-[12px] text-white/50">{c.description || "No description"}</span>
            </span>
            <span className="shrink-0 text-[12.5px] text-white/50 tabular-nums max-sm:hidden">{c.sources === 1 ? "1 title" : `${c.sources} titles`}</span>
            <button
              type="button"
              onClick={() => {
                setDone(null);
                setEditing(c);
              }}
              className="h-9 shrink-0 rounded-lg border border-white/12 px-3 text-[13px] text-white/85 transition-colors hover:border-white/30 hover:text-white"
            >
              Edit
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex min-h-10 flex-wrap items-center gap-3">
        {order && (
          <>
            <button type="button" onClick={save} disabled={busy} className={cn(primaryBtn, "h-10")}>
              {busy ? "Saving…" : "Save order"}
            </button>
            <button type="button" onClick={() => setOrder(null)} disabled={busy} className="h-10 px-2 text-[13.5px] text-white/65 hover:text-white">
              Discard
            </button>
          </>
        )}
        {error ? (
          <p role="alert" className="text-[13px] text-rose-200">
            {error}
          </p>
        ) : (
          <DoneNote text={done} />
        )}
      </div>
      {editing && <EditDialog category={editing} onClose={() => setEditing(null)} onDone={setDone} />}
    </>
  );
}

function EditDialog({ category: c, onClose, onDone }: { category: AdminCategory; onClose: () => void; onDone: (m: string) => void }) {
  const [draft, setDraft] = useState({ label: c.label, plural: c.plural, description: c.description, groupLabel: c.groupLabel });
  const set = (k: keyof typeof draft) => (e: { target: { value: string } }) => setDraft({ ...draft, [k]: e.target.value });
  return (
    <ConfirmDialog title={`Edit ${c.plural}`} confirmLabel="Save" action={() => saveCategory(c.id, draft)} onClose={onClose} onDone={onDone}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name for many" hint="Menus and page title">
          <input value={draft.plural} onChange={set("plural")} maxLength={30} className={field} />
        </Field>
        <Field label="Name for one" hint="On cards">
          <input value={draft.label} onChange={set("label")} maxLength={30} className={field} />
        </Field>
        <Field label="Packs are grouped by" hint="Like Characters, Roles or Moments" className="sm:col-span-2">
          <input value={draft.groupLabel} onChange={set("groupLabel")} maxLength={30} className={field} />
        </Field>
        <Field label="Description" className="sm:col-span-2">
          <textarea value={draft.description} onChange={set("description")} maxLength={300} rows={3} className={cn(field, "h-auto resize-y py-2.5 leading-relaxed")} />
        </Field>
      </div>
    </ConfirmDialog>
  );
}
