"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ExternalLink, RotateCcw, Scissors, Star, Trash2, X } from "lucide-react";
import { changeRequest, removeRequest } from "@/app/admin/requests/actions";
import { UserAvatar } from "@/components/layout/user-menu";
import { input } from "@/components/site/form-bits";
import type { AdminRequest } from "@/db/queries/requests";
import { requestKinds, statusLabel, type RequestStatus } from "@/lib/request-rules";
import { cn } from "@/lib/utils";
import { AdminLink } from "./admin-link";
import { ConfirmDialog } from "./confirm-dialog";
import { DoneNote } from "./user-controls";

const button = "flex h-9 items-center gap-1.5 rounded-lg border border-white/12 px-3 text-[13px] text-white/85 transition-colors hover:border-white/30 hover:text-white disabled:opacity-50";
const kindLabel = Object.fromEntries(requestKinds) as Record<AdminRequest["kind"], string>;
const statusTone: Record<RequestStatus, string> = {
  open: "bg-white/[0.07] text-white/70",
  "in-progress": "bg-amber-300/12 text-amber-200",
  done: "bg-accent-400/12 text-accent-300",
  rejected: "bg-rose-400/12 text-rose-200",
};

type Dialog = { kind: "done" | "reject" | "delete"; r: AdminRequest } | null;

/** Har request: kaun, kis title se, kya type, kitne +1, kisne maanga. Buttons status ke hisaab se. */
export function RequestAdminList({ items }: { items: AdminRequest[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [pack, setPack] = useState("");

  const move = (r: AdminRequest, status: RequestStatus) =>
    start(async () => {
      setNote(null);
      setError(null);
      const res = await changeRequest(r.id, status).catch(() => ({ ok: false, message: "Couldn't reach the server. Try again." }) as const);
      if (!res.ok) return setError(res.message);
      setNote(res.message);
      router.refresh();
    });

  const open = (kind: "done" | "reject" | "delete", r: AdminRequest) => {
    setReason("");
    setPack(r.packId ? String(r.packId) : "");
    setDialog({ kind, r });
  };

  return (
    <>
      <DoneNote text={note} />
      {error && (
        <p role="alert" className="text-[13px] text-rose-200">
          {error}
        </p>
      )}
      <ul className="mt-3 space-y-3">
        {items.map((r) => (
          <li key={r.id} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 sm:p-5">
            <div className="flex items-start gap-4">
              <div className="flex w-12 shrink-0 flex-col items-center rounded-xl bg-white/[0.04] py-2 ring-1 ring-white/[0.06]" title="+1 votes">
                <span className="font-mono text-[15px] font-semibold text-white">{r.votes}</span>
                <span className="font-mono text-[9.5px] tracking-[0.1em] text-white/40 uppercase">votes</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <h2 className="text-[15px] font-semibold wrap-anywhere">{r.title}</h2>
                  <span className={cn("rounded-md px-1.5 py-0.5 font-mono text-[10px] tracking-[0.08em] uppercase", statusTone[r.status])}>{statusLabel[r.status]}</span>
                  {r.priority === 1 && (
                    <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-300/12 px-1.5 py-0.5 font-mono text-[10px] tracking-[0.08em] text-amber-200 uppercase">
                      <Star className="size-2.5" /> Priority
                    </span>
                  )}
                  {r.fromDiscord === 1 && <span className="rounded-md bg-[#5865f2]/15 px-1.5 py-0.5 font-mono text-[10px] tracking-[0.08em] text-[#aab2ff] uppercase">Discord</span>}
                </div>
                <p className="mt-0.5 text-[13px] text-white/60">
                  {[r.source, r.category, kindLabel[r.kind] === "Either" ? "Any pack type" : kindLabel[r.kind]].filter(Boolean).join(" · ")}
                </p>
                {r.details && <p className="mt-2 max-w-3xl text-[13.5px] leading-relaxed whitespace-pre-wrap wrap-anywhere text-white/80">{r.details}</p>}
                {r.status === "rejected" && r.rejectReason && <p className="mt-2 text-[13px] text-rose-200/80">Reason: {r.rejectReason}</p>}
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-white/45">
                  {r.userId ? (
                    <span className="inline-flex items-center gap-1.5">
                      <UserAvatar user={{ name: r.user ?? "Member", image: r.userImage }} className="size-5 text-[9px]" />
                      {r.user ?? "Member"}
                    </span>
                  ) : (
                    <span>Deleted account</span>
                  )}
                  <span>{r.ago}</span>
                  {r.handledBy && r.status !== "open" && <span>Handled by {r.handledBy}</span>}
                  {r.packId && (
                    <AdminLink href={`/pack/${r.packId}`} className="inline-flex items-center gap-1 text-accent-300 hover:text-accent-200">
                      Pack #{r.packId} <ExternalLink className="size-3" />
                    </AdminLink>
                  )}
                </div>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {r.status === "open" && (
                <button type="button" disabled={pending} onClick={() => move(r, "in-progress")} className={button}>
                  <Scissors className="size-4" /> Start cutting
                </button>
              )}
              {(r.status === "open" || r.status === "in-progress") && (
                <>
                  <button type="button" onClick={() => open("done", r)} className={button}>
                    <Check className="size-4" /> Mark as done
                  </button>
                  <button type="button" onClick={() => open("reject", r)} className={button}>
                    <X className="size-4" /> Reject
                  </button>
                </>
              )}
              {r.status === "in-progress" && (
                <button type="button" disabled={pending} onClick={() => move(r, "open")} className={button}>
                  <RotateCcw className="size-4" /> Back to the queue
                </button>
              )}
              {(r.status === "done" || r.status === "rejected") && (
                <button type="button" disabled={pending} onClick={() => move(r, "open")} className={button}>
                  <RotateCcw className="size-4" /> Reopen
                </button>
              )}
              <button type="button" onClick={() => open("delete", r)} className={button}>
                <Trash2 className="size-4" /> Delete
              </button>
            </div>
          </li>
        ))}
      </ul>

      {dialog?.kind === "done" && (
        <ConfirmDialog title={`Mark “${dialog.r.title}” as done?`} confirmLabel="Mark as done" action={() => changeRequest(dialog.r.id, "done", { pack })} onClose={() => setDialog(null)} onDone={setNote}>
          <p>It moves to “Just dropped” on the request page. Add the pack so the “Get it” button opens it straight away.</p>
          <label className="block">
            <span className="mb-1.5 block text-[13px] text-white/85">Pack link (optional)</span>
            <input value={pack} onChange={(e) => setPack(e.target.value)} placeholder="l4packs.com/pack/123 or 123" className={cn(input, "h-10")} />
          </label>
        </ConfirmDialog>
      )}
      {dialog?.kind === "reject" && (
        <ConfirmDialog title={`Reject “${dialog.r.title}”?`} confirmLabel="Reject" danger action={() => changeRequest(dialog.r.id, "rejected", { reason })} onClose={() => setDialog(null)} onDone={setNote}>
          <p>It leaves the queue. The member will see the reason (and get it on Discord once the bot is live).</p>
          <label className="block">
            <span className="mb-1.5 block text-[13px] text-white/85">Reason</span>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={300} placeholder="e.g. Not enough clean footage of this character yet." className={cn(input, "h-auto resize-none py-2.5")} />
          </label>
        </ConfirmDialog>
      )}
      {dialog?.kind === "delete" && (
        <ConfirmDialog title="Delete this request?" confirmLabel="Delete" danger action={() => removeRequest(dialog.r.id)} onClose={() => setDialog(null)} onDone={setNote}>
          <p>“{dialog.r.title}” and its {dialog.r.votes === 1 ? "1 vote" : `${dialog.r.votes} votes`} are removed for good. Use this for spam; reject a real request instead, so the member sees why.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
