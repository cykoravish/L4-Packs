"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Pencil, Plus, Trash2 } from "lucide-react";
import { deleteGroup, newKitGroup, renameGroup } from "@/app/admin/upload/actions";
import { input } from "@/components/site/form-bits";
import { groupName, type GroupKind, type KitGroup } from "@/lib/kit-rules";
import { cn, countOf } from "@/lib/utils";
import { ConfirmDialog } from "./confirm-dialog";
import { DoneNote } from "./user-controls";

type Item = KitGroup & { used: number };

/** Ek list (jaise music genres). Pencil = naam badlo, neeche + = naya. `edit`: kaunsi row khuli hai ("" = naya naam) */
export function GenreList({ kind, title, items, canDelete }: { kind: GroupKind; title: string; items: Item[]; canDelete: boolean }) {
  const router = useRouter();
  const [edit, setEdit] = useState<{ id: string; label: string } | null>(null);
  const [removing, setRemoving] = useState<Item | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const word = groupName[kind].toLowerCase();
  const long = items.length > 16;

  const open = (next: { id: string; label: string } | null) => {
    setEdit(next);
    setError(null);
    setDone(null);
  };
  async function save() {
    if (!edit || busy || !edit.label.trim()) return;
    setBusy(true);
    const r = await (edit.id ? renameGroup(kind, edit.id, edit.label) : newKitGroup(kind, edit.label)).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setError(r?.message ?? "Couldn't reach the server. Try again.");
    open(null);
    router.refresh();
  }

  const editor = edit && (
    <div className="py-2">
      <div className="flex gap-2">
        <input
          autoFocus
          aria-label={edit.id ? "New name" : `New ${word}`}
          value={edit.label}
          maxLength={24}
          disabled={busy}
          onChange={(e) => {
            setEdit({ ...edit, label: e.target.value });
            setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
            if (e.key === "Escape") open(null);
          }}
          className={cn(input, "h-10 min-w-0 flex-1 text-[16px] sm:text-[14px]")}
        />
        <button type="button" disabled={busy || !edit.label.trim()} onClick={save} className="grid h-10 min-w-16 place-items-center rounded-xl bg-accent-400 px-3.5 text-[13px] font-semibold text-on-accent disabled:opacity-40">
          {busy ? <LoaderCircle className="size-4 animate-spin" /> : "Save"}
        </button>
        <button type="button" onClick={() => open(null)} className="h-10 px-1.5 text-[13px] text-white/55 hover:text-white">
          Cancel
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-1.5 text-[12.5px] text-rose-200">
          {error}
        </p>
      )}
    </div>
  );

  return (
    <section className={cn("min-w-0 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4", long && "col-span-full")}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[14.5px] font-semibold">
          {title} <span className="ml-1 text-[12.5px] font-normal text-white/45 tabular-nums">{items.length}</span>
        </h2>
        {edit?.id !== "" && (
          <button type="button" onClick={() => open({ id: "", label: "" })} className="-my-2 -mr-1 inline-flex h-11 shrink-0 items-center gap-1.5 px-1 text-[13px] text-white/60 hover:text-white">
            <Plus className="size-3.5" /> New {word}
          </button>
        )}
      </div>
      {edit?.id === "" && editor}
      <ul className={cn("mt-1", long && "grid grid-cols-1 gap-x-8 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4")}>
        {items.map((g) => (
          <li key={g.id} className="min-w-0 border-t border-white/[0.06]">
            {edit?.id === g.id ? (
              editor
            ) : (
              <div className="flex min-h-11 items-center gap-3">
                <span className="min-w-0 flex-1 truncate text-[14px] text-white/85">{g.label}</span>
                <span className="text-[12px] text-white/45 tabular-nums">{g.used}</span>
                <button type="button" onClick={() => open({ id: g.id, label: g.label })} aria-label={`Rename ${g.label}`} className={cn("grid size-11 place-items-center rounded-xl text-white/50 hover:text-white", canDelete ? "-mr-3" : "-mr-2")}>
                  <Pencil className="size-3.5" />
                </button>
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => {
                      open(null);
                      setRemoving(g);
                    }}
                    aria-label={`Delete ${g.label}`}
                    className="-mr-2 grid size-11 place-items-center rounded-xl text-white/50 hover:text-rose-200"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
      <DoneNote text={done} />
      {removing && <DeleteGroup kind={kind} item={removing} others={items.filter((g) => g.id !== removing.id)} onClose={() => setRemoving(null)} onDone={setDone} />}
    </section>
  );
}

/** Khaali ho toh seedha confirm. Andar files hon toh pehle batao woh kahan jaayengi: koi file delete nahi hoti */
function DeleteGroup({ kind, item, others, onClose, onDone }: { kind: GroupKind; item: Item; others: Item[]; onClose: () => void; onDone: (m: string) => void }) {
  const [to, setTo] = useState("");
  const word = groupName[kind].toLowerCase();
  const target = others.find((g) => g.id === to);
  return (
    <ConfirmDialog
      title={`Delete “${item.label}”?`}
      confirmLabel={item.used ? "Move files and delete" : `Delete ${word}`}
      danger
      action={async () => (item.used && !target ? { ok: false, code: "invalid", message: others.length ? "Pick where the files should go." : `Add another ${word} first, so the files have a place to go.` } : deleteGroup(kind, item.id, target?.id ?? null))}
      onClose={onClose}
      onDone={onDone}
    >
      {item.used ? (
        <>
          <p>
            {countOf(item.used, "file")} {item.used === 1 ? "is" : "are"} in this {word}, including hidden and trashed ones. {item.used === 1 ? "It moves" : "They move"} to the {word} you pick, nothing is deleted.
          </p>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-medium text-white/75">Move {item.used === 1 ? "it" : "them"} to</span>
            <select value={to} onChange={(e) => setTo(e.target.value)} className={cn(input, "text-[16px] sm:text-[14px]")}>
              <option value="" disabled>
                Choose a {word}
              </option>
              {others.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label}
                </option>
              ))}
            </select>
          </label>
        </>
      ) : (
        <p>Nothing is in this {word}, so no file changes. It disappears from the upload forms and filters.</p>
      )}
    </ConfirmDialog>
  );
}
