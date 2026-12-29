"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronRight, LoaderCircle, X } from "lucide-react";
import { approve } from "@/app/admin/uploads/actions";
import type { Pick, UploadRow } from "@/lib/review-rules";
import { cn } from "@/lib/utils";
import { AdminLink as Link } from "./admin-link";
import { ApproveDialog, DeleteDialog, RejectDialog } from "./review-dialogs";
import { SelectAll, SelectionBar, SelectRow, useSelection } from "./row-selection";
import { rowFacts, UploadLead } from "./upload-row";
import { DoneNote } from "./user-controls";

/**
 * Owner ki queue. Audio yahin sun ke, pictures dekh ke approve; packs ke liye row kholo (video, clips, details).
 * Kai chuno toh neeche ek bar: sab ek saath approve / reject / delete.
 */
export function ApprovalQueue({ rows, rejected }: { rows: UploadRow[]; rejected: boolean }) {
  const router = useRouter();
  const { picked, all, has, toggle, toggleAll, clear } = useSelection(rows);
  const [dialog, setDialog] = useState<{ kind: "approve" | "reject" | "delete"; picks: Pick[]; name: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean; ref?: string } | null>(null);
  const [refreshing, startRefresh] = useTransition();

  const toPick = (r: UploadRow): Pick => ({ ref: r.ref, version: r.version });
  const ask = (kind: "approve" | "reject" | "delete") => setDialog({ kind, picks: picked.map(toPick), name: picked[0].title });
  const finished = (text: string) => {
    setNote({ text });
    clear();
  };

  async function approveOne(r: UploadRow) {
    if (busy) return;
    setBusy(r.ref);
    setNote(null);
    const result = await approve([toPick(r)]).catch(() => null);
    setBusy(null);
    if (result?.ok) finished(`${r.title} approved`);
    else setNote({ text: result?.message ?? "Couldn't reach the server. Try again.", error: true, ref: result?.code === "duplicate" ? r.ref : undefined });
    startRefresh(() => router.refresh());
  }

  return (
    <div className="mt-4">
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <SelectAll all={all} onToggle={toggleAll} />
        {note?.error ? (
          <p role="alert" className="text-[13px] text-rose-200">
            {note.text}{" "}
            {note.ref && (
              <Link href={`/admin/approvals/${note.ref}`} className="text-white underline underline-offset-2">
                Open it
              </Link>
            )}
          </p>
        ) : (
          <DoneNote text={note?.text ?? null} />
        )}
      </div>

      <ul className={cn("mt-2 divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02] transition-opacity", refreshing && "opacity-60")}>
        {rows.map((r) => (
          <li key={r.ref} className={cn("flex items-center gap-3 px-4 py-3 transition-colors", has(r.ref) ? "bg-accent-400/[0.05]" : "hover:bg-white/[0.02]")}>
            <SelectRow title={r.title} checked={has(r.ref)} onToggle={() => toggle(r.ref)} />
            <UploadLead row={r} />
            <Link href={`/admin/approvals/${r.ref}`} className="group min-w-0 flex-1 py-0.5">
              <span className="flex items-center gap-1 text-[14px] font-medium text-white">
                <span className="truncate underline-offset-2 group-hover:underline">{r.title}</span>
                <ChevronRight className="size-4 shrink-0 text-white/35" />
              </span>
              <span className="mt-0.5 line-clamp-2 text-[12.5px] leading-snug text-white/55">{rowFacts(r)}</span>
              <span className="mt-1 block text-[12px] text-white/45">
                {r.by}, {r.when}
                {r.newTitle && <span className="text-white/75">, new title</span>}
                {r.newName && <span className="text-white/75">, new character</span>}
                {r.twins > 0 && <span className="text-amber-200">, looks like a duplicate</span>}
                {!rejected && r.reason && <span className="text-white/75">, sent again after a rejection</span>}
              </span>
              {rejected && r.reason && <span className="mt-1 block text-[12.5px] leading-snug text-rose-200 wrap-anywhere">{r.reason}</span>}
            </Link>
            <span className="flex shrink-0 gap-1.5 max-sm:flex-col">
              <button type="button" aria-label={`Approve ${r.title}`} title="Approve" disabled={busy !== null} onClick={() => approveOne(r)} className="grid size-10 place-items-center rounded-xl bg-accent-400/12 text-accent-300 transition-colors hover:bg-accent-400 hover:text-on-accent disabled:opacity-50">
                {busy === r.ref ? <LoaderCircle className="size-4 animate-spin" /> : <Check className="size-4.5" />}
              </button>
              {!rejected && (
                <button type="button" aria-label={`Reject ${r.title}`} title="Reject" disabled={busy !== null} onClick={() => setDialog({ kind: "reject", picks: [toPick(r)], name: r.title })} className="grid size-10 place-items-center rounded-xl bg-white/[0.05] text-white/65 transition-colors hover:bg-rose-400/15 hover:text-rose-200 disabled:opacity-50">
                  <X className="size-4.5" />
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>

      <SelectionBar
        count={picked.length}
        actions={[
          { label: "Delete", tone: "quiet", onClick: () => ask("delete") },
          ...(rejected ? [] : [{ label: "Reject", tone: "line" as const, onClick: () => ask("reject") }]),
          { label: "Approve", tone: "main", onClick: () => ask("approve") },
        ]}
      />

      {dialog?.kind === "approve" && <ApproveDialog {...dialog} twins={picked.filter((r) => r.twins > 0).length} onClose={() => setDialog(null)} onDone={finished} />}
      {dialog?.kind === "reject" && <RejectDialog {...dialog} onClose={() => setDialog(null)} onDone={finished} />}
      {dialog?.kind === "delete" && <DeleteDialog {...dialog} onClose={() => setDialog(null)} onDone={finished} />}
    </div>
  );
}
