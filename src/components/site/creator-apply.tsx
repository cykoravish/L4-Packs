"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Check, Clock, Link2, Plus, X } from "lucide-react";
import { getMyApplication, sendApplication } from "@/app/(site)/creators/apply/actions";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { DiscordIcon } from "@/components/ui/brand-icons";
import { UserAvatar } from "@/components/layout/user-menu";
import { authClient, signInWithDiscord } from "@/lib/auth-client";
import {
  ABOUT_MAX,
  applicationKinds,
  kindLabel,
  applicationPaces,
  isUrl,
  MAX_LINKS,
  REAPPLY_DAYS,
  type CreatorKind,
  type ApplicationPace,
  type MyApplication,
} from "@/lib/application-rules";
import type { CategoryId } from "@/lib/catalog";
import { useSiteData } from "./site-data";
import { cn, formatDay } from "@/lib/utils";
import { Field, input, primaryBtn, Segmented } from "./form-bits";

/**
 * Creator application (/creators/apply, Phase 3). Client spec §3: ek application = ek main type. Packs ke liye
 * categories bhi, kyunki pack permission category ke hisaab se milti hai. Login zaroori (Discord account se judti hai).
 * Page static hai: banda ka haal (waiting / rejected / owner) login ke baad server action se aata hai.
 * Server pe dobara check: db/queries/applications.ts. Owner /admin/applications mein decide karta hai.
 */
const kinds = Object.entries(applicationKinds) as [CreatorKind, (typeof applicationKinds)[CreatorKind]][];
const sampleHint: Record<CreatorKind, [string, string]> = {
  packs: ["A Mega or Google Drive link to one pack you cut. We check the quality, the cuts and the naming.", "https://mega.nz/folder/…"],
  music: ["A Mega or Google Drive link to a few tracks you'd upload.", "https://drive.google.com/…"],
  sfx: ["A Mega or Google Drive link to a few sounds you'd upload.", "https://drive.google.com/…"],
  "voice-line": ["A Mega or Google Drive link to a few voice lines you cut.", "https://drive.google.com/…"],
  picture: ["A Mega or Google Drive link to a few pictures you'd upload.", "https://drive.google.com/…"],
  overlay: ["A Mega or Google Drive link to a few overlays you'd upload.", "https://drive.google.com/…"],
  tutorial: ["A YouTube link to one of your editing tutorials.", "https://youtube.com/watch?v=…"],
};

export function CreatorApply() {
  const { categories } = useSiteData();
  const { data: session, isPending } = authClient.useSession();
  const userId = session?.user.id ?? null;
  // Kis user ka haal laaye the (logout / dusra account ho toh purana na dikhe). status undefined = abhi pata kar rahe hain
  const [mine, setMine] = useState<{ user: string; value: MyApplication | null } | null>(null);
  const [kind, setKind] = useState<CreatorKind | null>(null);
  const [cats, setCats] = useState<Set<CategoryId>>(new Set());
  const [links, setLinks] = useState<string[]>([""]);
  const [sample, setSample] = useState("");
  const [pace, setPace] = useState<ApplicationPace | "">("");
  const [about, setAbout] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let live = true;
    getMyApplication()
      .then((value) => live && setMine({ user: userId, value }))
      .catch(() => live && setMine({ user: userId, value: null }));
    return () => {
      live = false;
    };
  }, [userId]);
  const status = userId && mine?.user === userId ? mine.value : undefined;

  const toggleCat = (id: CategoryId) => {
    const next = new Set(cats);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setCats(next);
  };
  const work = links.filter(isUrl);
  const ready = !!session && status?.state === "open" && !!kind && (kind !== "packs" || cats.size > 0) && work.length > 0 && isUrl(sample) && !!pace && agree;

  async function submit() {
    if (!ready || busy || !kind || !pace) return;
    setBusy(true);
    setError(null);
    try {
      const r = await sendApplication({ kind, categories: kind === "packs" ? [...cats] : [], links: work, sample: sample.trim(), pace, about });
      if (r.ok) setSent(true);
      else setError(r.message);
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    }
    setBusy(false);
  }

  if (sent) {
    return (
      <StateCard icon={<Check className="size-6" strokeWidth={3} />} title="Application sent">
        The L4 team looks at your work and your sample. Come back to this page to see the answer.
        <Link href="/creators" className={cn(primaryBtn, "mt-6 h-10")}>
          Meet the creators <ArrowRight className="size-4" />
        </Link>
      </StateCard>
    );
  }
  if (status?.state === "owner") {
    return <StateCard icon={<Check className="size-6" strokeWidth={3} />} title="You're the owner">You can already upload everything from the admin panel.</StateCard>;
  }
  if (status?.state === "pending") {
    return (
      <StateCard icon={<Clock className="size-6" />} title="Your application is waiting" muted>
        You applied for {kindLabel(status.kind).toLowerCase()} on {formatDay(status.at)}. The L4 team checks your work, then your
        upload access shows up in your account. Come back here to see the answer.
      </StateCard>
    );
  }
  if (status?.state === "wait") {
    return (
      <StateCard icon={<X className="size-6" />} title="Not this time" muted>
        <span className="block">Your last application wasn&apos;t approved.</span>
        {status.reason && <span className="mt-3 block rounded-xl bg-white/[0.04] px-4 py-3 text-left text-white/75">“{status.reason}”</span>}
        <span className="mt-3 block">You can apply again on {formatDay(status.again)}.</span>
      </StateCard>
    );
  }

  const uploads = status?.state === "open" ? status.uploads : [];
  const hint = sampleHint[kind ?? "packs"];

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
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
        {uploads.length > 0 && (
          <p className="mt-3 rounded-xl bg-accent-400/[0.07] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-white/70">
            You can already upload: {uploads.join(", ")}. Apply below for something new.
          </p>
        )}
        {status?.state === "open" && status.rejected && (
          <p className="mt-3 text-[12px] leading-relaxed text-white/45">
            Your last application wasn&apos;t approved{status.rejected.reason ? `: “${status.rejected.reason.replace(/[.!?]$/, "")}”.` : "."} You can try again now.
          </p>
        )}
      </Block>

      {/* 2. Kya banate ho: ek hi type */}
      <Block n={2} title="What do you make?">
        <div role="radiogroup" aria-label="What you make" className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {kinds.map(([id, k]) => {
            const on = kind === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setKind(id)}
                className={cn("rounded-xl border p-3 text-left transition-colors", on ? "border-accent-400/60 bg-accent-400/[0.07]" : "border-white/[0.08] bg-white/[0.02] hover:border-white/20")}
              >
                <span className="flex items-center justify-between gap-2 text-[14px] font-semibold">
                  {k.label}
                  <span className={cn("grid size-4.5 shrink-0 place-items-center rounded-full ring-1", on ? "bg-accent-400 text-on-accent ring-accent-400" : "ring-white/25")}>{on && <Check className="size-3" strokeWidth={3} />}</span>
                </span>
                <span className="mt-0.5 block text-[12px] text-white/50">{k.text}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-[11.5px] text-white/40">Pick your main one. You can apply for more later.</p>
        {kind === "packs" && (
          <>
            <p className="mt-5 mb-2 text-[12.5px] font-medium text-white/75">Which categories?</p>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((c) => {
                const on = cats.has(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleCat(c.id)}
                    className={cn("h-9 rounded-lg px-3 text-[13px] transition-colors", on ? "bg-accent-400 font-semibold text-on-accent" : "bg-white/[0.04] text-white/70 ring-1 ring-white/[0.08] hover:text-white")}
                  >
                    {c.plural}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[11.5px] text-white/40">Upload access is given per category, so pick the ones you actually cut.</p>
          </>
        )}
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
                  maxLength={300}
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
          {links.length < MAX_LINKS && (
            <button type="button" onClick={() => setLinks([...links, ""])} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-[12.5px] text-white/55 hover:text-white">
              <Plus className="size-3.5" /> Add another link
            </button>
          )}
        </div>
        <Field label="A sample" hint={hint[0]} className="mt-3">
          <input value={sample} onChange={(e) => setSample(e.target.value)} maxLength={300} placeholder={hint[1]} className={cn(input, sample && !isUrl(sample) && "border-red-400/50")} />
        </Field>
      </Block>

      {/* 4. Kitna + thoda apne baare mein */}
      <Block n={4} title="A bit more">
        <Field label="How often can you upload?">
          <Segmented value={pace} options={Object.entries(applicationPaces) as [ApplicationPace, string][]} onChange={(v) => setPace(v as ApplicationPace)} />
        </Field>
        <Field label="About you" hint="Optional. Your editing style, your tools, anything we should know." className="mt-4">
          <textarea value={about} onChange={(e) => setAbout(e.target.value)} rows={3} maxLength={ABOUT_MAX} placeholder="I cut anime scenepacks in 4K, mostly JJK and Chainsaw Man…" className={cn(input, "h-auto resize-none py-3")} />
        </Field>
        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 size-4 accent-[var(--color-accent-400)]" />
          <span className="text-[12.5px] leading-relaxed text-white/60">
            I only upload what I made myself, in the original quality, with no watermarks, and I follow the{" "}
            <Link href="/terms" className="text-white underline decoration-white/30 underline-offset-2 hover:decoration-white">
              L4 terms
            </Link>
            .
          </span>
        </label>
      </Block>

      {error && (
        <p role="alert" className="rounded-xl bg-rose-400/10 px-4 py-3 text-[13px] leading-relaxed text-rose-200">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button type="submit" disabled={!ready || busy} className={cn(primaryBtn, "h-12 px-6 text-[14.5px]")}>
          {busy ? "Sending…" : "Send application"} <ArrowRight className="size-4" />
        </button>
        <p className="text-[12px] text-white/40">
          {!session ? "Log in with Discord to send it." : status === undefined ? "Checking your account…" : ready ? "All set." : "Fill in the steps above to send it."}
        </p>
      </div>
      <p className="text-[11.5px] text-white/35">Not approved? You can apply again after {REAPPLY_DAYS} days.</p>
    </form>
  );
}

function StateCard({ icon, title, muted = false, children }: { icon: React.ReactNode; title: string; muted?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-white/10 bg-[#0c0d0e]/90 px-6 py-14 text-center">
      <span className={cn("grid size-14 place-items-center rounded-full", muted ? "bg-white/[0.07] text-white/80" : "bg-accent-400 text-on-accent")}>{icon}</span>
      <h2 className="mt-5 font-display text-[1.5rem] font-bold tracking-[-0.02em]">{title}</h2>
      <div className="mt-1.5 flex max-w-md flex-col items-center text-[13.5px] leading-relaxed text-white/55">{children}</div>
    </div>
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
