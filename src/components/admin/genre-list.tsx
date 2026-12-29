"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Pencil, Plus } from "lucide-react";
import { newKitGroup, renameGroup } from "@/app/admin/upload/actions";
import { input } from "@/components/site/form-bits";
import { groupName, type GroupKind, type KitGroup } from "@/lib/kit-rules";
import { cn } from "@/lib/utils";

/** Ek list (jaise music genres). Pencil = naam badlo, neeche + = naya. `edit`: kaunsi row khuli hai ("" = naya naam) */
export function GenreList({ kind, title, items }: { kind: GroupKind; title: string; items: (KitGroup & { used: number })[] }) {
  const router = useRouter();
  const [edit, setEdit] = useState<{ id: string; label: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const word = groupName[kind].toLowerCase();

  const open = (next: { id: string; label: string } | null) => {
    setEdit(next);
    setError(null);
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
    <section className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
      <h2 className="text-[14.5px] font-semibold">{title}</h2>
      <ul className="mt-2 divide-y divide-white/[0.06]">
        {items.map((g) => (
          <li key={g.id}>
            {edit?.id === g.id ? (
              editor
            ) : (
              <div className="flex min-h-11 items-center gap-3">
                <span className="min-w-0 flex-1 truncate text-[14px] text-white/85">{g.label}</span>
                <span className="text-[12px] text-white/45 tabular-nums">{g.used}</span>
                <button type="button" onClick={() => open({ id: g.id, label: g.label })} aria-label={`Rename ${g.label}`} className="-mr-2 grid size-11 place-items-center rounded-xl text-white/50 hover:text-white">
                  <Pencil className="size-3.5" />
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {edit?.id === "" ? (
        editor
      ) : (
        <button type="button" onClick={() => open({ id: "", label: "" })} className="mt-1 inline-flex h-11 items-center gap-1.5 text-[13px] text-white/60 hover:text-white">
          <Plus className="size-3.5" /> New {word}
        </button>
      )}
    </section>
  );
}
