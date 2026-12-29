"use client";

import { useState } from "react";
import { ArrowRight, Folder, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { newKitGroup } from "@/app/admin/upload/actions";
import { groupName, type GroupKind, type KitGroup } from "@/lib/kit-rules";
import { cn, countOf } from "@/lib/utils";

const NEW = "+new";
/** Naya folder isi naam se (server ki had 24 akshar) */
const nameFor = (folder: string) => folder.replace(/^\d+[\s._-]+/, "").trim().slice(0, 24).trim() || folder.slice(0, 24);

/**
 * Computer ke folders → site ke folders. Naam milta ho toh apne aap jud jaata hai, baaki yahan chuno ya (content.manage) ek
 * click mein banao.
 */
export function FolderMap({ kind, found, groups, canAdd, onPick }: {
  kind: GroupKind;
  found: { folder: string; count: number; groupId: string | null }[];
  groups: KitGroup[];
  canAdd: boolean;
  /** Naya bana ho toh `made` bhi, taaki naam turant dikhe */
  onPick: (picks: { folder: string; group: KitGroup | null }[]) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const label = groupName[kind].toLowerCase();
  const missing = found.filter((f) => !f.groupId);

  async function create(folders: string[]) {
    if (busy) return;
    setBusy(true);
    setError(null);
    for (const folder of folders) {
      const r = await newKitGroup(kind, nameFor(folder)).catch(() => null);
      if (!r?.ok || !r.value) {
        setError(`${folder}: ${r && !r.ok ? r.message : "couldn't reach the server. Try again."}`);
        break;
      }
      onPick([{ folder, group: r.value }]);
    }
    setBusy(false);
    router.refresh();
  }

  return (
    <section aria-label="Folders found" className="mt-4 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5">
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="text-[13px] text-white/85">
          {countOf(found.length, "folder")} found
          <span className={missing.length ? "text-amber-200" : "text-white/50"}>{missing.length ? `, ${missing.length} without a ${label} on the site` : `, each goes to its own ${label}`}</span>
        </p>
        {canAdd && missing.length > 1 && (
          <button type="button" disabled={busy} onClick={() => void create(missing.map((f) => f.folder))} className="inline-flex h-9 items-center gap-2 rounded-lg bg-accent-400 px-3 text-[12.5px] font-semibold text-on-accent transition-colors hover:bg-accent-300 disabled:opacity-60">
            {busy && <LoaderCircle className="size-3.5 animate-spin" />} Create {missing.length} new
          </button>
        )}
      </div>
      <ul className="mt-2 divide-y divide-white/[0.06]">
        {found.map((f) => (
          <li key={f.folder} className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 py-2">
            <span className="flex min-w-0 items-center gap-2 text-[13px] text-white/85">
              <Folder aria-hidden className="size-4 shrink-0 text-white/40" />
              <span className="truncate" title={f.folder}>{f.folder}</span>
              <span className="shrink-0 text-[12px] text-white/45">{f.count}</span>
            </span>
            <ArrowRight aria-hidden className="size-3.5 text-white/35" />
            <select
              aria-label={`${groupName[kind]} for ${f.folder}`}
              value={f.groupId ?? ""}
              disabled={busy}
              onChange={(e) => {
                if (e.target.value === NEW) void create([f.folder]);
                else onPick([{ folder: f.folder, group: groups.find((g) => g.id === e.target.value) ?? null }]);
              }}
              className={cn("h-10 w-full min-w-0 rounded-lg border bg-[#0f1011] px-2.5 text-[16px] text-white sm:text-[13px]", f.groupId ? "border-white/10" : "border-amber-300/50")}
            >
              <option value="">Choose the {label}</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>{g.label}</option>
              ))}
              {canAdd && <option value={NEW}>Create “{nameFor(f.folder)}”</option>}
            </select>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="mt-2 text-[12px] text-rose-200">{error}</p>}
    </section>
  );
}

/** Ek file ka folder. Sau files pe sau dropdown bhaari hote hain, isliye dabane pe hi khulta hai */
export function GroupOfFile({ kind, name, groups, value, onPick }: { kind: GroupKind; name: string; groups: KitGroup[]; value: string | null; onPick: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const now = groups.find((g) => g.id === value)?.label;
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className={cn("mt-2 inline-flex min-h-8 items-center gap-1.5 text-[12px] hover:text-white", now ? "text-white/55" : "text-amber-200")}>
        <Folder className="size-3.5" /> {now ?? `No ${groupName[kind].toLowerCase()} yet`} <span className="underline underline-offset-2">Change</span>
      </button>
    );
  return (
    <select
      autoFocus
      aria-label={`${groupName[kind]} of ${name}`}
      value={value ?? ""}
      onBlur={() => setOpen(false)}
      onChange={(e) => {
        if (e.target.value) onPick(e.target.value);
        setOpen(false);
      }}
      className="mt-2 h-10 w-full max-w-60 rounded-lg border border-white/10 bg-[#0f1011] px-2.5 text-[16px] text-white sm:text-[13px]"
    >
      <option value="">Choose the {groupName[kind].toLowerCase()}</option>
      {groups.map((g) => (
        <option key={g.id} value={g.id}>{g.label}</option>
      ))}
    </select>
  );
}
