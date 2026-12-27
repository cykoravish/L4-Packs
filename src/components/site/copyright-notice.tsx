"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { NOTICE_DETAILS_MAX, NOTICE_LINKS_MAX } from "@/lib/report-rules";
import { cn } from "@/lib/utils";
import { Field, input, primaryBtn } from "./form-bits";

/**
 * /dmca ka notice form (Phase 6): wahi cheezein maangta hai jo "What to include" mein likhi hain.
 * Login nahi chahiye. POST /api/reports → admin Reports (sirf owner) + client ke Gmail pe email.
 */
export function CopyrightNotice() {
  const [form, setForm] = useState({ name: "", email: "", work: "", links: "", details: "", signature: "", company: "" });
  const [goodFaith, setGoodFaith] = useState(false);
  const [accurate, setAccurate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const ready = form.name.trim() && form.email.trim() && form.work.trim() && form.links.trim() && form.signature.trim() && goodFaith && accurate;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "copyright", ...form, goodFaith, accurate }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      if (!data.ok) setError(data.message ?? "Your notice didn't go through. Try again, or email us instead.");
      else setSent(true);
    } catch {
      setError("Couldn't reach l4packs.com. Check your connection, or email us instead.");
    } finally {
      setBusy(false);
    }
  };

  if (sent)
    return (
      <div className="rounded-2xl border border-accent-400/25 bg-accent-400/[0.05] p-5">
        <p className="flex items-center gap-2 text-[15px] font-semibold text-white">
          <Check className="size-4 text-accent-300" /> Notice received
        </p>
        <p className="mt-1.5 text-[13.5px] text-white/65">We review it and reply to {form.email.trim()}. If something is missing, we ask you before acting.</p>
      </div>
    );

  return (
    <form onSubmit={submit} className="relative rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4 sm:p-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Your name (and company)">
          <input value={form.name} onChange={set("name")} maxLength={120} autoComplete="name" className={input} />
        </Field>
        <Field label="Your email">
          <input type="email" value={form.email} onChange={set("email")} maxLength={200} autoComplete="email" className={input} />
        </Field>
        <Field label="The work you own" hint="The film, series, game or song." className="sm:col-span-2">
          <input value={form.work} onChange={set("work")} maxLength={200} className={input} />
        </Field>
        <Field label="Links on l4packs.com to remove" hint="One per line." className="sm:col-span-2">
          <textarea
            value={form.links}
            onChange={set("links")}
            rows={3}
            maxLength={NOTICE_LINKS_MAX}
            placeholder="https://l4packs.com/pack/123"
            className={cn(input, "h-auto resize-y py-2.5 font-mono text-[13px]")}
          />
        </Field>
        <Field label="Anything else (optional)" className="sm:col-span-2">
          <textarea value={form.details} onChange={set("details")} rows={2} maxLength={NOTICE_DETAILS_MAX} className={cn(input, "h-auto resize-y py-2.5")} />
        </Field>
      </div>

      <div className="mt-4 space-y-2.5 text-[13px] leading-relaxed text-white/70">
        <label className="flex gap-2.5">
          <input type="checkbox" checked={goodFaith} onChange={(e) => setGoodFaith(e.target.checked)} className="mt-1 size-4 shrink-0 accent-[#c3ef2e]" />I believe in good faith that the owner, its
          agent or the law hasn&apos;t allowed this use.
        </label>
        <label className="flex gap-2.5">
          <input type="checkbox" checked={accurate} onChange={(e) => setAccurate(e.target.checked)} className="mt-1 size-4 shrink-0 accent-[#c3ef2e]" />
          Under penalty of perjury, this notice is accurate and I am the owner or allowed to act for the owner.
        </label>
      </div>

      <Field label="Signature" hint="Type your full name." className="mt-4 sm:max-w-sm">
        <input value={form.signature} onChange={set("signature")} maxLength={120} className={input} />
      </Field>
      <input type="text" name="company" value={form.company} onChange={set("company")} tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] size-px opacity-0" />

      {error && (
        <p role="alert" className="mt-4 text-[13px] text-rose-200">
          {error}
        </p>
      )}
      <button type="submit" disabled={!ready || busy} className={cn(primaryBtn, "mt-5 h-11 px-6")}>
        {busy ? "Sending…" : "Send notice"}
      </button>
    </form>
  );
}
