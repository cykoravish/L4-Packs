"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Mail, Trash2, Undo2 } from "lucide-react";
import { markMessage, removeMessage } from "@/app/admin/messages/actions";
import type { SiteMessage } from "@/db/queries/messages";
import { messageTopics } from "@/lib/message-rules";
import { formatDay, formatTime } from "@/lib/utils";
import { ConfirmDialog } from "./confirm-dialog";
import { DoneNote } from "./user-controls";

const button = "flex h-9 items-center gap-1.5 rounded-lg border border-white/12 px-3 text-[13px] text-white/85 transition-colors hover:border-white/30 hover:text-white disabled:opacity-50";

export function MessageList({ items }: { items: SiteMessage[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [deleting, setDeleting] = useState<SiteMessage | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mark = (m: SiteMessage) =>
    start(async () => {
      setNote(null);
      setError(null);
      const r = await markMessage(m.id, m.status === "new" ? "done" : "new").catch(() => ({ ok: false, message: "Couldn't reach the server. Try again." }) as const);
      if (!r.ok) return setError(r.message);
      setNote(r.message);
      router.refresh();
    });

  return (
    <>
      <DoneNote text={note} />
      {error && <p role="alert" className="text-[13px] text-rose-200">{error}</p>}
      <ul className="mt-3 space-y-3">
        {items.map((m) => (
          <li key={m.id} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 sm:p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 className="text-[14.5px] font-semibold">{messageTopics[m.topic]}</h2>
              <time dateTime={m.at} className="text-[12.5px] text-white/50">
                {formatDay(m.at)}, {formatTime(m.at)}
              </time>
            </div>
            <p className="mt-0.5 text-[13px] wrap-anywhere text-white/60">
              {m.name}, {m.email}
            </p>
            <p className="mt-3 max-w-3xl text-[14px] leading-relaxed whitespace-pre-wrap wrap-anywhere text-white/85">{m.message}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <a href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${messageTopics[m.topic]}`)}`} className={button}>
                <Mail className="size-4" /> Reply
              </a>
              <button type="button" disabled={pending} onClick={() => mark(m)} className={button}>
                {m.status === "new" ? <Check className="size-4" /> : <Undo2 className="size-4" />}
                {m.status === "new" ? "Mark as done" : "Move back to new"}
              </button>
              <button type="button" onClick={() => setDeleting(m)} className={button}>
                <Trash2 className="size-4" /> Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
      {deleting && (
        <ConfirmDialog title="Delete this message?" confirmLabel="Delete" danger action={() => removeMessage(deleting.id)} onClose={() => setDeleting(null)} onDone={setNote}>
          <p>The message from {deleting.name} is removed from here for good. The copy in your Gmail stays.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
