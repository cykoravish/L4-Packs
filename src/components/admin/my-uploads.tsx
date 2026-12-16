"use client";

import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import type { UploadRow } from "@/lib/review-rules";
import { AdminLink as Link } from "./admin-link";
import { DeleteDialog } from "./review-dialogs";
import { rowFacts, StatusTag, UploadLead } from "./upload-row";
import { DoneNote } from "./user-controls";

const button = "inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-xl border border-white/12 px-3 text-[13px] text-white/85 transition-colors hover:border-white/30 hover:text-white";

export function MyUploads({ rows, owner }: { rows: UploadRow[]; owner: boolean }) {
  const [deleting, setDeleting] = useState<UploadRow | null>(null);
  const [done, setDone] = useState<string | null>(null);
  return (
    <div className="mt-4">
      <DoneNote text={done} />
      <ul className="mt-2 divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02]">
        {rows.map((r) => {
          const open = r.status === "pending" || r.status === "rejected";
          return (
            <li key={r.ref} className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5 px-4 py-3">
              <UploadLead row={r} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium">{r.title}</p>
                <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-snug text-white/55">{rowFacts(r)}</p>
                <p className="mt-1.5 flex items-center gap-2 text-[12px] text-white/45">
                  <StatusTag status={r.status} /> {r.when}
                </p>
              </div>
              {(open || owner) && (
                <div className="flex shrink-0 gap-1.5 max-sm:w-full">
                  <Link href={`/admin/uploads/${r.ref}`} aria-label={`Edit ${r.title}`} className={`${button} max-sm:flex-1`}>
                    <Pencil className="size-3.5" /> {r.status === "rejected" && !owner ? "Fix and resend" : "Edit"}
                  </Link>
                  {open && (
                    <button type="button" aria-label={`Delete ${r.title}`} title="Delete" onClick={() => setDeleting(r)} className={`${button} text-white/60`}>
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </div>
              )}
              {r.status === "rejected" && r.reason && (
                <p className="w-full rounded-xl bg-rose-400/[0.08] px-3.5 py-2.5 text-[13px] leading-relaxed text-rose-100 wrap-anywhere">
                  <b className="font-medium">Why it was rejected:</b> {r.reason}
                </p>
              )}
            </li>
          );
        })}
      </ul>
      {deleting && <DeleteDialog own={!owner} picks={[{ ref: deleting.ref, version: deleting.version }]} name={deleting.title} onClose={() => setDeleting(null)} onDone={setDone} />}
    </div>
  );
}
