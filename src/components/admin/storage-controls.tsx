"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { deleteFile, saveLimits } from "@/app/admin/storage/actions";
import { input, primaryBtn } from "@/components/site/form-bits";
import { allKinds, uploadKinds, type StorageLimits, type UploadKind } from "@/lib/upload-rules";
import { cn } from "@/lib/utils";
import { Panel } from "./admin-bits";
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

type LooseFile = { id: string; name: string; text: string; by: string; when: string };

export function LooseFiles({ files }: { files: LooseFile[] }) {
  const [asking, setAsking] = useState<LooseFile | null>(null);
  const [done, setDone] = useState<string | null>(null);
  return (
    <>
      {files.length ? (
        <ul className={cn("divide-y divide-white/[0.06]", files.length > 8 && "max-h-[30rem] overflow-y-auto overscroll-contain pr-2")}>
          {files.map((f) => (
            <li key={f.id} className="flex items-center gap-3 py-2.5">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] text-white/90">{f.name}</span>
                <span className="mt-0.5 block text-[12px] text-white/50">
                  {f.text}. {f.by}, {f.when}
                </span>
              </span>
              <button
                type="button"
                aria-label={`Delete ${f.name}`}
                onClick={() => {
                  setDone(null);
                  setAsking(f);
                }}
                className="h-9 shrink-0 rounded-lg border border-white/12 px-3 text-[13px] text-white/85 transition-colors hover:border-rose-400/40 hover:text-rose-200"
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[13px] text-white/55">Nothing here.</p>
      )}
      <DoneNote text={done} />
      {asking && (
        <ConfirmDialog title="Delete this file?" confirmLabel="Delete file" danger action={() => deleteFile(asking.id)} onClose={() => setAsking(null)} onDone={setDone}>
          <p className="wrap-anywhere">{asking.name} is deleted for good. If someone is still filling in the form for it, they will have to upload it again.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
