"use client";

import { useState } from "react";
import { LoaderCircle, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { newKitGroup } from "@/app/admin/upload/actions";
import { input } from "@/components/site/form-bits";
import { groupName, type GroupedKit, type KitGroup } from "@/lib/kit-rules";
import { cn } from "@/lib/utils";

const chip = "h-10 rounded-xl border px-3.5 text-[13px] transition-colors";

/** Genre / folder / app. `canAdd` (content.manage): nayi yahin se, turant sab uploaders ko dikhti hai. */
export function GroupPick({ kind, groups, value, canAdd, onPick }: { kind: GroupedKit; groups: KitGroup[]; value: string | null; canAdd: boolean; onPick: (id: string) => void }) {
  const [added, setAdded] = useState<KitGroup[]>([]);
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const label = groupName[kind];
  const all = [...groups, ...added.filter((a) => !groups.some((g) => g.id === a.id))];

  async function add() {
    if (busy || !name?.trim()) return;
    setBusy(true);
    const r = await newKitGroup(kind, name).catch(() => null);
    setBusy(false);
    if (!r?.ok || !r.value) return setError(r && !r.ok ? r.message : "Couldn't reach the server. Try again.");
    const group = r.value;
    setAdded((a) => [...a, group]);
    onPick(group.id);
    setName(null);
    router.refresh(); // page ki list bhi taaza ho, warna save ke baad wapas aane pe yeh button nahi dikhta
  }

  return (
    <div className="min-w-0">
      <p className="mb-1.5 text-[12.5px] font-medium text-white/75">{label}</p>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
        {all.map((g) => (
          <button
            key={g.id}
            type="button"
            role="radio"
            aria-checked={value === g.id}
            onClick={() => onPick(g.id)}
            className={cn(chip, value === g.id ? "border-accent-400 bg-accent-400 font-semibold text-on-accent" : "border-white/10 bg-[#0f1011] text-white/70 hover:border-white/25 hover:text-white")}
          >
            {g.label}
          </button>
        ))}
        {canAdd && name === null && (
          <button type="button" onClick={() => setName("")} className={cn(chip, "inline-flex items-center gap-1.5 border-dashed border-white/15 text-white/60 hover:border-white/30 hover:text-white")}>
            <Plus className="size-3.5" /> New {label.toLowerCase()}
          </button>
        )}
      </div>
      {name !== null && (
        <div className="mt-2 flex max-w-sm gap-2">
          <input
            autoFocus
            aria-label={`New ${label.toLowerCase()}`}
            value={name}
            maxLength={24}
            placeholder={`Name of the ${label.toLowerCase()}`}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") add();
              if (e.key === "Escape") setName(null);
            }}
            className={cn(input, "h-10 text-[16px] sm:text-[14px]")}
          />
          <button type="button" disabled={busy || !name.trim()} onClick={add} className="grid h-10 min-w-16 shrink-0 place-items-center rounded-xl bg-white/[0.08] px-3.5 text-[13px] text-white transition-colors hover:bg-white/[0.14] disabled:opacity-40">
            {busy ? <LoaderCircle className="size-4 animate-spin" /> : "Add"}
          </button>
          <button type="button" onClick={() => setName(null)} className="h-10 shrink-0 px-2 text-[13px] text-white/55 hover:text-white">
            Cancel
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-1.5 text-[12px] text-rose-200">
          {error}
        </p>
      )}
    </div>
  );
}
