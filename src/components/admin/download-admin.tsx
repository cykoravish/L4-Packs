"use client";

import { useState } from "react";
import { blockDownloads, unblockDownloads } from "@/app/admin/downloads/actions";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "./confirm-dialog";
import { field } from "./form-steps";
import { DoneNote } from "./user-controls";

const smallBtn = "h-8 shrink-0 rounded-lg border border-white/12 px-2.5 text-[12.5px] text-white/80 transition-colors";

/** List ki row ka "Turn off downloads" (wajah zaroori, audit mein jaati hai) */
export function BlockButton({ userId, name }: { userId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [done, setDone] = useState<string | null>(null);
  if (done) return <DoneNote text={done} />;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={cn(smallBtn, "hover:border-rose-400/40 hover:text-rose-200")}>
        Turn off downloads
      </button>
      {open && (
        <ConfirmDialog
          title={`Turn off downloads for ${name}?`}
          confirmLabel="Turn off downloads"
          danger
          action={() => blockDownloads(userId, reason)}
          onClose={() => setOpen(false)}
          onDone={setDone}
        >
          <p>They can still browse and log in, but every Download button tells them downloads are off. You can turn it back on any time.</p>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-medium text-white/75">Reason (only the team sees it)</span>
            <textarea required value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={300} placeholder="Like: many accounts on one network" className={cn(field, "h-auto resize-y py-2.5 leading-relaxed")} />
          </label>
        </ConfirmDialog>
      )}
    </>
  );
}

export function UnblockButton({ userId, name }: { userId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  if (done) return <DoneNote text={done} />;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={cn(smallBtn, "hover:border-accent-400/50 hover:text-white")}>
        Turn back on
      </button>
      {open && (
        <ConfirmDialog title={`Turn downloads back on for ${name}?`} confirmLabel="Turn back on" action={() => unblockDownloads(userId)} onClose={() => setOpen(false)} onDone={setDone}>
          <p>They can download again right away, within the normal free limit.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
