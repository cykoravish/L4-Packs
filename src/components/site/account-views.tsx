"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { ArrowRight, Bell, Check, Download, Gem, LogOut, Pencil, Receipt, Trash2, Upload } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { DiscordIcon } from "@/components/ui/brand-icons";
import { UserAvatar } from "@/components/layout/user-menu";
import { authClient } from "@/lib/auth-client";
import { ageLabel, downloadHistory, myUploads, savedPacks, type DownloadEntry, type UploadStatus } from "@/lib/mock-account";
import { downloadSettings, mockUsedDownloads } from "@/lib/mock-download";
import { getSource, type PackType } from "@/lib/mock-data";
import { cn, formatCount } from "@/lib/utils";
import { canUpload, firstUpload, useAccount } from "./account-shell";
import { PackTicket } from "./cf";
import { KitChip } from "./kit";
import { rowTitle } from "./pack-bits";
import { ToolbarSearch } from "./toolbar";

/**
 * Account pages ke andar ka content (12 Dec, client point 12). Sab mock (lib/mock-account.ts);
 * buttons jo abhi kaam nahi karte (edit, delete account…) saaf "Soon" / demo hain.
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
  e.kind === "video" ? "Video" : e.kind === "full-zip" ? "Full ZIP" : `${e.clips!.length} clips`;

function HistoryRow({ e }: { e: DownloadEntry }) {
  const source = getSource(e.pack.sourceSlug);
  const again = `/download/${e.pack.id}${e.clips ? `?clips=${e.clips.join(",")}` : ""}`;
  return (
    <li className="flex items-center gap-3.5 py-3">
      <Link href={`/pack/${e.pack.id}`} prefetch={false} className="img-skeleton relative aspect-video w-24 shrink-0 overflow-hidden rounded-lg bg-ink-800 sm:w-28" suppressHydrationWarning>
        <Image src={e.pack.thumb} alt="" fill sizes="160px" className="object-cover" />
      </Link>
      <div className="min-w-0 flex-1">
        <Link href={`/pack/${e.pack.id}`} prefetch={false} className="block truncate text-[14px] font-medium text-white hover:text-accent-200">
          {e.pack.character} · {rowTitle(e.pack)}
        </Link>
        <p className="truncate text-[12px] text-white/45">{source.title}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[10.5px] text-white/45">
          <span className={cn("rounded px-1.5 py-0.5", e.kind === "clips" ? "bg-accent-400/12 text-accent-300" : "bg-white/[0.06] text-white/65")}>
            {kindLabel(e)}
          </span>
          {e.clips && <span className="hidden sm:inline">#{e.clips.map((n) => String(n).padStart(2, "0")).join(", ")}</span>}
          <span>{e.sizeGb} GB</span>
          <span>{ageLabel(e.hoursAgo)}</span>
        </p>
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

/* ---------------- Profile (overview) ---------------- */

export function ProfileView() {
  const user = useAccount();
  const history = downloadHistory();
  const saved = savedPacks();
  const { freeLimit } = downloadSettings;
  const month = history.filter((e) => e.hoursAgo < 24 * 30);

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Free downloads left today" value={`${Math.max(0, freeLimit - mockUsedDownloads)} of ${freeLimit}`} note="Refills every day" />
        <Stat label="Downloads this month" value={String(month.length)} note={`${month.reduce((n, e) => n + e.sizeGb, 0).toFixed(1)} GB of footage`} />
        <Stat label="Saved packs" value={String(saved.length)} note="Tap the heart on any pack" />
      </div>

      <Panel title="Recent downloads" action={<SmallLink href="/account/downloads">All downloads</SmallLink>}>
        <ul className="-my-3 divide-y divide-white/[0.06]">
          {history.slice(0, 4).map((e) => (
            <HistoryRow key={e.id} e={e} />
          ))}
        </ul>
      </Panel>

      <Panel title="Saved packs" text="Packs you saved for later.">
        <ul className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
          {saved.slice(0, 6).map((p) => (
            <li key={p.id}>
              <PackTicket p={p} />
            </li>
          ))}
        </ul>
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
  const all = downloadHistory();
  const [query, setQuery] = useState("");
  const [type, setType] = useState<"all" | PackType>("all");

  const q = query.trim().toLowerCase();
  const list = all.filter(
    (e) => (type === "all" || e.pack.type === type) && (!q || e.pack.character.toLowerCase().includes(q) || getSource(e.pack.sourceSlug).title.toLowerCase().includes(q)),
  );
  const groups = useMemo(() => {
    const out: { label: string; items: DownloadEntry[] }[] = [];
    for (const e of list) {
      const label = e.hoursAgo < 24 ? "Today" : e.hoursAgo < 48 ? "Yesterday" : e.hoursAgo < 24 * 7 ? "This week" : "Earlier";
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
            <KitChip on={type === "scenepack"} onClick={() => setType("scenepack")} label="Scenepacks" />
            <KitChip on={type === "clippack"} onClick={() => setType("clippack")} label="Clip packs" />
          </div>
        </div>
      </div>

      {groups.length > 0 ? (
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
        <p className="mt-6 rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center text-[14px] text-white/50">Nothing matches “{query.trim()}”.</p>
      )}
      <p className="mt-8 text-[12px] text-white/35">Download links expire after a few minutes. “Again” opens a fresh download and counts as a new one.</p>
    </div>
  );
}

/* ---------------- My uploads ---------------- */

const statusStyle: Record<UploadStatus, [string, string]> = {
  published: ["Published", "bg-accent-400/12 text-accent-300"],
  review: ["In review", "bg-amber-300/12 text-amber-200"],
  draft: ["Draft", "bg-white/[0.07] text-white/60"],
};

export function UploadsView() {
  const user = useAccount();
  const [filter, setFilter] = useState<"all" | UploadStatus>("all");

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
  const uploads = myUploads();
  const count = (s: UploadStatus) => uploads.filter((u) => u.status === s).length;
  const list = uploads.filter((u) => filter === "all" || u.status === filter);
  const downloads = uploads.reduce((n, u) => n + (u.status === "published" ? u.pack.downloads : 0), 0);

  return (
    <div>
      <PageTitle
        title="My uploads"
        text={`${uploads.length} packs · ${formatCount(downloads)} downloads on published packs`}
        action={
          upload && (
            <Link href={upload} prefetch={false} className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent-400 px-4 text-[13.5px] font-semibold text-on-accent transition-colors hover:bg-accent-300">
              <Upload className="size-4" /> Upload
            </Link>
          )
        }
      />
      <div className="cfs-chips no-scrollbar flex items-center gap-1 overflow-x-auto">
        <KitChip on={filter === "all"} onClick={() => setFilter("all")} label="All" count={uploads.length} />
        <KitChip on={filter === "published"} onClick={() => setFilter("published")} label="Published" count={count("published")} />
        <KitChip on={filter === "review"} onClick={() => setFilter("review")} label="In review" count={count("review")} />
        <KitChip on={filter === "draft"} onClick={() => setFilter("draft")} label="Drafts" count={count("draft")} />
      </div>
      <ul key={filter} className="cfs-swap mt-4 divide-y divide-white/[0.06] rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4">
        {list.map((u) => {
          const [label, style] = statusStyle[u.status];
          return (
            <li key={u.pack.id} className="flex items-center gap-3.5 py-3">
              <span className="img-skeleton relative aspect-video w-24 shrink-0 overflow-hidden rounded-lg bg-ink-800 sm:w-28" suppressHydrationWarning>
                <Image src={u.pack.thumb} alt="" fill sizes="160px" className="object-cover" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium text-white">
                  {u.pack.character} · {rowTitle(u.pack)}
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[10.5px] text-white/45">
                  <span className={cn("rounded px-1.5 py-0.5", style)}>{label}</span>
                  <span>{u.pack.quality}</span>
                  <span>{u.pack.sizeGb} GB</span>
                  {u.status === "published" && <span>↓ {formatCount(u.pack.downloads)}</span>}
                  <span>{u.daysAgo === 0 ? "today" : `${u.daysAgo}d ago`}</span>
                </p>
              </div>
              <div className="flex shrink-0 gap-1.5">
                {u.status === "published" && (
                  <Link href={`/pack/${u.pack.id}`} prefetch={false} className="hidden h-9 items-center rounded-xl border border-white/10 px-3 text-[12.5px] text-white/70 hover:border-white/25 hover:text-white sm:inline-flex">
                    View
                  </Link>
                )}
                <span title="Editing opens with the admin panel" className="inline-flex h-9 cursor-not-allowed items-center gap-1.5 rounded-xl border border-white/[0.07] px-3 text-[12.5px] text-white/35">
                  <Pencil className="size-3.5" />
                  <span className="hidden sm:inline">Edit</span>
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ---------------- Subscription ---------------- */

export function SubscriptionView() {
  const { freeLimit, countdownSeconds } = downloadSettings;
  const [notify, setNotify] = useState(false);
  const left = Math.max(0, freeLimit - mockUsedDownloads);

  return (
    <div className="space-y-5">
      <PageTitle title="Subscription" text="Your plan, your limits and your payments." />
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Current plan: Free" text="Everything you need to start editing.">
          <div className="flex gap-1" aria-hidden>
            {Array.from({ length: freeLimit }, (_, i) => (
              <span key={i} className={cn("h-2 flex-1 rounded-full", i < left ? "bg-accent-400" : "bg-white/10")} />
            ))}
          </div>
          <p className="mt-2 font-mono text-[11px] text-white/55">
            {left} of {freeLimit} free downloads left today · refills every day
          </p>
          <ul className="mt-5 space-y-2">
            {["Browse, search and previews", `${freeLimit} downloads a day`, `Short sponsor page (up to ${countdownSeconds}s)`, "Download history"].map((t) => (
              <li key={t} className="flex items-center gap-2.5 text-[13px] text-white/70">
                <Check className="size-4 text-white/45" />
                {t}
              </li>
            ))}
          </ul>
        </Panel>

        <section className="cfm-premium-card relative overflow-hidden rounded-2xl p-5 sm:p-6">
          <span aria-hidden className="pointer-events-none absolute -top-16 -right-12 size-48 rounded-full bg-accent-400/15 blur-3xl" />
          <p className="eyebrow flex items-center gap-1.5 text-[10.5px] text-accent-300">
            <Gem className="size-3.5" /> L4 Premium · launching soon
          </p>
          <h2 className="mt-2 text-[18px] font-semibold">Unlimited, no wait</h2>
          <ul className="mt-4 space-y-2">
            {["Unlimited downloads", "No sponsor page, no countdown", "Direct downloads"].map((t) => (
              <li key={t} className="flex items-center gap-2.5 text-[13px] text-white/85">
                <Check className="size-4 text-accent-300" />
                {t}
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setNotify((n) => !n)}
              className={cn(
                "inline-flex h-10 items-center gap-2 rounded-xl px-4 text-[13px] font-semibold transition-colors",
                notify ? "bg-accent-400/15 text-accent-200 ring-1 ring-accent-400/40" : "bg-accent-400 text-on-accent",
              )}
            >
              {notify ? <Check className="size-4" /> : <Bell className="size-4" />}
              {notify ? "We'll let you know" : "Notify me at launch"}
            </button>
            <Link href="/premium" className="inline-flex h-10 items-center rounded-xl border border-white/10 px-4 text-[13px] text-white/75 hover:border-white/25 hover:text-white">
              What&apos;s included
            </Link>
          </div>
        </section>
      </div>

      <Panel title="Billing history" text="Payments and invoices.">
        <div className="flex items-center gap-3 rounded-xl border border-dashed border-white/10 px-4 py-6 text-[13px] text-white/45">
          <Receipt className="size-4 shrink-0" />
          No payments yet. Your invoices show up here once Premium launches.
        </div>
      </Panel>
    </div>
  );
}

/* ---------------- Settings ---------------- */

export function SettingsView() {
  const user = useAccount();
  const [prefs, setPrefs] = useState({ discordPing: true, emailDrop: false, news: false });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const toggle = (k: keyof typeof prefs) => setPrefs((p) => ({ ...p, [k]: !p[k] }));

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
      </Panel>

      <Panel title="Notifications" text="When we should tell you about new packs.">
        <div className="divide-y divide-white/[0.06]">
          <Toggle on={prefs.discordPing} onChange={() => toggle("discordPing")} title="Discord ping when my request drops" text="A DM from the L4 bot when a pack you requested or voted for is up." />
          <Toggle on={prefs.emailDrop} onChange={() => toggle("emailDrop")} title="Email when my request drops" text="Same as above, by email." />
          <Toggle on={prefs.news} onChange={() => toggle("news")} title="L4 news" text="Big drops, Premium launch and new features. A few emails a month at most." />
        </div>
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

      <section className="rounded-2xl border border-rose-400/20 bg-rose-400/[0.03] p-5 sm:p-6">
        <h2 className="text-[16px] font-semibold text-rose-100">Delete account</h2>
        <p className="mt-1 text-[12.5px] text-white/50">Removes your download history, saved packs and settings. This cannot be undone.</p>
        {confirmDelete ? (
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span
              title="Opens with the functionality phase"
              className="inline-flex h-10 cursor-not-allowed items-center gap-2 rounded-xl bg-rose-500/60 px-4 text-[13px] font-semibold text-white"
            >
              <Trash2 className="size-4" /> Yes, delete my account
            </span>
            <button type="button" onClick={() => setConfirmDelete(false)} className="inline-flex h-10 items-center rounded-xl px-4 text-[13px] text-white/60 hover:text-white">
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl border border-rose-400/30 px-4 text-[13px] text-rose-200 transition-colors hover:bg-rose-400/10"
          >
            <Trash2 className="size-4" /> Delete account
          </button>
        )}
      </section>
    </div>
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

