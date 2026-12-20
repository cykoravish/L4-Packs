"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ExternalLink, History, Mail, RotateCcw, Trash2, X } from "lucide-react";
import { changeReport, removeReport } from "@/app/admin/reports/actions";
import { UserAvatar } from "@/components/layout/user-menu";
import { input } from "@/components/site/form-bits";
import type { AdminReport } from "@/db/queries/reports";
import { reasonLabel, reportStatusLabel, type ReportStatus } from "@/lib/report-rules";
import { cn } from "@/lib/utils";
import { AdminLink } from "./admin-link";
import { ConfirmDialog } from "./confirm-dialog";
import { DoneNote } from "./user-controls";

const button = "flex h-9 items-center gap-1.5 rounded-lg border border-white/12 px-3 text-[13px] text-white/85 transition-colors hover:border-white/30 hover:text-white disabled:opacity-50";
const statusTone: Record<ReportStatus, string> = {
  open: "bg-amber-300/12 text-amber-200",
  resolved: "bg-accent-400/12 text-accent-300",
  dismissed: "bg-white/[0.07] text-white/60",
};
const tag = "rounded-md px-1.5 py-0.5 font-mono text-[10px] tracking-[0.08em] uppercase";

type Dialog = { kind: "resolved" | "dismissed" | "delete"; r: AdminReport } | null;

/** Har report: kya kharab hai, kis pack pe, kisne bheja, us pack ki kitni reports. Copyright notice mein bhejne wale ki details. */
export function ReportAdminList({ items, owner }: { items: AdminReport[]; owner: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");

  const reopen = (r: AdminReport) =>
    start(async () => {
      setDone(null);
      setError(null);
      const res = await changeReport(r.id, "open").catch(() => ({ ok: false, message: "Couldn't reach the server. Try again." }) as const);
      if (!res.ok) return setError(res.message);
      setDone(res.message);
      router.refresh();
    });

  const open = (kind: "resolved" | "dismissed" | "delete", r: AdminReport) => {
    setNote("");
    setDialog({ kind, r });
  };

  return (
    <>
      <DoneNote text={done} />
      {error && (
        <p role="alert" className="text-[13px] text-rose-200">
          {error}
        </p>
      )}
      <ul className="mt-3 space-y-3">
        {items.map((r) => (
          <li key={r.id} className={cn("rounded-2xl border bg-white/[0.02] p-4 sm:p-5", r.kind === "copyright" ? "border-rose-400/20" : "border-white/[0.07]")}>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className={cn(tag, r.kind === "copyright" ? "bg-rose-400/12 text-rose-200" : "bg-white/[0.07] text-white/75")}>{reasonLabel[r.reason]}</span>
              <span className={cn(tag, statusTone[r.status])}>{reportStatusLabel[r.status]}</span>
              {r.packId && !r.packLive && <span className={cn(tag, "bg-white/[0.05] text-white/45")}>Pack not on the site</span>}
            </div>
            <h2 className="mt-2 text-[15px] font-semibold wrap-anywhere">{r.itemLabel || "Unknown item"}</h2>

            {r.kind === "copyright" && (
              <dl className="mt-2 grid gap-x-4 gap-y-1 text-[13px] sm:grid-cols-[auto_1fr]">
                <dt className="text-white/45">From</dt>
                <dd className="min-w-0 wrap-anywhere text-white/85">
                  {r.contactName}
                  {r.contactEmail && (
                    <a href={`mailto:${r.contactEmail}`} className="ml-2 inline-flex items-center gap-1 text-accent-300 hover:text-accent-200">
                      <Mail className="size-3" /> {r.contactEmail}
                    </a>
                  )}
                </dd>
                <dt className="text-white/45">Their work</dt>
                <dd className="min-w-0 wrap-anywhere text-white/85">{r.work}</dd>
                <dt className="text-white/45">Links</dt>
                <dd className="min-w-0 font-mono text-[12px] whitespace-pre-wrap wrap-anywhere text-white/75">{r.links}</dd>
                <dt className="text-white/45">Signed</dt>
                <dd className="min-w-0 wrap-anywhere text-white/85">{r.signature} (both statements confirmed)</dd>
              </dl>
            )}
            {r.details && <p className="mt-2 max-w-3xl text-[13.5px] leading-relaxed whitespace-pre-wrap wrap-anywhere text-white/80">{r.details}</p>}
            {r.note && r.status !== "open" && <p className="mt-2 text-[13px] text-white/55">Team note: {r.note}</p>}

            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-white/45">
              {r.userId ? (
                <span className="inline-flex items-center gap-1.5">
                  <UserAvatar user={{ name: r.user ?? "Member", image: r.userImage }} className="size-5 text-[9px]" />
                  {r.user ?? "Member"}
                </span>
              ) : (
                <span>{r.kind === "copyright" ? "Not logged in" : "Guest"}</span>
              )}
              <span>{r.ago}</span>
              {r.handledBy && r.status !== "open" && (
                <span>
                  {reportStatusLabel[r.status]} by {r.handledBy}
                  {r.handledAgo && `, ${r.handledAgo}`}
                </span>
              )}
              {r.packId && r.packLive === 1 && (
                <AdminLink href={`/pack/${r.packId}`} className="inline-flex items-center gap-1 text-accent-300 hover:text-accent-200">
                  Open pack <ExternalLink className="size-3" />
                </AdminLink>
              )}
              {r.packId && owner && (
                <AdminLink href={`/admin/content/pack-${r.packId}`} className="text-accent-300 hover:text-accent-200">
                  Manage upload
                </AdminLink>
              )}
              {r.packId && r.packReports > 1 && (
                <AdminLink href={`/admin/reports?pack=${r.packId}&status=all`} className="inline-flex items-center gap-1 text-white/60 hover:text-white">
                  <History className="size-3" /> {r.packReports} reports for this pack
                </AdminLink>
              )}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {r.status === "open" ? (
                <>
                  <button type="button" onClick={() => open("resolved", r)} className={button}>
                    <Check className="size-4" /> {r.kind === "copyright" ? "Handled" : "Fixed"}
                  </button>
                  <button type="button" onClick={() => open("dismissed", r)} className={button}>
                    <X className="size-4" /> Dismiss
                  </button>
                </>
              ) : (
                <button type="button" disabled={pending} onClick={() => reopen(r)} className={button}>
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

      {(dialog?.kind === "resolved" || dialog?.kind === "dismissed") && (
        <ConfirmDialog
          title={dialog.kind === "resolved" ? "Mark this report as fixed?" : "Dismiss this report?"}
          confirmLabel={dialog.kind === "resolved" ? "Mark as fixed" : "Dismiss"}
          action={() => changeReport(dialog.r.id, dialog.kind as ReportStatus, note)}
          onClose={() => setDialog(null)}
          onDone={setDone}
        >
          <p>
            {dialog.kind === "resolved"
              ? dialog.r.kind === "copyright"
                ? "Use this once the content is removed (or you replied to the sender)."
                : "Use this once the pack is fixed, re-uploaded or removed."
              : "Use this when nothing is wrong with the pack, or the report is spam."}{" "}
            It stays in the history.
          </p>
          <label className="block">
            <span className="mb-1.5 block text-[13px] text-white/85">Note for the team (optional)</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              maxLength={300}
              placeholder={dialog.kind === "resolved" ? "e.g. Re-uploaded the file." : "e.g. The file works, checked it."}
              className={cn(input, "h-auto resize-none py-2.5")}
            />
          </label>
        </ConfirmDialog>
      )}
      {dialog?.kind === "delete" && (
        <ConfirmDialog title="Delete this report?" confirmLabel="Delete" danger action={() => removeReport(dialog.r.id)} onClose={() => setDialog(null)} onDone={setDone}>
          <p>It is removed from the history for good. Use this for spam; mark real reports as fixed or dismissed instead.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
