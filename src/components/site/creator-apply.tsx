"use client";

import { useState } from "react";
import { ArrowRight, Check, Link2, Plus, X } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { DiscordIcon } from "@/components/ui/brand-icons";
import { UserAvatar } from "@/components/layout/user-menu";
import { authClient, signInWithDiscord } from "@/lib/auth-client";
import { categories, type CategoryId } from "@/lib/mock-data";
import { cn } from "@/lib/utils";
import { Field, input, primaryBtn, Segmented } from "./form-bits";

/**
 * Creator application (/creators/apply). Pehle "Apply" sirf contact email pe jaata tha.
 * Creator = Discord user jise owner upload ki permission deta hai (client: category ke hisaab se uploader roles,
 * jaise sirf anime ya sirf games), isliye categories yahan poochte hain. Login zaroori: application Discord id se judti hai.
 * Abhi demo: submit kuch nahi bhejta. Asli: server action → `creator_applications` table + owner ko Discord ping (Phase C/D).
 */
type Cut = "scenepacks" | "clips" | "kit";
const cuts: [Cut, string, string][] = [
  ["scenepacks", "Scenepacks", "Full character videos"],
  ["clips", "Clip packs", "Raw or processed clips"],
  ["kit", "Creator kit", "Audio, pictures, tutorials"],
];

export function CreatorApply() {
  const { data: session, isPending } = authClient.useSession();
  const [what, setWhat] = useState<Set<Cut>>(new Set());
  const [cats, setCats] = useState<Set<CategoryId>>(new Set());
  const [links, setLinks] = useState<string[]>([""]);
  const [sample, setSample] = useState("");
  const [pace, setPace] = useState("");
  const [about, setAbout] = useState("");
  const [agree, setAgree] = useState(false);
  const [sent, setSent] = useState(false);

  const toggle = <T,>(set: Set<T>, v: T, fn: (s: Set<T>) => void) => {
    const next = new Set(set);
    if (next.has(v)) next.delete(v);
    else next.add(v);
    fn(next);
  };
  const isUrl = (u: string) => /^https?:\/\/\S+\.\S+/i.test(u.trim());
  const work = links.filter(isUrl);
  const ready = !!session && what.size > 0 && cats.size > 0 && work.length > 0 && isUrl(sample) && !!pace && agree;

  if (sent) {
    return (
      <div className="flex flex-col items-center rounded-3xl border border-white/10 bg-[#0c0d0e]/90 px-6 py-14 text-center">
        <span className="grid size-14 place-items-center rounded-full bg-accent-400 text-on-accent">
          <Check className="size-6" strokeWidth={3} />
        </span>
        <h2 className="mt-5 font-display text-[1.5rem] font-bold tracking-[-0.02em]">Application sent</h2>
        <p className="mt-1.5 max-w-md text-[13.5px] leading-relaxed text-white/55">
          The L4 team looks at your work and your sample. You hear back on Discord, usually within a few days.
        </p>
        <p className="mt-1 text-[12px] text-white/35">Design preview: nothing was sent.</p>
        <Link href="/creators" className={cn(primaryBtn, "mt-6 h-10")}>
          Meet the creators <ArrowRight className="size-4" />
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) setSent(true);
      }}
      className="space-y-4"
    >
      {/* 1. Kaun ho: Discord */}
      <Block n={1} title="Your Discord">
        {isPending ? (
          <div className="h-14 animate-pulse rounded-xl bg-white/[0.04]" />
        ) : session ? (
          <div className="flex items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
            <UserAvatar user={session.user} className="size-10" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-semibold">{session.user.name}</span>
              <span className="block text-[12px] text-white/45">Your packs and credit will use this name.</span>
            </span>
            <Check className="size-4 text-accent-300" />
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
            <p className="min-w-[200px] flex-1 text-[13px] leading-snug text-white/60">Log in first. Your creator profile and uploads are tied to your Discord account.</p>
            <button type="button" onClick={() => signInWithDiscord()} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#5865F2] px-4 text-[13px] font-semibold text-white hover:bg-[#4752c4]">
              <DiscordIcon className="size-4" /> Log in with Discord
            </button>
          </div>
        )}
      </Block>

      {/* 2. Kya banate ho + kis category mein */}
      <Block n={2} title="What do you cut?">
        <div className="grid gap-2 sm:grid-cols-3">
          {cuts.map(([id, label, text]) => {
            const on = what.has(id);
            return (
              <button
                key={id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(what, id, setWhat)}
                className={cn("rounded-xl border p-3 text-left transition-colors", on ? "border-accent-400/60 bg-accent-400/[0.07]" : "border-white/[0.08] bg-white/[0.02] hover:border-white/20")}
              >
                <span className="flex items-center justify-between text-[14px] font-semibold">
                  {label}
                  <span className={cn("grid size-4.5 place-items-center rounded-[5px] ring-1", on ? "bg-accent-400 text-on-accent ring-accent-400" : "ring-white/25")}>{on && <Check className="size-3" strokeWidth={3} />}</span>
                </span>
                <span className="mt-0.5 block text-[12px] text-white/50">{text}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-5 mb-2 text-[12.5px] font-medium text-white/75">Which categories?</p>
        <div className="flex flex-wrap gap-1.5">
          {categories.map((c) => {
            const on = cats.has(c.id);
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(cats, c.id, setCats)}
                className={cn("h-9 rounded-lg px-3 text-[13px] transition-colors", on ? "bg-accent-400 font-semibold text-on-accent" : "bg-white/[0.04] text-white/70 ring-1 ring-white/[0.08] hover:text-white")}
              >
                {c.plural}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-[11.5px] text-white/40">Upload access is given per category, so pick the ones you actually cut.</p>
      </Block>

      {/* 3. Kaam dikhao */}
      <Block n={3} title="Show us your work">
        <div className="space-y-2">
          <span className="block text-[12.5px] font-medium text-white/75">Where you post</span>
          {links.map((l, i) => (
            <div key={i} className="flex gap-2">
              <span className="relative min-w-0 flex-1">
                <Link2 className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-white/30" />
                <input
                  value={l}
                  onChange={(e) => setLinks(links.map((x, j) => (j === i ? e.target.value : x)))}
                  placeholder={["https://youtube.com/@you", "https://tiktok.com/@you", "https://instagram.com/you"][i]}
                  className={cn(input, "pl-10", l && !isUrl(l) && "border-red-400/50")}
                  aria-label={`Link ${i + 1}`}
                />
              </span>
              {links.length > 1 && (
                <button type="button" onClick={() => setLinks(links.filter((_, j) => j !== i))} aria-label="Remove link" className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/10 text-white/50 hover:text-white">
                  <X className="size-4" />
                </button>
              )}
            </div>
          ))}
          {links.length < 3 && (
            <button type="button" onClick={() => setLinks([...links, ""])} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-[12.5px] text-white/55 hover:text-white">
              <Plus className="size-3.5" /> Add another link
            </button>
          )}
        </div>
        <Field label="A sample pack" hint="A Mega or Google Drive link to one pack you cut. We check the quality, the cuts and the naming." className="mt-3">
          <input value={sample} onChange={(e) => setSample(e.target.value)} placeholder="https://mega.nz/folder/…" className={cn(input, sample && !isUrl(sample) && "border-red-400/50")} />
        </Field>
      </Block>

      {/* 4. Kitna + thoda apne baare mein */}
      <Block n={4} title="A bit more">
        <Field label="How often can you upload?">
          <Segmented value={pace} options={[["weekly", "Every week"], ["monthly", "A few a month"], ["sometimes", "Now and then"]]} onChange={setPace} />
        </Field>
        <Field label="About you" hint="Optional. Your editing style, your tools, anything we should know." className="mt-4">
          <textarea value={about} onChange={(e) => setAbout(e.target.value)} rows={3} maxLength={500} placeholder="I cut anime scenepacks in 4K, mostly JJK and Chainsaw Man…" className={cn(input, "h-auto resize-none py-3")} />
        </Field>
        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 size-4 accent-[var(--color-accent-400)]" />
          <span className="text-[12.5px] leading-relaxed text-white/60">
            I only upload packs I cut myself, in the original quality, with no watermarks, and I follow the{" "}
            <Link href="/terms" className="text-white underline decoration-white/30 underline-offset-2 hover:decoration-white">
              L4 terms
            </Link>
            .
          </span>
        </label>
      </Block>

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button type="submit" disabled={!ready} className={cn(primaryBtn, "h-12 px-6 text-[14.5px]")}>
          Send application <ArrowRight className="size-4" />
        </button>
        <p className="text-[12px] text-white/40">{session ? (ready ? "All set." : "Fill in the steps above to send it.") : "Log in with Discord to send it."}</p>
      </div>
    </form>
  );
}

function Block({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-white/10 bg-[#0c0d0e]/80 p-4 sm:p-5">
      <h2 className="mb-4 flex items-center gap-3 text-[15px] font-semibold">
        <span className="grid size-6 place-items-center rounded-full bg-accent-400/15 font-mono text-[11px] text-accent-300">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}
