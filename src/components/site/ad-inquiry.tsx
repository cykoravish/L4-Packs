"use client";

import { useState } from "react";
import { ArrowRight, CheckCircle2, ChevronDown } from "lucide-react";
import { Trap } from "./contact-form";
import { sendMessage } from "@/app/(site)/contact/actions";

const budgets = ["Not sure yet", "Under $100", "$100 – $500", "$500 – $2,000", "$2,000+"];

/**
 * Advertise inquiry form (client point 8). 17 Dec se asli: contact form wale hi raaste se jaata hai
 * (admin panel → Messages + client ke inbox mein email).
 */
export function AdInquiry({ email }: { email: string }) {
  const [sent, setSent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(form: FormData) {
    const get = (k: string) => String(form.get(k) ?? "").trim();
    setBusy(true);
    setError(null);
    const result = await sendMessage({
      topic: "business",
      name: get("name"),
      email: get("email"),
      message: `Brand: ${get("brand")}\nWebsite: ${get("website")}\nMonthly budget: ${get("budget")}\n\n${get("message")}`,
      company: get("company"),
    }).catch(() => ({ ok: false, message: "Couldn't reach the server. Check your connection and try again." }) as const);
    if (result.ok) setSent(get("name").split(" ")[0] || "there");
    else setError(result.message);
    setBusy(false);
  }

  if (sent) {
    return (
      <div className="cfh-in rounded-2xl border border-accent-400/30 bg-accent-400/[0.06] p-8 text-center">
        <CheckCircle2 className="mx-auto size-10 text-accent-300" />
        <h3 className="mt-4 font-display text-[1.4rem] font-bold">Thanks, {sent}</h3>
        <p className="mx-auto mt-2 max-w-sm text-[13.5px] text-white/60">
          Your inquiry is in. We reply from <span className="font-mono text-white/85">{email}</span>, usually with a
          placement plan and dates.
        </p>
        <button type="button" onClick={() => setSent(null)} className="mt-6 text-[12.5px] text-white/50 underline-offset-4 hover:text-white hover:underline">
          Send another inquiry
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) send(new FormData(e.currentTarget));
      }}
      className="grid gap-4 rounded-2xl border border-white/[0.08] bg-[#0c0d0e]/80 p-5 backdrop-blur-xl sm:grid-cols-2 sm:p-6"
    >
      <Trap />
      <Field label="Brand or product" name="brand" placeholder="e.g. Lumen Presets" required />
      <Field label="Website" name="website" type="url" placeholder="https://" required />
      <Field label="Your name" name="name" placeholder="Who should we reply to?" required />
      <Field label="Email" name="email" type="email" placeholder="you@brand.com" required />
      <label className="block sm:col-span-2">
        <span className="mb-1.5 block text-[12px] text-white/55">Estimated monthly budget</span>
        <span className="relative block">
          <select
            name="budget"
            defaultValue={budgets[0]}
            className="h-11 w-full cursor-pointer appearance-none rounded-xl border border-white/10 bg-white/[0.03] px-3.5 text-[13.5px] text-white outline-none focus:border-accent-400/60"
          >
            {budgets.map((b) => (
              <option key={b} value={b} className="bg-[#111213]">
                {b}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-white/45" />
        </span>
      </label>
      <label className="block sm:col-span-2">
        <span className="mb-1.5 block text-[12px] text-white/55">What would you like to promote?</span>
        <textarea
          name="message"
          required
          maxLength={3000}
          rows={4}
          placeholder="Your product, the audience you want, dates, and any placement you have in mind."
          className="w-full resize-y rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-[13.5px] text-white outline-none placeholder:text-white/30 focus:border-accent-400/60"
        />
      </label>
      <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
        {error ? (
          <p role="alert" className="min-w-0 flex-1 text-[13px] text-rose-200">{error}</p>
        ) : (
          <p className="text-[12px] text-white/40">We only use this to reply to your inquiry.</p>
        )}
        <button type="submit" disabled={busy} className="disabled:opacity-60 inline-flex h-11 items-center gap-2 rounded-xl bg-accent-400 px-5 text-[13.5px] font-semibold text-on-accent">
          {busy ? "Sending…" : "Send inquiry"} <ArrowRight className="size-4" />
        </button>
      </div>
    </form>
  );
}

function Field({ label, name, type = "text", placeholder, required }: { label: string; name: string; type?: string; placeholder?: string; required?: boolean }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[12px] text-white/55">{label}</span>
      <input
        name={name}
        type={type}
        required={required}
        placeholder={placeholder}
        className="h-11 w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 text-[13.5px] text-white outline-none placeholder:text-white/30 focus:border-accent-400/60"
      />
    </label>
  );
}
