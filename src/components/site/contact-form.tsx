"use client";

import { useState } from "react";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { sendMessage } from "@/app/(site)/contact/actions";
import { MESSAGE_MAX, messageTopics, type MessageTopic } from "@/lib/message-rules";
import { cn } from "@/lib/utils";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { Field, input, primaryBtn } from "./form-bits";

// Phone pe 16px se chhota text ho toh iOS zoom kar deta hai
const field = cn(input, "text-[16px] sm:text-[14px]");

/** Contact page ka form: admin panel → Messages mein save hota hai aur client ke inbox mein email jaata hai */
export function ContactForm() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(form: FormData) {
    const get = (k: string) => String(form.get(k) ?? "").trim();
    setBusy(true);
    setError(null);
    const result = await sendMessage({
      topic: get("topic") as MessageTopic,
      name: get("name"),
      email: get("email"),
      message: get("message"),
      company: get("company"),
    }).catch(() => ({ ok: false, message: "Couldn't reach the server. Check your connection and try again." }) as const);
    if (result.ok) setSentTo(get("email"));
    else setError(result.message);
    setBusy(false);
  }

  if (sentTo)
    return (
      <div role="status" className="rounded-2xl border border-accent-400/30 bg-accent-400/[0.06] px-6 py-12 text-center">
        <CheckCircle2 className="mx-auto size-10 text-accent-300" />
        <h3 className="mt-4 font-display text-[1.4rem] font-bold">Message sent</h3>
        <p className="mx-auto mt-2 max-w-sm text-[13.5px] leading-relaxed wrap-anywhere text-white/60">
          We&apos;ll reply to <span className="text-white/90">{sentTo}</span>.
        </p>
        <button type="button" onClick={() => setSentTo(null)} className="mt-6 h-9 text-[13px] text-white/60 underline-offset-4 hover:text-white hover:underline">
          Send another message
        </button>
      </div>
    );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) send(new FormData(e.currentTarget));
      }}
      className="relative grid gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5 sm:grid-cols-2 sm:p-6"
    >
      <Trap />
      <Field label="Your name">
        <input name="name" required maxLength={80} autoComplete="name" className={field} />
      </Field>
      <Field label="Email">
        <input name="email" type="email" required maxLength={200} autoComplete="email" placeholder="you@example.com" className={field} />
      </Field>
      <Field label="What is it about?" className="sm:col-span-2">
        <select name="topic" defaultValue="support" className={cn(field, "cursor-pointer")}>
          {Object.entries(messageTopics).map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Message" hint="For a download problem, add the link to the pack. For a payment, add the payment ID." className="sm:col-span-2">
        <textarea name="message" required maxLength={MESSAGE_MAX} rows={6} className={cn(field, "h-auto min-h-36 resize-y py-3 leading-relaxed")} />
      </Field>
      <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
        {error ? (
          <p role="alert" className="min-w-0 flex-1 text-[13px] leading-relaxed text-rose-200">
            {error}
          </p>
        ) : (
          <p className="text-[12.5px] text-white/50">
            We only use this to reply. See our{" "}
            <Link href="/privacy" className="text-white/80 underline underline-offset-2 hover:text-white">
              privacy policy
            </Link>
            .
          </p>
        )}
        <button type="submit" disabled={busy} className={cn(primaryBtn, "h-11")}>
          {busy ? "Sending…" : "Send message"}
          {!busy && <ArrowRight className="size-4" />}
        </button>
      </div>
    </form>
  );
}

/** Bots ke liye jaal: insaan ko na dikhta hai, na Tab se aata hai */
export function Trap() {
  return (
    <div aria-hidden className="absolute -left-[9999px]">
      <label>
        Company <input name="company" tabIndex={-1} autoComplete="off" />
      </label>
    </div>
  );
}
