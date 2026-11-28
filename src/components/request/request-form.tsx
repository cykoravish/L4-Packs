"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { categories, type CategoryId } from "@/lib/mock-data";
import { FilterChip } from "@/components/browse/filter-chip";
import { cn } from "@/lib/utils";

const fieldClass =
  "h-11 w-full rounded-xl border border-white/10 bg-ink-950/60 px-4 text-[14px] text-white outline-none transition-colors placeholder:text-white/30 focus:border-accent-400/60";

/**
 * Pack request form. Prefills "what" from ?q= (search "no results" and palette link here).
 * Submitting is local-only until the requests table + Turnstile land in Phase E.
 */
export function RequestForm() {
  const prefill = useSearchParams().get("q") ?? "";
  const [what, setWhat] = useState(prefill);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<CategoryId>("anime");
  const [link, setLink] = useState("");
  const [discord, setDiscord] = useState("");
  const [sent, setSent] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!what.trim() || !title.trim()) return;
    setSent(`${what.trim()} — ${title.trim()}`);
  };

  const reset = () => {
    setSent(null);
    setWhat("");
    setTitle("");
    setLink("");
  };

  if (sent) {
    return (
      <div className="rounded-2xl border border-accent-400/25 bg-accent-400/[0.06] p-6 text-center sm:p-8" role="status">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-accent-400 text-on-accent">
          <Check className="size-6" />
        </span>
        <h2 className="mt-4 font-display text-[22px] font-bold text-white">Request sent</h2>
        <p className="mx-auto mt-2 max-w-sm text-[14px] text-white/65">
          “{sent}” is in the queue.{discord ? " We'll ping you on Discord when it's up." : " Check back here — most-voted requests go first."}
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 inline-flex h-10 items-center rounded-full border border-white/12 px-5 text-[13px] font-medium text-white/85 hover:border-white/25"
        >
          Request another
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 sm:p-6">
      <Field label="Character or scene" hint="Who or what should we cut?" htmlFor="req-what" required>
        <input
          id="req-what"
          value={what}
          onChange={(e) => setWhat(e.target.value)}
          placeholder="e.g. Toji Fushiguro, Patrick Bateman's morning routine"
          required
          className={fieldClass}
        />
      </Field>

      <Field label="Title" hint="Anime, movie, series or game" htmlFor="req-title" required>
        <input
          id="req-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Jujutsu Kaisen"
          required
          className={fieldClass}
        />
      </Field>

      <fieldset>
        <legend className="mb-2 text-[13px] font-medium text-white/85">Category</legend>
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <FilterChip key={c.id} active={category === c.id} onClick={() => setCategory(c.id)}>
              {c.plural}
            </FilterChip>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Reference link" hint="Optional — YouTube, TikTok…" htmlFor="req-link">
          <input
            id="req-link"
            type="url"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="https://"
            className={fieldClass}
          />
        </Field>
        <Field label="Discord username" hint="Optional — we'll ping you" htmlFor="req-discord">
          <input
            id="req-discord"
            value={discord}
            onChange={(e) => setDiscord(e.target.value)}
            placeholder="yourname"
            className={fieldClass}
          />
        </Field>
      </div>

      <button
        type="submit"
        disabled={!what.trim() || !title.trim()}
        className="shine inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-accent-gradient px-6 text-[15px] font-semibold text-on-accent transition-[transform,opacity] active:scale-[0.98] disabled:opacity-40 sm:w-auto"
      >
        Send request <ArrowRight className="size-4" />
      </button>
    </form>
  );
}

function Field({
  label,
  hint,
  htmlFor,
  required,
  children,
}: {
  label: string;
  hint: string;
  htmlFor: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-2 flex items-baseline justify-between gap-3">
        <span className="text-[13px] font-medium text-white/85">
          {label}
          {required && <span className="ml-0.5 text-accent-300">*</span>}
        </span>
        <span className={cn("text-[11.5px] text-white/35")}>{hint}</span>
      </label>
      {children}
    </div>
  );
}
