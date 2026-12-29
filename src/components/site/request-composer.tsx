"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, CornerDownLeft, LoaderCircle, MessageSquarePlus, Search } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { DiscordIcon } from "@/components/ui/brand-icons";
import type { RequestListItem } from "@/db/queries/requests";
import { authClient, signInWithDiscord } from "@/lib/auth-client";
import type { CategoryId, CharacterEntry } from "@/lib/catalog";
import { REQUEST_DETAILS_MAX, REQUEST_SOURCE_MAX, REQUEST_TITLE_MAX, requestKinds, type RequestKind } from "@/lib/request-rules";
import { filterText } from "@/lib/text-match";
import { cn, formatCount, countOf } from "@/lib/utils";
import { useSearchIndex } from "./search-index";
import { useSiteData } from "./site-data";
import { KitChip } from "./kit";
import { Portrait } from "./pack-bits";

type Kind = RequestKind;
const kinds = requestKinds;
// Login ke liye Discord pe gaye toh likha hua wapas aaye
const DRAFT_KEY = "l4-request-draft";
type Draft = { query: string; title: string; category: CategoryId | null; kind: Kind; note: string };


/**
 * Request composer (naya flow, 12 Dec; editpacks wale form + board se alag):
 * 1. "Who do you need?" likho → turant dikhta hai ki woh L4 pe pehle se hai, ya kisi ne already
 *    maanga hai (+1 karo). Isse duplicate requests kam hoti hain.
 * 2. Nahi mila → card khulta hai: title, category, pack type, note.
 * 3. Bhej diya → queue mein (/api/requests, Discord login; same request ho toh +1 lagta hai).
 */
export function RequestComposer({
  requests,
  onPlusOne,
  onAdded,
}: {
  requests: RequestListItem[];
  onPlusOne: (id: number) => void;
  onAdded: (item: RequestListItem, merged: boolean) => void;
}) {
  const prefill = useSearchParams().get("q") ?? "";
  const [query, setQuery] = useState(prefill);
  const [step, setStep] = useState<"find" | "details" | "sent">("find");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<CategoryId | null>(null);
  const [kind, setKind] = useState<Kind>("either");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [merged, setMerged] = useState(false);
  const { data: session } = authClient.useSession();

  // Login se wapas aaye: draft bharo, details card khula
  useEffect(() => {
    let d: Draft | null = null;
    try {
      d = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? "null") as Draft | null;
      sessionStorage.removeItem(DRAFT_KEY);
    } catch {}
    if (!d?.query) return;
    const restore = d;
    queueMicrotask(() => {
      setQuery(restore.query);
      setTitle(restore.title);
      setCategory(restore.category);
      setKind(restore.kind);
      setNote(restore.note);
      setStep("details");
    });
  }, []);

  const send = async () => {
    if (!title.trim() || busy) return;
    if (!session) {
      try {
        sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ query, title, category, kind, note } satisfies Draft));
      } catch {}
      return signInWithDiscord();
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "add", title: query, source: title, category, kind, details: note }),
      });
      const body = (await res.json()) as { ok: boolean; id?: number; merged?: boolean; votes?: number; message?: string };
      if (!body.ok || !body.id) throw new Error(body.message);
      const label = categories.find((c) => c.id === category)?.label ?? null;
      const known = requests.find((r) => r.id === body.id);
      onAdded(
        known
          ? { ...known, votes: body.votes ?? known.votes }
          : { id: body.id, title: query.trim(), source_name: title.trim(), category_label: label, kind, votes: body.votes ?? 1, status: "open", priority: 0, pack_id: null, month: 1, ago: "just now" },
        !!body.merged,
      );
      setMerged(!!body.merged);
      setStep("sent");
    } catch (e) {
      setError((e as Error).message || "Couldn't send it. Check your connection and try again.");
    }
    setBusy(false);
  };
  const { categories } = useSiteData();
  // "Already on L4" ke liye site ka search index (likhna shuru karte hi aata hai)
  const index = useSearchIndex(query !== "" || step === "details");
  const sources = index?.titles ?? [];

  const q = query.trim().toLowerCase();
  const onSite = q.length >= 2 && index ? dedupe(filterText(index.characters, q, (c) => c.name)).slice(0, 4) : [];
  // Poore title ka naam likha ("captn america"): woh bhi pehle se L4 pe hai
  const onSiteTitles = q.length >= 2 && index ? filterText(index.titles, q, (s) => s.title).slice(0, onSite.length ? 2 : 4) : [];
  const asked = q.length >= 2 ? filterText(requests.filter((r) => r.status !== "done"), q, (r) => `${r.title} ${r.source_name}`).slice(0, 3) : [];

  const goDetails = () => {
    if (!query.trim()) return;
    // Title ka andaza: query kisi title se mile toh wahi
    const guess = sources.find((s) => s.title.toLowerCase() === q);
    if (guess && !title) {
      setTitle(guess.title);
      setCategory(guess.category);
    }
    setStep("details");
  };

  const reset = () => {
    setQuery("");
    setTitle("");
    setCategory(null);
    setKind("either");
    setNote("");
    setError(null);
    setMerged(false);
    setStep("find");
  };

  return (
    <div className="cfh-in mx-auto max-w-3xl [animation-delay:80ms]">
      {step === "find" && (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              goDetails();
            }}
            className="cf-search flex h-14 items-center gap-3 rounded-2xl border border-white/12 bg-[#111213] pr-2 pl-5 transition-shadow sm:h-16"
          >
            <Search className="size-5 shrink-0 text-accent-300" />
            <label htmlFor="req-who" className="sr-only">Who do you need?</label>
            <input
              id="req-who"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Who do you need? e.g. Toji Fushiguro"
              maxLength={REQUEST_TITLE_MAX}
              autoComplete="off"
              className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-white outline-none placeholder:text-white/35 sm:text-[17px]"
            />
            <button
              disabled={!query.trim()}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-accent-400 px-3.5 text-[13px] font-semibold text-on-accent transition-opacity disabled:opacity-40 sm:h-11 sm:px-4"
            >
              <span className="max-sm:hidden">Request</span> <ArrowRight className="size-4" />
            </button>
          </form>

          {(onSite.length > 0 || onSiteTitles.length > 0 || asked.length > 0) && (
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(onSite.length > 0 || onSiteTitles.length > 0) && (
                <Box title="Already on L4" hint="Open the packs">
                  {onSite.map((c) => (
                    <Link key={c.key} href={c.href} className="group flex items-center gap-3 rounded-xl p-1.5 hover:bg-white/[0.045]">
                      <Portrait name={c.name} image={c.portrait ? c.image : null} className="size-9 text-[12px]" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-semibold text-white">{c.name}</span>
                        <span className="block truncate text-[11.5px] text-white/45">{c.sourceTitle} · {countOf(c.packs, "pack")}</span>
                      </span>
                      <ArrowUpRight className="size-4 text-white/30 transition-colors group-hover:text-accent-300" />
                    </Link>
                  ))}
                  {onSiteTitles.map((s) => (
                    <Link key={s.slug} href={`/source/${s.slug}`} className="group flex items-center gap-3 rounded-xl p-1.5 hover:bg-white/[0.045]">
                      <Portrait name={s.title} image={s.poster} className="size-9 text-[12px]" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-semibold text-white">{s.title}</span>
                        <span className="block truncate text-[11.5px] text-white/45">Title · {countOf(s.packs, "pack")}</span>
                      </span>
                      <ArrowUpRight className="size-4 text-white/30 transition-colors group-hover:text-accent-300" />
                    </Link>
                  ))}
                </Box>
              )}
              {asked.length > 0 && (
                <Box title="Already requested" hint="+1 it instead">
                  {asked.map((r) => (
                    <div key={r.id} className="flex items-center gap-3 rounded-xl p-1.5">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-semibold text-white">{r.title}</span>
                        <span className="block truncate text-[11.5px] text-white/45">
                          {r.source_name} · {r.status === "in-progress" ? "Cutting now" : `${formatCount(r.votes)} votes`}
                        </span>
                      </span>
                      {r.status === "open" && (
                        <button
                          type="button"
                          onClick={() => onPlusOne(r.id)}
                          className="h-8 shrink-0 rounded-lg bg-white/[0.05] px-3 font-mono text-[11.5px] text-white/80 ring-1 ring-white/[0.08] hover:bg-accent-400 hover:text-on-accent"
                        >
                          +1
                        </button>
                      )}
                    </div>
                  ))}
                </Box>
              )}
            </div>
          )}
          {q.length >= 2 && (
            <p className="mt-3 flex items-center justify-center gap-1.5 text-[12.5px] text-white/45">
              Not the one? Press <CornerDownLeft className="size-3.5" /> to request “{query.trim()}”
            </p>
          )}
        </>
      )}

      {step === "details" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
          className="cfs-swap rounded-3xl border border-white/10 bg-[#0e0f10] p-5 shadow-[0_30px_60px_-30px_rgb(0_0_0/0.9)] sm:p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-[10.5px] tracking-[0.14em] text-accent-300 uppercase">New request</p>
              <p className="mt-1.5 truncate font-display text-[1.5rem] leading-tight font-bold tracking-[-0.025em]">{query.trim()}</p>
            </div>
            <button type="button" onClick={() => setStep("find")} className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2.5 text-[12.5px] text-white/55 hover:bg-white/[0.05] hover:text-white">
              <ArrowLeft className="size-3.5" /> Edit
            </button>
          </div>

          <div className="mt-6 space-y-5">
            <Row label="From which title?" required>
              <input
                list="req-titles"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  const s = sources.find((x) => x.title.toLowerCase() === e.target.value.trim().toLowerCase());
                  if (s) setCategory(s.category);
                }}
                placeholder="e.g. Jujutsu Kaisen"
                maxLength={REQUEST_SOURCE_MAX}
                required
                autoFocus
                className="h-11 w-full rounded-xl bg-white/[0.04] px-4 text-[14px] text-white ring-1 ring-white/[0.08] outline-none placeholder:text-white/30 focus:ring-accent-400/50 [&::-webkit-calendar-picker-indicator]:hidden"
              />
              {/* upar: Chrome ka white datalist arrow hidden, suggestions typing pe aate hain */}
              <datalist id="req-titles">
                {sources.map((s) => (
                  <option key={s.slug} value={s.title} />
                ))}
              </datalist>
            </Row>
            <Row label="Category">
              <div className="cfs-chips no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1">
                {categories.map((c) => (
                  <KitChip key={c.id} on={category === c.id} onClick={() => setCategory(c.id)} label={c.plural} />
                ))}
              </div>
            </Row>
            <Row label="What kind of pack?">
              <div role="radiogroup" className="inline-flex h-9 items-center rounded-xl bg-white/[0.04] p-1 ring-1 ring-white/[0.06]">
                {kinds.map(([k, l]) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={kind === k}
                    onClick={() => setKind(k)}
                    className={cn("h-full rounded-lg px-3 text-[12.5px] transition-colors", kind === k ? "bg-accent-400 font-semibold text-on-accent" : "text-white/60 hover:text-white")}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </Row>
            <Row label="Anything specific?" hint="Optional: a season, a fight, a reference link">
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                maxLength={REQUEST_DETAILS_MAX}
                placeholder="e.g. Hidden Inventory arc, the fight with Gojo"
                className="w-full resize-none rounded-xl bg-white/[0.04] px-4 py-3 text-[14px] text-white ring-1 ring-white/[0.08] outline-none placeholder:text-white/30 focus:ring-accent-400/50"
              />
            </Row>
          </div>

          {error && (
            <p role="alert" className="mt-5 rounded-xl bg-rose-400/10 px-3.5 py-2.5 text-[13px] text-rose-200">
              {error}
            </p>
          )}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-5">
            <p className="text-[12.5px] text-white/45">
              {session ? "Requests are free. You can send 5 a day." : "Log in with Discord to send it. One click, we only get your name and avatar."}
            </p>
            {session ? (
              <button
                disabled={!title.trim() || busy}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent-400 px-5 text-[14px] font-semibold text-on-accent transition-opacity disabled:opacity-40"
              >
                {busy ? <LoaderCircle className="size-4 animate-spin" /> : <MessageSquarePlus className="size-4" />} {busy ? "Sending…" : "Send request"}
              </button>
            ) : (
              <button
                disabled={!title.trim()}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#5865f2] px-5 text-[14px] font-semibold text-white transition-opacity hover:bg-[#4752c4] disabled:opacity-40"
              >
                <DiscordIcon className="size-4" /> Log in and send
              </button>
            )}
          </div>
        </form>
      )}

      {step === "sent" && (
        <div role="status" className="cfs-swap rounded-3xl border border-accent-400/25 bg-[linear-gradient(160deg,rgb(195_239_46/0.08),transparent_70%)] p-6 text-center sm:p-8">
          <span className="mx-auto grid size-12 place-items-center rounded-full bg-accent-400 text-on-accent">
            <Check className="size-6" />
          </span>
          <p className="mt-4 font-display text-[1.5rem] font-bold tracking-[-0.025em]">
            {merged ? `Someone already asked for “${query.trim()}”` : `“${query.trim()}” is in the queue`}
          </p>
          <p className="mx-auto mt-2 max-w-md text-[14px] text-white/60">
            {merged
              ? "We added your +1 to that request instead. The more +1s, the sooner it gets cut."
              : `${title.trim()} · ${kind === "either" ? "any pack type" : kinds.find(([k]) => k === kind)?.[1]}. It moves to “Cutting now” once we start on it. The more +1s, the sooner.`}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={reset} className="inline-flex h-10 items-center rounded-xl border border-white/12 px-4 text-[13px] text-white/80 hover:border-white/25 hover:text-white">
              Request another
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Same naam + title ek hi baar (anime + manga) */
function dedupe(list: CharacterEntry[]) {
  return list.filter((c, i) => list.findIndex((o) => o.name === c.name && o.sourceTitle === c.sourceTitle) === i);
}

function Box({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="cfs-swap rounded-2xl border border-white/[0.07] bg-[#0c0d0e]/90 p-1.5">
      <p className="flex items-center justify-between px-2 pt-1.5 pb-1 font-mono text-[10.5px] tracking-[0.12em] text-white/45 uppercase">
        {title} <span className="tracking-normal normal-case text-white/35">{hint}</span>
      </p>
      {children}
    </div>
  );
}

function Row({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-[13px] font-medium text-white/85">
        <span className="shrink-0">
          {label}
          {required && <span className="ml-0.5 text-accent-300">*</span>}
        </span>
        {hint && <span className="text-[11.5px] font-normal text-white/35">{hint}</span>}
      </p>
      {children}
    </div>
  );
}
