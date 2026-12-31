"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { deleteFiles, saveLimits } from "@/app/admin/storage/actions";
import { input, primaryBtn } from "@/components/site/form-bits";
import { allKinds, uploadKinds, type StorageLimits, type UploadKind } from "@/lib/upload-rules";
import { cn, formatSize } from "@/lib/utils";
import { Panel } from "./admin-bits";
import type { LooseTotals } from "@/db/queries/uploads";
import { ConfirmDialog } from "./confirm-dialog";
import { DoneNote } from "./user-controls";

type Key = "total" | UploadKind;
// Bade GB mein, chhote MB mein likhna aasaan hai. DB mein sab MB.
const inGb = (k: Key) => k === "total" || k === "pack-video";
const rows: { key: Key; label: string }[] = [{ key: "total", label: "Total storage" }, ...allKinds.map((k) => ({ key: k, label: uploadKinds[k].label }))];

function toDraft(limits: StorageLimits) {
  const one = ({ key }: { key: Key }) => {
    const mb = key === "total" ? limits.totalMb : limits.maxMb[key];
    return [key, String(inGb(key) ? mb / 1000 : mb)];
  };
  return Object.fromEntries(rows.map(one)) as Record<Key, string>;
}

export function LimitsForm({ limits }: { limits: StorageLimits }) {
  const router = useRouter();
  const [draft, setDraft] = useState(() => toDraft(limits));
  const [state, setState] = useState<{ busy?: boolean; dirty?: boolean; error?: string; done?: string }>({});

  async function save() {
    if (state.busy) return;
    const mb = (k: Key) => Math.round(Number(draft[k].replace(",", ".")) * (inGb(k) ? 1000 : 1));
    setState({ busy: true, dirty: true });
    try {
      const r = await saveLimits({ totalMb: mb("total"), maxMb: Object.fromEntries(allKinds.map((k) => [k, mb(k)])) as StorageLimits["maxMb"] });
      setState(r.ok ? { done: r.message } : { dirty: true, error: r.message });
      if (r.ok) router.refresh();
    } catch {
      setState({ dirty: true, error: "Couldn't reach the server. Check your connection and try again." });
    }
  }

  return (
    <Panel title="Limits" text="Uploads over these are blocked.">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <fieldset disabled={state.busy} className="min-w-0">
          <div className="divide-y divide-white/[0.06]">
            {rows.map(({ key, label }) => (
              <label key={key} className="flex items-center justify-between gap-4 py-2 text-[13px]">
                <span>
                  {label}
                  {key !== "total" && <span className="text-white/50">, each</span>}
                </span>
                <span className="relative w-32 shrink-0">
                  <input
                    inputMode="decimal"
                    value={draft[key]}
                    onChange={(e) => {
                      setDraft({ ...draft, [key]: e.target.value.replace(/[^\d.,]/g, "").slice(0, 8) });
                      setState({ dirty: true });
                    }}
                    className={cn(input, "h-10 pr-11 text-right text-[16px] tabular-nums sm:text-[14px]")}
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-3.5 grid place-items-center text-[12.5px] text-white/50">{inGb(key) ? "GB" : "MB"}</span>
                </span>
              </label>
            ))}
          </div>
          <div className="mt-4 flex min-h-10 flex-wrap items-center gap-3">
            <button type="submit" disabled={!state.dirty || state.busy} className={cn(primaryBtn, "h-10")}>
              {state.busy ? "Saving…" : "Save limits"}
            </button>
            {state.error ? (
              <p role="alert" className="text-[13px] text-rose-200">
                {state.error}
              </p>
            ) : (
              <DoneNote text={state.done ?? null} />
            )}
          </div>
        </fieldset>
      </form>
    </Panel>
  );
}

/** Poori ginti ("2,596 files"): delete se pehle "2.6K" kaafi nahi */
const exact = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "file" : "files"}`;
type LooseFile = { id: string; size: number; /** Abhi upload ho rahi hai: chun hi nahi sakte */ busy: boolean; name: string; text: string; by: string; when: string };

/** Kai files ek saath (client, 30 Dec): checkbox, select all, aur confirm se pehle ginti + kul size. Asli rok server pe */
export function LooseFiles({ files, totals }: { files: LooseFile[]; totals: LooseTotals }) {
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  /** List se zyada files: woh bhi jo yahan dikh nahi rahi */
  const [whole, setWhole] = useState(false);
  const [asking, setAsking] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const free = files.filter((f) => !f.busy);
  const picked = free.filter((f) => chosen.has(f.id));
  const all = free.length > 0 && picked.length === free.length;
  const some = picked.length > 0 && !all;
  const more = totals.free > free.length;
  const everything = whole && all && more;
  const n = everything ? totals.free : picked.length;
  const size = formatSize(everything ? totals.bytes : picked.reduce((n, f) => n + f.size, 0));
  const count = exact(n);
  const choose = (next: ReadonlySet<string>) => {
    setChosen(next);
    setWhole(false);
    setDone(null);
  };
  const toggle = (id: string) => {
    const next = new Set(chosen);
    if (!next.delete(id)) next.add(id);
    choose(next);
  };
  const box = "size-4.5 shrink-0 accent-accent-400";

  return (
    <>
      {files.length ? (
        <>
          <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-white/[0.08] pb-2">
            <label className={cn("flex min-h-10 items-center gap-3 text-[13px] text-white/75", free.length ? "cursor-pointer" : "opacity-50")}>
              <input
                type="checkbox"
                checked={all}
                disabled={!free.length}
                ref={(el) => {
                  if (el) el.indeterminate = some;
                }}
                onChange={() => choose(all ? new Set() : new Set(free.map((f) => f.id)))}
                className={box}
              />
              Select all
            </label>
            <div className="flex items-center gap-3">
              <p aria-live="polite" className="text-[13px] text-white/60 tabular-nums">
                {picked.length > 0 ? `${count}, ${size}` : exact(totals.count)}
              </p>
              <button
                type="button"
                disabled={!picked.length}
                onClick={() => {
                  setDone(null);
                  setAsking(true);
                }}
                className="h-10 rounded-xl bg-rose-500 px-4 text-[13px] font-semibold text-white transition-colors enabled:hover:bg-rose-400 disabled:bg-white/[0.07] disabled:text-white/40"
              >
                Delete selected
              </button>
            </div>
          </div>
          {all && more && (
            <p className="flex flex-wrap items-center gap-x-2 border-b border-white/[0.08] py-2 text-[13px] text-white/65">
              {everything ? `All ${count} are selected.` : `The ${free.length} files shown are selected.`}
              <button type="button" onClick={() => setWhole(!everything)} className="min-h-8 font-medium text-accent-300 underline-offset-2 hover:underline">
                {everything ? "Only the ones shown" : `Select all ${exact(totals.free)}`}
              </button>
            </p>
          )}
          <ul className={cn("divide-y divide-white/[0.06]", files.length > 8 && "max-h-[30rem] overflow-y-auto overscroll-contain pr-2")}>
            {files.map((f) => (
              <li key={f.id}>
                <label className={cn("flex items-center gap-3 py-2.5", !f.busy && "cursor-pointer")}>
                  <input type="checkbox" checked={!f.busy && chosen.has(f.id)} disabled={f.busy} onChange={() => toggle(f.id)} className={box} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] text-white/90">{f.name}</span>
                    <span className="mt-0.5 block text-[12px] text-white/50">
                      {f.text}. {f.by}, {f.when}
                    </span>
                  </span>
                  {f.busy && <span className="shrink-0 rounded-md bg-amber-300/12 px-1.5 py-1 text-[11px] leading-none font-medium text-amber-200">In progress</span>}
                </label>
              </li>
            ))}
          </ul>
          {totals.count > files.length && (
            <p className="mt-3 text-[12px] text-white/50">
              Showing the newest {files.length} of {exact(totals.count)}.
            </p>
          )}
          {free.length < files.length && <p className="mt-3 text-[12px] leading-relaxed text-white/50">Files in progress are still uploading or in an open upload form. You can delete them about an hour after the last activity.</p>}
        </>
      ) : (
        <p className="text-[13px] text-white/55">Nothing here.</p>
      )}
      <DoneNote text={done} />
      {asking && (
        <ConfirmDialog
          title={`Delete ${count}?`}
          confirmLabel={`Delete ${count}`}
          danger
          action={() => deleteFiles(everything ? { until: totals.until, free: totals.free } : { ids: picked.map((f) => f.id) })}
          onClose={() => setAsking(false)}
          onDone={(message) => {
            choose(new Set());
            setDone(message);
          }}
        >
          <p>
            <b className="font-semibold text-white">{count}, {size} in total.</b> {n === 1 ? "It is" : "They are"} deleted for good and can&apos;t be brought back.
          </p>
          <ul className="space-y-1 text-[12.5px] text-white/60">
            {picked.slice(0, 5).map((f) => (
              <li key={f.id} className="truncate">
                {f.name}, {formatSize(f.size)}
              </li>
            ))}
            {n > 5 && <li>and {(n - 5).toLocaleString("en-US")} more</li>}
          </ul>
          <p>Files that are part of an upload on L4 are never deleted here.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
