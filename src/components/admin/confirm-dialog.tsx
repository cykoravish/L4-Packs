"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { ActionResult } from "@/lib/admin-action";
import { cn } from "@/lib/utils";

/**
 * Har sensitive badlav isi popup se guzarta hai: kya hoga likha hota hai, "confirm" pe server action,
 * fail ho toh wajah yahin dikhti hai (popup khula rehta hai, likha hua gum nahi hota).
 * Parent ise sirf khula rakhna ho tab render kare: har baar saaf state se shuru hota hai.
 */
export function ConfirmDialog({
  title,
  confirmLabel,
  danger = false,
  wide = false,
  refresh = true,
  action,
  onClose,
  onDone,
  children,
}: {
  title: string;
  confirmLabel: string;
  danger?: boolean;
  wide?: boolean;
  /** false: kaam ke baad page waise hi badalne wala hai (jaise delete ke baad list pe) */
  refresh?: boolean;
  action: () => Promise<ActionResult>;
  onClose: () => void;
  onDone: (message: string) => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      const result = await action();
      if (result.ok) {
        onDone(result.message);
        onClose();
        if (refresh) router.refresh();
        return;
      }
      setError(result.message);
      // Login purana pad gaya / access badal gaya: page ko bhi naya haal dikhao
      if (result.code !== "failed" && result.code !== "invalid") router.refresh();
    } catch {
      // Net gaya, ya naya deploy aa gaya aur yeh page purana hai
      setError("Couldn't reach the server. Check your connection, reload the page and try again.");
    }
    setBusy(false);
  }

  return (
    <dialog
      ref={ref}
      aria-label={title}
      // Kaam chal raha ho toh Esc / bahar click se band nahi, warna pata nahi chalega ki hua ya nahi
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      // Esc do baar dabao toh browser zabardasti band kar deta hai: parent ko bhi bata do. `open` check:
      // dev mein React effect do baar chalata hai, us waqt ka close ignore karna hai
      onClose={() => !ref.current?.open && onClose()}
      onClick={(e) => e.target === e.currentTarget && !busy && onClose()}
      className={cn(
        "cfs-modal m-auto max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border border-white/12 bg-ink-900 p-0 text-(--fg)",
        wide ? "w-[min(720px,calc(100vw-2rem))]" : "w-[min(440px,calc(100vw-2rem))]",
      )}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) confirm();
        }}
        className="p-5 sm:p-6"
      >
        <h2 className="font-display text-[1.2rem] leading-snug font-bold tracking-[-0.02em] wrap-anywhere">{title}</h2>
        <div className="mt-3 space-y-4 text-[13.5px] leading-relaxed text-white/65">{children}</div>
        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-rose-400/10 px-3.5 py-2.5 text-[13px] leading-relaxed text-rose-200">
            {error}
          </p>
        )}
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button type="button" disabled={busy} onClick={onClose} className="h-10 rounded-xl px-4 text-[13.5px] text-white/70 transition-colors hover:text-white disabled:opacity-50">
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className={cn(
              "h-10 rounded-xl px-4 text-[13.5px] font-semibold transition-colors disabled:opacity-60",
              danger ? "bg-rose-500 text-white hover:bg-rose-400" : "bg-accent-400 text-on-accent hover:bg-accent-300",
            )}
          >
            {busy ? "Saving…" : confirmLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}
