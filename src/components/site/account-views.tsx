"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { ArrowRight, Check, Download, Gem, LogOut, Trash2, Upload } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { DiscordIcon } from "@/components/ui/brand-icons";
import { UserAvatar } from "@/components/layout/user-menu";
import { authClient, setWantsDiscordJoin, signInWithDiscord, wantsDiscordJoin } from "@/lib/auth-client";
import { ageLabel, hoursSince, type DownloadEntry } from "@/lib/account-data";
import { useSiteData } from "./site-data";
import { useAccountData, useMeterView } from "./downloads-client";
import { PerfToggle } from "./perf-mode";
import { meterBars, packNumbers, perPeriod, resetIn, resetText, thisPeriod } from "@/lib/download-rules";
import { packTypes, type PackType } from "@/lib/catalog";

import { cn, countOf, formatGb } from "@/lib/utils";
import { canUpload, firstUpload, useAccount } from "./account-shell";
import { PackTicket } from "./cf";
import { KitChip } from "./kit";
import { rowTitle } from "./pack-bits";
import { PatreonPanel, PatreonResult, usePremiumState } from "./premium-join";
import { TeamJoinCard } from "./team-join";
import { ToolbarSearch } from "./toolbar";

/**
 * Account pages ke andar ka content (12 Dec, client point 12). History / saved: lib/account-data.ts.
 */

/* ---------------- Shared ---------------- */

function Panel({ title, text, action, className, children }: { title: string; text?: string; action?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section className={cn("rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 sm:p-6", className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-semibold">{title}</h2>
          {text && <p className="mt-1 text-[12.5px] text-white/45">{text}</p>}
        </div>
        {action}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function PageTitle({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="font-display text-[1.5rem] font-bold tracking-[-0.025em]">{title}</h2>
        <p className="mt-1 text-[13px] text-white/50">{text}</p>
      </div>
      {action}
    </div>
  );
}

const SmallLink = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link href={href} className="group/sl inline-flex items-center gap-1 text-[12.5px] text-white/55 hover:text-white">
    {children}
    <ArrowRight className="size-3.5 transition-transform group-hover/sl:translate-x-0.5" />
  </Link>
);

const kindLabel = (e: DownloadEntry) =>
  e.kind === "video" ? "Video" : e.kind === "full-zip" ? "Full ZIP" : e.kind === "link" ? "Link" : e.kind === "kit" ? e.kit!.kind : countOf(e.clips!.length, "clip");

/** Ek download: pack (thumbnail + Again), kit file (uske page ka link), ya hata diya gaya pack */
function HistoryRow({ e }: { e: DownloadEntry }) {
  const meta = (
    <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[10.5px] text-white/45">
      <span className={cn("rounded px-1.5 py-0.5", e.kind === "clips" ? "bg-accent-400/12 text-accent-300" : "bg-white/[0.06] text-white/65")}>{kindLabel(e)}</span>
      {e.clips && <span className="hidden sm:inline">#{e.clips.slice(0, 12).map((n) => String(n).padStart(2, "0")).join(", ")}{e.clips.length > 12 ? "…" : ""}</span>}
      {e.pack && e.kind !== "clips" && <span>{formatGb(e.pack.sizeGb)}</span>}
      <span suppressHydrationWarning>{ageLabel(hoursSince(e.at))}</span>
    </p>
  );
  if (!e.pack) {
    return (
      <li className="flex items-center gap-3.5 py-3">
        <span className="grid aspect-video w-24 shrink-0 place-items-center rounded-lg bg-white/[0.04] text-white/35 sm:w-28">
          <Download className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          {e.kit && !e.removed ? (
            <Link href={e.kit.href} prefetch={false} className="block truncate text-[14px] font-medium text-white hover:text-accent-200">
              {e.kit.title}
            </Link>
          ) : (
            <p className="truncate text-[14px] text-white/55">{e.kit ? e.kit.title : "A pack that was removed"}</p>
          )}
          {meta}
        </div>
      </li>
    );
  }
  const again = `/download/${e.pack.id}${e.clips ? `?clips=${packNumbers(e.clips)}` : ""}`;
  return (
    <li className="flex items-center gap-3.5 py-3">
      <Link href={`/pack/${e.pack.id}`} prefetch={false} className="img-skeleton relative aspect-video w-24 shrink-0 overflow-hidden rounded-lg bg-ink-800 sm:w-28" suppressHydrationWarning>
        <Image src={e.pack.thumb} alt="" fill sizes="160px" className="object-cover" />
      </Link>
      <div className="min-w-0 flex-1">
        <Link href={`/pack/${e.pack.id}`} prefetch={false} className="block truncate text-[14px] font-medium text-white hover:text-accent-200">
          {e.pack.character} · {rowTitle(e.pack)}
        </Link>
        <p className="truncate text-[12px] text-white/45">{e.pack.sourceTitle}</p>
        {meta}
      </div>
      <Link
        href={again}
        prefetch={false}
        title="Downloading again counts as a new download"
        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-white/10 px-3 text-[12.5px] text-white/75 transition-colors hover:border-accent-400/50 hover:text-white"
      >
        <Download className="size-3.5" />
        <span className="hidden sm:inline">Again</span>
      </Link>
    </li>
  );
}

const Loading = () => <div className="h-24 animate-pulse rounded-xl bg-white/[0.03]" />;

/* ---------------- Profile (overview) ---------------- */

export function ProfileView() {
  const user = useAccount();
  const data = useAccountData(true);
  const history = data?.history ?? [];
  const saved = data?.saved ?? [];
  const m = useMeterView(true);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {m.unlimited ? (
          <Stat label="Downloads" value="Unlimited" note={m.owner ? "Owner account" : "Premium"} />
        ) : (
          <Stat label={`Free downloads left ${thisPeriod[m.period]}`} value={`${m.left ?? "…"} of ${m.limit}`} note={resetText[m.period].replace(" IST", "")} />
        )}
        <Stat label="Downloads, last 30 days" value={data ? String(history.length) : "…"} note={`${history.filter((e) => e.pack).length} packs · ${history.filter((e) => e.kind === "kit").length} kit files`} />
        <Stat label="Saved packs" value={data ? String(saved.length) : "…"} note="Tap the heart on any pack" />
      </div>

      <Panel title="Recent downloads" action={<SmallLink href="/account/downloads">All downloads</SmallLink>}>
        {!data ? (
          <Loading />
        ) : history.length > 0 ? (
          <ul className="-my-3 divide-y divide-white/[0.06]">
            {history.slice(0, 4).map((e) => (
              <HistoryRow key={e.id} e={e} />
            ))}
          </ul>
        ) : (
          <p className="text-[13px] text-white/50">No downloads yet. Everything you download shows up here.</p>
        )}
      </Panel>

      <Panel title="Saved packs" text="Packs you saved for later.">
        {!data ? (
          <Loading />
        ) : saved.length > 0 ? (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-3">
            {saved.slice(0, 6).map((p) => (
              <li key={p.id}>
                <PackTicket p={p} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[13px] text-white/50">Nothing saved yet.</p>
        )}
      </Panel>

      {canUpload(user) && (
        <Panel title="Your uploads" text="Packs you uploaded and how they are doing." action={<SmallLink href="/account/uploads">My uploads</SmallLink>}>
          <p className="text-[13px] text-white/55">You have upload access. Manage your packs from My uploads.</p>
        </Panel>
      )}
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
      <p className="text-[12px] text-white/50">{label}</p>
      <p className="mt-2 font-display text-[1.6rem] leading-none font-bold">{value}</p>
      <p className="mt-2 font-mono text-[10.5px] text-white/35">{note}</p>
    </div>
  );
}

/* ---------------- Download history ---------------- */

export function DownloadsView() {
  const data = useAccountData(true);
  const all = data?.history ?? [];
  const [query, setQuery] = useState("");
  const [type, setType] = useState<"all" | PackType | "kit">("all");

  const q = query.trim().toLowerCase();
  const list = all.filter(
    (e) =>
      (type === "all" || (type === "kit" ? e.kind === "kit" : e.pack?.type === type)) &&
      (!q || [e.pack?.character, e.pack?.sourceTitle, e.kit?.title].some((t) => t?.toLowerCase().includes(q))),
  );
  const groups = useMemo(() => {
    const out: { label: string; items: DownloadEntry[] }[] = [];
    for (const e of list) {
      const h = hoursSince(e.at);
      const label = h < 24 ? "Today" : h < 48 ? "Yesterday" : h < 24 * 7 ? "This week" : "Earlier";
      const g = out.find((x) => x.label === label);
      if (g) g.items.push(e);
      else out.push({ label, items: [e] });
    }
    return out;
  }, [list]);

  return (
    <div>
      <PageTitle title="Download history" text="Everything you downloaded in the last 30 days. One request counts as one download, however many clips it had." />
      <div className="@container rounded-2xl border border-white/[0.07] bg-[#0c0d0e]/[0.97] p-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <ToolbarSearch value={query} onChange={setQuery} placeholder="Search your downloads…" className="basis-full @min-[560px]:basis-auto" />
          <div className="cfs-chips no-scrollbar flex items-center gap-1 overflow-x-auto">
            <KitChip on={type === "all"} onClick={() => setType("all")} label="All" count={all.length} />
            {packTypes.map(([t, label]) => (
              <KitChip key={t} on={type === t} onClick={() => setType(t)} label={label} />
            ))}
            <KitChip on={type === "kit"} onClick={() => setType("kit")} label="Creator Kit" />
          </div>
        </div>
      </div>

      {!data ? (
        <div className="mt-6">
          <Loading />
        </div>
      ) : groups.length > 0 ? (
        <div className="mt-6 space-y-7">
          {groups.map((g) => (
            <section key={g.label}>
              <h3 className="eyebrow text-[10.5px] text-white/40">
                {g.label} <span className="text-white/25">· {g.items.length}</span>
              </h3>
              <ul className="mt-1 divide-y divide-white/[0.06]">
                {g.items.map((e) => (
                  <HistoryRow key={e.id} e={e} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <p className="mt-6 rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center text-[14px] text-white/50">
          {all.length === 0 ? "No downloads yet. Find a pack and it shows up here." : `Nothing matches “${query.trim()}”.`}
        </p>
      )}
      <p className="mt-8 text-[12px] text-white/35">Download links expire after 30 minutes. “Again” opens a fresh download and counts as a new one.</p>
    </div>
  );
}

/* ---------------- My uploads ---------------- */

export function UploadsView() {
  const user = useAccount();

  if (!canUpload(user)) {
    return (
      <div>
        <PageTitle title="My uploads" text="Packs and resources you shared on L4." />
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/12 px-6 py-14 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-white/[0.05] text-white/60">
            <Upload className="size-5" />
          </span>
          <h3 className="mt-5 text-[17px] font-semibold">Uploads are for approved creators</h3>
          <p className="mt-1.5 max-w-sm text-[13.5px] leading-relaxed text-white/50">
            Cut clean packs? Apply as a creator. Once L4 approves you, your uploads and their downloads show up here.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link href="/creators/apply" className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent-400 px-4 text-[13.5px] font-semibold text-on-accent">
              Apply as a creator <ArrowRight className="size-4" />
            </Link>
            <Link href="/support" className="inline-flex h-10 items-center rounded-xl border border-white/10 px-4 text-[13.5px] text-white/75 hover:border-white/25 hover:text-white">
              Creator checklist
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const upload = firstUpload(user);
  return (
    <div>
      <PageTitle title="My uploads" text="Packs and resources you shared on L4." />
      <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 sm:p-6">
        <h3 className="text-[16px] font-semibold">Your uploads live in the L4 panel</h3>
        <p className="mt-1 max-w-lg text-[13.5px] leading-relaxed text-white/55">See what is waiting, approved or rejected, fix an upload, or add a new one.</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href="/admin/uploads" prefetch={false} className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent-400 px-4 text-[13.5px] font-semibold text-on-accent transition-colors hover:bg-accent-300">
            Open my uploads <ArrowRight className="size-4" />
          </Link>
          {upload && (
            <Link href={upload} prefetch={false} className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/10 px-4 text-[13.5px] text-white/80 transition-colors hover:border-white/25 hover:text-white">
              <Upload className="size-4" /> Upload
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Subscription ---------------- */

export function SubscriptionView() {
  const { downloads: { countdownSeconds, gatewayEnabled }, premium: plan } = useSiteData();
  const m = useMeterView(true);
  const [state, setState] = usePremiumState(true);
  const premium = m.premium || Boolean(state?.premium);
  const freeLimit = m.limit;
  const freePeriod = m.period;
  const left = m.left ?? 0;

  return (
    <div className="space-y-5">
      <PageTitle title="Subscription" text="Your plan, your limits and your Patreon." />
      <PatreonResult />
      <div className={cn("grid gap-4", !m.owner && !premium && "xl:grid-cols-2")}>
        {m.owner || premium ? (
          <Panel title={m.owner ? "Current plan: Owner" : "Current plan: L4 Premium"} text={m.owner ? "As the owner you have no limit and no wait." : "Thanks for supporting L4Packs."}>
            <ul className="space-y-2">
              {(m.owner ? ["Unlimited downloads", "No sponsor page, no countdown"] : plan.benefits).map((t) => (
                <li key={t} className="flex items-center gap-2.5 text-[13px] text-white/85">
                  <Check className="size-4 shrink-0 text-accent-300" />
                  {t}
                </li>
              ))}
            </ul>
          </Panel>
        ) : (
          <Panel title="Current plan: Free" text="Everything you need to start editing.">
            <div className="flex gap-1" aria-hidden>
              {meterBars(freeLimit, left).map((on, i) => (
                <span key={i} className={cn("h-2 flex-1 rounded-full", on ? "bg-accent-400" : "bg-white/10")} />
              ))}
            </div>
            <p className="mt-2 font-mono text-[11px] text-white/55">
              {m.left ?? "…"} of {freeLimit} free downloads left {thisPeriod[freePeriod]}{m.resetAt && m.left === 0 ? ` · refills ${resetIn(freePeriod)}` : ""}
            </p>
            <ul className="mt-5 space-y-2">
              {["Browse, search and previews", `${freeLimit} downloads ${perPeriod[freePeriod]}`, gatewayEnabled ? `Short sponsor page (up to ${countdownSeconds}s)` : "No wait before the file", "Download history"].map((t) => (
                <li key={t} className="flex items-center gap-2.5 text-[13px] text-white/70">
                  <Check className="size-4 text-white/45" />
                  {t}
                </li>
              ))}
            </ul>
          </Panel>
        )}

        {!premium && !m.owner && (
          <section className="cfm-premium-card relative overflow-hidden rounded-2xl p-5 sm:p-6">
            <span aria-hidden className="pointer-events-none absolute -top-16 -right-12 size-48 rounded-full bg-accent-400/15 blur-3xl" />
            <p className="eyebrow flex items-center gap-1.5 text-[10.5px] text-accent-300">
              <Gem className="size-3.5" /> L4 Premium{!plan.join && " · launching soon"}
            </p>
            <h2 className="mt-2 text-[18px] font-semibold">Unlimited, no wait</h2>
            <p className="mt-1 text-[13px] text-white/60">
              {plan.usd} a {plan.period}, {plan.inr} in India
            </p>
            <ul className="mt-4 space-y-2">
              {["Unlimited downloads", "No sponsor page, no countdown", "Direct downloads"].map((t) => (
                <li key={t} className="flex items-center gap-2.5 text-[13px] text-white/85">
                  <Check className="size-4 text-accent-300" />
                  {t}
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-wrap gap-2">
              <Link href="/premium" className="inline-flex h-10 items-center rounded-xl border border-white/10 px-4 text-[13px] text-white/75 hover:border-white/25 hover:text-white">
                What&apos;s included
              </Link>
            </div>
          </section>
        )}
      </div>

      {!m.owner && (
        <Panel title="Patreon" text="You pay for Premium on Patreon. Receipts and your card live there too.">
          <PatreonPanel state={state} onChange={setState} />
        </Panel>
      )}
    </div>
  );
}

/* ---------------- Settings ---------------- */

/**
 * Discord D2: L4Packs server. "Join now" = Discord se ek aur login, is baar "Join servers for you" ke saath; wapas aate hi
 * bot server mein jod deta hai, roles ke saath (auth.ts → discord/sync.ts). Tick = agle login pe bhi join maango ya nahi.
 */
function DiscordServer() {
  const [auto, setAuto] = useState(wantsDiscordJoin); // page session aane ke baad browser mein hi banta hai (SSR nahi)
  const [busy, setBusy] = useState(false);
  return (
    <div className="mt-3 rounded-xl border border-white/[0.07] bg-black/20 px-4 pt-3.5 pb-1">
      <Toggle
        on={auto}
        onChange={() => {
          setAuto(!auto);
          setWantsDiscordJoin(!auto);
        }}
        title="Join the L4Packs Discord when I log in"
        text="You get the Member role (and Creator if you upload). Leave the server any time in Discord."
      />
      <div className="flex flex-wrap items-center gap-3 border-t border-white/[0.06] py-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            signInWithDiscord("/account/settings", { join: true }).catch(() => setBusy(false));
          }}
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#5865f2] px-3.5 text-[13px] font-semibold text-white transition-opacity disabled:opacity-60"
        >
          <DiscordIcon className="size-3.5" />
          {busy ? "Opening Discord…" : "Join the server now"}
        </button>
        <span className="text-[12px] text-white/45">Discord asks you once, then you&apos;re in.</span>
      </div>
    </div>
  );
}

/** Bot ke DM (D4): request cut / up / rejected, creator application ka faisla. Asli setting server pe */
function DiscordDms() {
  const [on, setOn] = useState<boolean | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let live = true;
    fetch("/api/account/discord")
      .then((r) => r.json() as Promise<{ ok: boolean; dms?: boolean }>)
      .then((d) => live && setOn(d.dms ?? true))
      .catch(() => live && setOn(true));
    return () => {
      live = false;
    };
  }, []);
  const flip = async () => {
    if (on === null) return;
    const next = !on;
    setOn(next);
    setError(false);
    const res = await fetch("/api/account/discord", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ dms: next }) }).catch(() => null);
    if (!res?.ok) {
      setOn(!next);
      setError(true);
    }
  };
  return (
    <div>
      <Toggle
        on={on ?? true}
        onChange={flip}
        title="Discord DMs about my requests and applications"
        text="The L4 bot tells you when a pack you requested or +1'd is being cut or is up, and when your application is decided."
      />
      {error && <p className="pb-2 text-[12px] text-rose-300">Couldn&apos;t save that. Try again in a moment.</p>}
    </div>
  );
}

/** Creator ka naam jo uploads ke saath dikhta hai (client, 29 Dec). Jinhe upload ka haq nahi unhe yeh box dikhta hi nahi */
function PublicName() {
  const [saved, setSaved] = useState<{ name: string; discord: string } | null>(null);
  const [name, setName] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    fetch("/api/account/discord")
      .then((r) => r.json() as Promise<{ publicName?: { name: string; discord: string } | null }>)
      .then((d) => {
        if (!live || !d.publicName) return;
        setSaved(d.publicName);
        setName(d.publicName.name);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  if (!saved) return null;
  const save = async () => {
    setState("busy");
    setError(null);
    const r = await fetch("/api/account/discord", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ publicName: name }) })
      .then((x) => x.json() as Promise<{ ok: boolean; message?: string; publicName?: string }>)
      .catch(() => ({ ok: false, message: "Couldn't save that. Try again in a moment.", publicName: undefined }));
    if (r.ok) {
      setName(r.publicName ?? "");
      setSaved({ ...saved, name: r.publicName ?? "" });
      setState("done");
    } else {
      setError(r.message ?? "Couldn't save that. Try again in a moment.");
      setState("idle");
    }
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      className="mt-5 border-t border-white/[0.06] pt-5"
    >
      <label htmlFor="public-name" className="text-[13.5px] font-medium">
        Public name
      </label>
      <p className="mt-0.5 mb-2.5 text-[12.5px] leading-relaxed text-white/50">Shown as the credit on your packs and files, also on the ones already up. Your Discord account stays linked. Leave it empty to use your Discord name.</p>
      <div className="flex max-w-md gap-2">
        <input
          id="public-name"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setState("idle");
            setError(null);
          }}
          maxLength={30}
          placeholder={saved.discord}
          autoComplete="off"
          className="h-11 min-w-0 flex-1 rounded-xl border border-white/10 bg-black/20 px-3.5 text-[14px] outline-none placeholder:text-white/35 focus:border-accent-400/60"
        />
        <button type="submit" disabled={state === "busy" || name.trim() === saved.name} className="h-11 shrink-0 rounded-xl bg-accent-400 px-4 text-[13.5px] font-semibold text-on-accent transition-opacity disabled:opacity-40">
          {state === "busy" ? "Saving…" : "Save"}
        </button>
      </div>
      <p role="status" className={cn("mt-2 min-h-5 text-[12.5px]", error ? "text-rose-300" : "text-accent-300")}>
        {error ?? (state === "done" ? "Saved. The site updates in a few minutes." : "")}
      </p>
    </form>
  );
}

export function SettingsView() {
  const user = useAccount();
  const joinOffered = useSiteData().discordJoin;
  const [signingOut, setSigningOut] = useState(false);

  return (
    <div className="space-y-5">
      <PageTitle title="Settings" text="Your profile, notifications and account." />

      <Panel title="Profile" text="Your name and picture come from Discord. Change them there and log in again to update.">
        <div className="flex items-center gap-4">
          <UserAvatar user={user} className="size-14 text-[20px]" />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold">{user.name}</p>
            <p className="truncate font-mono text-[11.5px] text-white/45">{user.email}</p>
          </div>
        </div>
        {canUpload(user) && <PublicName />}
      </Panel>

      <Panel title="This device">
        <PerfToggle />
      </Panel>

      <Panel title="Connected account">
        <div className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-black/20 px-4 py-3">
          <span className="grid size-9 place-items-center rounded-lg bg-[#5865f2] text-white">
            <DiscordIcon className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-medium">Discord</p>
            <p className="truncate text-[12px] text-white/45">Logged in as {user.name}</p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-md bg-accent-400/12 px-2 py-1 font-mono text-[10px] tracking-wide text-accent-300 uppercase">
            <Check className="size-3" /> Connected
          </span>
        </div>
        {joinOffered && <DiscordServer />}
      </Panel>

      <TeamJoinCard back="/account/settings" />

      <Panel title="Notifications" text="What the L4 bot tells you about.">
        <DiscordDms />
      </Panel>

      <Panel title="Session" text="Logged in on a device you don't use any more? Log it out from here.">
        <div className="flex flex-wrap gap-2">
          <LogoutOthers />
          <button
            type="button"
            disabled={signingOut}
            onClick={async () => {
              setSigningOut(true);
              await authClient.signOut();
              window.location.assign("/");
            }}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/10 px-4 text-[13px] text-white/80 transition-colors hover:border-white/25 hover:text-white disabled:opacity-60"
          >
            <LogOut className="size-4" />
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </Panel>

      <DeleteAccount />
    </div>
  );
}

/** 7 din baad delete, beech mein login = cancel (/api/account/delete) */
function DeleteAccount() {
  const [step, setStep] = useState<"idle" | "confirm" | "busy" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const run = async () => {
    setStep("busy");
    setError(null);
    const r = await fetch("/api/account/delete", { method: "POST" })
      .then((x) => x.json() as Promise<{ ok: boolean; message?: string }>)
      .catch(() => ({ ok: false, message: undefined }));
    if (r.ok) {
      setStep("done");
      window.setTimeout(() => window.location.assign("/"), 6000);
    } else {
      setStep("confirm");
      setError(r.message ?? "Couldn't reach L4. Check your connection and try again.");
    }
  };
  return (
    <section className="rounded-2xl border border-rose-400/20 bg-rose-400/[0.03] p-5 sm:p-6">
      <h2 className="text-[16px] font-semibold text-rose-100">Delete account</h2>
      {step === "done" ? (
        <p role="status" className="mt-1 text-[13px] leading-relaxed text-white/75">
          You are logged out everywhere, and your account is deleted in 7 days. Changed your mind? Log in again before then.
        </p>
      ) : (
        <>
          <p className="mt-1 text-[12.5px] leading-relaxed text-white/50">
            Removes your account, download history, saved packs and Patreon connection after 7 days. Log in again before then to keep it. A Patreon
            membership keeps running until you cancel it on Patreon.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {step === "idle" ? (
              <button
                type="button"
                onClick={() => setStep("confirm")}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-rose-400/30 px-4 text-[13px] text-rose-200 transition-colors hover:bg-rose-400/10"
              >
                <Trash2 className="size-4" /> Delete account
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={step === "busy"}
                  onClick={run}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-rose-500 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-rose-400 disabled:opacity-60"
                >
                  <Trash2 className="size-4" /> {step === "busy" ? "Working…" : "Yes, delete my account"}
                </button>
                <button type="button" disabled={step === "busy"} onClick={() => setStep("idle")} className="inline-flex h-10 items-center rounded-xl px-4 text-[13px] text-white/60 hover:text-white">
                  Cancel
                </button>
              </>
            )}
          </div>
          {error && (
            <p role="alert" className="mt-3 text-[12.5px] text-rose-300">
              {error}
            </p>
          )}
        </>
      )}
    </section>
  );
}

/** Is device ko chhod ke baaki sab jagah se logout (Better Auth ka apna endpoint) */
function LogoutOthers() {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  return (
    <button
      type="button"
      disabled={state === "busy" || state === "done"}
      onClick={async () => {
        setState("busy");
        const { error } = await authClient.revokeOtherSessions();
        setState(error ? "error" : "done");
      }}
      className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/10 px-4 text-[13px] text-white/80 transition-colors hover:border-white/25 hover:text-white disabled:opacity-60"
    >
      <span aria-live="polite">
        {state === "busy" ? "Logging out…" : state === "done" ? "Other devices logged out" : state === "error" ? "That didn't work, try again" : "Log out other devices"}
      </span>
    </button>
  );
}

function Toggle({ on, onChange, title, text }: { on: boolean; onChange: () => void; title: string; text: string }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-6 py-3.5 first:pt-0 last:pb-0">
      <span>
        <span className="block text-[13.5px] text-white/90">{title}</span>
        <span className="mt-0.5 block text-[12px] text-white/45">{text}</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={onChange}
        className={cn("relative mt-0.5 h-6 w-10 shrink-0 rounded-full transition-colors", on ? "bg-accent-400" : "bg-white/12")}
      >
        <span className={cn("absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform duration-300", on ? "translate-x-4 bg-[#0b0c0d]" : "translate-x-0")} />
      </button>
    </label>
  );
}

