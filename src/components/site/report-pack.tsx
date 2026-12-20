"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Flag, X } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { reportReasons, type ReportReason } from "@/lib/report-rules";
import { cn } from "@/lib/utils";
import { input, primaryBtn } from "./form-bits";

/**
 * Pack page ka "Report a problem": kharab file, galat character, quality, mara hua Mega / Drive link.
 * Copyright wala reason DMCA form pe bhejta hai (wahan proper notice chahiye). Guest bhi report kar sakta hai.
 * POST /api/reports → admin panel ki Reports list (Phase 6).
 */
export function ReportPack({ packId, label, external }: { packId: number; label: string; external: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Chhupa field: insaan isse nahi bharta, bot bhar deta hai
  const [company, setCompany] = useState("");

  const send = async () => {
    if (!reason || reason === "copyright" || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "problem", pack: packId, reason, details: note, company }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      if (!data.ok) setError(data.message ?? "Your report didn't go through. Try again in a moment.");
      else setSent(true);
    } catch {
      setError("Couldn't reach l4packs.com. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const close = () => {
    setOpen(false);
    // Band hone ke baad form saaf (animation ke baad)
    window.setTimeout(() => {
      setSent(false);
      setReason(null);
      setNote("");
      setError(null);
    }, 300);
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 text-[12px] text-white/40 transition-colors hover:text-white/80">
        <Flag className="size-3" /> Report a problem
      </button>

      <dialog
        ref={ref}
        aria-label="Report a problem with this pack"
        onClose={close}
        onClick={(e) => e.target === e.currentTarget && close()}
        className="cfs-modal m-auto w-[min(460px,calc(100vw-24px))] rounded-3xl border border-white/10 bg-[#0c0d0e] p-0 text-white shadow-[0_50px_140px_-30px_rgb(0_0_0/0.95)] outline-none max-sm:mb-0 max-sm:w-full max-sm:rounded-b-none"
      >
        <div className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="text-[17px] font-semibold">{sent ? "Thanks, we got it" : "Report a problem"}</h2>
              <p className="mt-0.5 truncate text-[12.5px] text-white/45">{label}</p>
            </div>
            <button type="button" onClick={close} aria-label="Close" className="grid size-9 shrink-0 place-items-center rounded-xl text-white/50 hover:bg-white/[0.06] hover:text-white">
              <X className="size-4" />
            </button>
          </div>

          {sent ? (
            <div className="mt-5">
              <p className="flex gap-2.5 text-[13.5px] leading-relaxed text-white/65">
                <Check className="mt-0.5 size-4 shrink-0 text-accent-300" />
                The L4 team checks every report. If the pack needs fixing, it gets fixed or re-uploaded.
              </p>
              <button type="button" onClick={close} className={cn(primaryBtn, "mt-5 h-10 w-full")}>
                Done
              </button>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
              className="mt-5"
            >
              <div role="radiogroup" aria-label="What is wrong?" className="space-y-1.5">
                {reportReasons
                  .filter(([id]) => id !== "link" || external)
                  .map(([id, text]) => (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={reason === id}
                      onClick={() => setReason(id)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-[13.5px] transition-colors",
                        reason === id ? "border-accent-400/60 bg-accent-400/[0.07] text-white" : "border-white/[0.08] text-white/70 hover:border-white/20 hover:text-white",
                      )}
                    >
                      <span className={cn("grid size-4 shrink-0 place-items-center rounded-full ring-1", reason === id ? "ring-accent-400" : "ring-white/25")}>
                        {reason === id && <span className="size-2 rounded-full bg-accent-400" />}
                      </span>
                      {text}
                    </button>
                  ))}
              </div>

              {reason === "copyright" ? (
                // Copyright: proper notice DMCA page se (naam, kaam, link, statement chahiye)
                <div className="mt-4 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5">
                  <p className="text-[12.5px] leading-relaxed text-white/60">Copyright claims need a few details from you, so they go through our DMCA page. We act on every valid notice.</p>
                  <Link href="/dmca#form" className={cn(primaryBtn, "mt-3 h-10")}>
                    Send a copyright notice <ArrowRight className="size-4" />
                  </Link>
                </div>
              ) : (
                <>
                  <label className="mt-4 block">
                    <span className="mb-1.5 block text-[12.5px] font-medium text-white/75">Details {reason !== "other" && <span className="font-normal text-white/40">(optional)</span>}</span>
                    <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={400} placeholder="Like: the download stops at 80%, or clip 14 has no sound." className={cn(input, "h-auto resize-none py-3")} />
                  </label>
                  <input type="text" name="company" value={company} onChange={(e) => setCompany(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] size-px opacity-0" />
                  {error && (
                    <p role="alert" className="mt-3 text-[12.5px] text-rose-200">
                      {error}
                    </p>
                  )}
                  <button type="submit" disabled={busy || !reason || (reason === "other" && note.trim().length < 4)} className={cn(primaryBtn, "mt-4 h-11 w-full")}>
                    {busy ? "Sending…" : "Send report"}
                  </button>
                </>
              )}
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}
