"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Check, LoaderCircle, Pencil } from "lucide-react";
import { approve } from "@/app/admin/uploads/actions";
import { primaryBtn } from "@/components/site/form-bits";
import type { PackStatus } from "@/lib/pack-rules";
import { statusName, type Twin } from "@/lib/review-rules";
import { cn } from "@/lib/utils";
import { AdminLink as Link } from "./admin-link";
import { DeleteDialog, RejectDialog } from "./review-dialogs";

type Props = { pick: { ref: string; version: string }; title: string; status: PackStatus; twins: Twin[]; duplicateNote: string | null };
const quiet = "inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-white/12 px-3 text-[13.5px] text-white/85 transition-colors hover:border-white/30 hover:text-white disabled:opacity-50";

/** Detail page ka faisla. Duplicate ho toh pehle tick, tab approve. */
export function ReviewPanel({ pick, title, status, twins, duplicateNote }: Props) {
  const router = useRouter();
  const [allow, setAllow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"reject" | "delete" | null>(null);
  // Jo khud approval mein hain woh abhi site pe nahi: unse rokna nahi, bas batana hai
  const live = twins.some((t) => t.status !== "pending");
  const back = () => router.replace("/admin/approvals");

  async function go() {
    setBusy(true);
    setError(null);
    const r = await approve([pick], allow).catch(() => null);
    if (r?.ok) return back();
    setError(r?.message ?? "Couldn't reach the server. Check your connection and try again.");
    setBusy(false);
    if (r?.code === "duplicate") router.refresh();
  }

  return (
    <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
      {twins.length > 0 && (
        <div className="mb-4 rounded-xl bg-amber-300/[0.07] p-3.5">
          <p className="text-[13.5px] font-medium text-amber-100">This looks like a duplicate</p>
          <ul className="mt-2.5 space-y-2.5">
            {twins.slice(0, 5).map((t) => (
              <li key={t.ref}>
                <Link href={t.status === "pending" ? `/admin/approvals/${t.ref}` : `/admin/content/${t.ref}`} className="group flex items-center gap-3">
                  {t.image && (
                    <span className="relative aspect-video w-16 shrink-0 overflow-hidden rounded-md bg-white/[0.06]">
                      <Image src={t.image} alt="" fill sizes="64px" className="object-cover" />
                    </span>
                  )}
                  <span className="min-w-0 text-[12.5px] leading-snug">
                    <span className="block truncate text-white/90 underline-offset-2 group-hover:underline">{t.title}</span>
                    <span className="block text-white/55">
                      {statusName[t.status]}, {t.sameFile && "same file, "}
                      {t.text}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {duplicateNote && (
            <p className="mt-3 border-t border-amber-100/10 pt-3 text-[12.5px] leading-relaxed text-white/75 wrap-anywhere">
              <b className="font-medium text-white">Why they sent it:</b> {duplicateNote}
            </p>
          )}
          {live && (
            <label className="mt-3 flex cursor-pointer items-center gap-2.5 py-1 text-[13px] text-white/90">
              <input type="checkbox" checked={allow} onChange={(e) => setAllow(e.target.checked)} className="size-4.5 accent-accent-400" />
              Publish it anyway
            </label>
          )}
        </div>
      )}
      <button type="button" disabled={busy || (live && !allow)} onClick={go} className={cn(primaryBtn, "h-11 w-full")}>
        {busy ? <LoaderCircle className="size-4 animate-spin" /> : <Check className="size-4" />} Approve and publish
      </button>
      {error && (
        <p role="alert" className="mt-3 rounded-xl bg-rose-400/10 px-3 py-2.5 text-[12.5px] leading-relaxed text-rose-200">
          {error}
        </p>
      )}
      <div className="mt-2 flex gap-2">
        {status === "pending" && (
          <button type="button" disabled={busy} onClick={() => setDialog("reject")} className={quiet}>
            Reject
          </button>
        )}
        <Link href={`/admin/uploads/${pick.ref}?from=approvals`} className={quiet}>
          <Pencil className="size-3.5" /> Edit
        </Link>
      </div>
      <button type="button" disabled={busy} onClick={() => setDialog("delete")} className="mt-2 h-9 w-full rounded-xl text-[13px] text-white/50 transition-colors hover:text-rose-200 disabled:opacity-50">
        Delete
      </button>
      {dialog === "reject" && <RejectDialog picks={[pick]} name={title} refresh={false} onClose={() => setDialog(null)} onDone={back} />}
      {dialog === "delete" && <DeleteDialog picks={[pick]} name={title} refresh={false} onClose={() => setDialog(null)} onDone={back} />}
    </div>
  );
}
