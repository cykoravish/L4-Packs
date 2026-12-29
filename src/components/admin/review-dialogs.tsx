"use client";

import { useState } from "react";
import { approve, reject, removeUploads } from "@/app/admin/uploads/actions";
import { quickReasons, REASON_MAX, type Pick } from "@/lib/review-rules";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "./confirm-dialog";
import { field } from "./form-steps";

type Props = { picks: readonly Pick[]; name: string; refresh?: boolean; onClose: () => void; onDone: (message: string) => void };
const many = (picks: readonly Pick[], name: string) => (picks.length === 1 ? name : `${picks.length} uploads`);

/** Reason creator ko "My uploads" mein dikhta hai, isliye zaroori */
export function RejectDialog({ picks, name, refresh, onClose, onDone }: Props) {
  const [reason, setReason] = useState("");
  return (
    <ConfirmDialog title={`Reject ${many(picks, name)}?`} confirmLabel="Reject" danger refresh={refresh} action={() => reject([...picks], reason)} onClose={onClose} onDone={onDone}>
      <p>The uploader sees your reason, can fix the upload and send it again.</p>
      <div className="flex flex-wrap gap-1.5">
        {quickReasons.map((r) => (
          <button
            key={r}
            type="button"
            aria-pressed={reason === r}
            onClick={() => setReason(r)}
            className={cn("min-h-9 rounded-lg border px-3 py-1.5 text-left text-[12.5px] leading-snug transition-colors", reason === r ? "border-accent-400/60 bg-accent-400/10 text-white" : "border-white/10 text-white/70 hover:border-white/25 hover:text-white")}
          >
            {r}
          </button>
        ))}
      </div>
      <label className="block">
        <span className="mb-1.5 block text-[12.5px] font-medium text-white/75">Reason</span>
        <textarea required value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={REASON_MAX} placeholder="What should they fix?" className={cn(field, "h-auto resize-y py-2.5 leading-relaxed")} />
      </label>
    </ConfirmDialog>
  );
}

/** Kai ek saath: ek baar poochh lo. Akela ho toh seedha approve ho jaata hai. */
export function ApproveDialog({ picks, name, twins, refresh, onClose, onDone }: Props & { twins: number }) {
  const [allow, setAllow] = useState(false);
  return (
    <ConfirmDialog title={`Approve ${many(picks, name)}?`} confirmLabel="Approve all" refresh={refresh} action={() => approve([...picks], allow)} onClose={onClose} onDone={onDone}>
      <p>They get published right away.{!allow && " Anything that looks like a duplicate is left in the list, so you can compare it first."}</p>
      <label className="flex cursor-pointer items-center gap-2.5 text-[13.5px] text-white">
        <input type="checkbox" checked={allow} onChange={(e) => setAllow(e.target.checked)} className="size-4.5 accent-accent-400" />
        Publish duplicates too{twins > 0 && ` (${twins} look like one)`}
      </label>
    </ConfirmDialog>
  );
}

export function DeleteDialog({ picks, name, refresh, own, onClose, onDone }: Props & { own?: boolean }) {
  return (
    <ConfirmDialog title={`Delete ${many(picks, name)}?`} confirmLabel="Delete" danger refresh={refresh} action={() => removeUploads(picks.map((p) => p.ref))} onClose={onClose} onDone={onDone}>
      <p>{own ? "It leaves your uploads and won't be reviewed. Only the owner can bring it back." : "It moves to the trash and leaves the uploader's list. The files stay in storage until the trash is emptied."}</p>
    </ConfirmDialog>
  );
}
