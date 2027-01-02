"use client";

import { useEffect, useState } from "react";
import { Check, ExternalLink, Gem, Link2 } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { authClient, signInWithDiscord } from "@/lib/auth-client";
import type { PremiumState } from "@/lib/premium-rules";
import { cn, formatDay } from "@/lib/utils";
import { setMeter, type Meter } from "./downloads-client";
import { useSiteData } from "./site-data";

/**
 * Premium lene ke kadam (Phase 8): Discord login → Patreon pe join → Patreon connect. Premium page aur
 * Account → Subscription dono. Pages static hain, isliye haal browser mein aata hai (/api/patreon/status).
 */
const main = "inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-accent-400 px-4 text-[13.5px] font-semibold text-on-accent transition-colors hover:bg-accent-300 disabled:opacity-60";
const side = "inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/12 px-4 text-[13.5px] text-white/85 transition-colors hover:border-white/30 hover:text-white disabled:opacity-60";
const CONNECT = "/api/patreon/connect";

export function usePremiumState(enabled: boolean) {
  const [state, setState] = useState<PremiumState | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    fetch("/api/patreon/status", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<PremiumState>) : null))
      .then((s) => live && setState(s))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [enabled]);
  return [state, setState] as const;
}

/** Premium page ke card ka neeche wala hissa */
export function PremiumJoin() {
  const { premium: plan } = useSiteData();
  const { data: session, isPending } = authClient.useSession();
  const [state] = usePremiumState(Boolean(session) && Boolean(plan.join));
  const [busy, setBusy] = useState(false);
  if (!plan.join) {
    return (
      <p className="mt-7 flex items-center justify-between gap-3 rounded-xl bg-accent-400/10 px-4 py-3 text-[12.5px] text-accent-100 ring-1 ring-accent-400/25">
        Payments open at launch
        <span className="font-mono text-[10.5px] tracking-wide text-accent-300 uppercase">Soon</span>
      </p>
    );
  }
  if (state?.premium) {
    return (
      <Link href="/account/subscription" className={cn(main, "mt-7 w-full")}>
        <Check className="size-4" /> You have Premium
      </Link>
    );
  }
  if (!session) {
    return (
      <div className="mt-7">
        <button
          type="button"
          disabled={busy || isPending}
          onClick={() => {
            setBusy(true);
            signInWithDiscord("/premium").catch(() => setBusy(false));
          }}
          className={cn(main, "w-full")}
        >
          {busy ? "Opening Discord…" : "Log in to get Premium"}
        </button>
        <p className="mt-2.5 text-[12px] leading-relaxed text-white/50">Log in with Discord first, so we know which account gets Premium.</p>
      </div>
    );
  }
  return (
    <div className="mt-7">
      <JoinButtons join={plan.join} linked={Boolean(state?.patreon)} />
    </div>
  );
}

function JoinButtons({ join, linked }: { join: string; linked: boolean }) {
  return (
    <>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <a href={join} target="_blank" rel="noreferrer" className={main}>
          Join on Patreon <ExternalLink className="size-4" />
        </a>
        <a href={CONNECT} className={side}>
          <Link2 className="size-4" /> {linked ? "Check again" : "Connect Patreon"}
        </a>
      </div>
      <p className="mt-2.5 text-[12px] leading-relaxed text-white/50">
        {linked ? "Your Patreon is connected. Join the Premium tier there and it starts here within a few minutes." : "Join on Patreon, then connect it here. Premium starts right after."}
      </p>
    </>
  );
}

/** Wapas aane ka nateeja (?patreon=…) */
const results: Record<string, [ok: boolean, text: string]> = {
  premium: [true, "Patreon is connected and Premium is on. Enjoy!"],
  "no-tier": [false, "Patreon is connected, but you are not on the Premium tier yet. Join it on Patreon and Premium starts within a few minutes."],
  taken: [false, "This Patreon account is already connected to another L4Packs account. Disconnect it there first."],
  cancelled: [false, "You cancelled on Patreon. Nothing changed."],
  expired: [false, "That took too long. Try connecting again."],
  failed: [false, "Patreon didn't answer correctly. Try again in a minute."],
  off: [false, "Patreon isn't open yet. Check back at launch."],
};

export function PatreonResult() {
  const [key, setKey] = useState<string | null>(null);
  useEffect(() => {
    const url = new URL(window.location.href);
    const k = url.searchParams.get("patreon");
    if (!k) return;
    // Refresh pe purana message dobara na aaye
    url.searchParams.delete("patreon");
    window.history.replaceState(null, "", url);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- URL sirf browser mein padha ja sakta hai (static page)
    setKey(k);
  }, []);
  const r = key ? results[key] : undefined;
  if (!r) return null;
  return (
    <p role="status" className={cn("rounded-xl px-4 py-3 text-[13px] leading-relaxed", r[0] ? "bg-accent-400/10 text-accent-100 ring-1 ring-accent-400/25" : "bg-amber-300/10 text-amber-100")}>
      {r[1]}
    </p>
  );
}

/** Account → Subscription ka Patreon panel: haal, connect, check, disconnect */
export function PatreonPanel({ state, onChange }: { state: PremiumState | null; onChange: (s: PremiumState) => void }) {
  const { premium: plan } = useSiteData();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  if (!state) return <div className="h-24 animate-pulse rounded-xl bg-white/[0.03]" />;
  const { patreon, gift } = state;

  async function disconnect() {
    setBusy(true);
    setError(false);
    const r = await fetch("/api/patreon/disconnect", { method: "POST" }).catch(() => null);
    if (r?.ok) {
      onChange({ ...state!, patreon: null, premium: Boolean(gift) });
      setConfirm(false);
      // Header ka meter bhi turant free wala
      fetch("/api/download/meter", { cache: "no-store" })
        .then((x) => x.json() as Promise<{ meter: Meter | null }>)
        .then((x) => x.meter && setMeter(x.meter))
        .catch(() => {});
    } else setError(true);
    setBusy(false);
  }

  return (
    <div>
      {gift && (
        <p className="mb-4 flex items-center gap-2.5 text-[13px] text-white/75">
          <Gem className="size-4 shrink-0 text-accent-300" />
          {gift.until ? `L4 gave you Premium until ${formatDay(gift.until)}.` : "L4 gave you Premium."}
        </p>
      )}
      {patreon ? (
        <>
          <p className="text-[13.5px] font-medium wrap-anywhere">{patreon.name || "Patreon connected"}</p>
          <p className="mt-1 text-[12.5px] leading-relaxed text-white/55">
            {patreon.active
              ? `${patreon.tier || "Premium"}${patreon.cancelled ? `. Cancelled, access expires ${patreon.nextCharge ? `on ${formatDay(patreon.nextCharge)}` : "when your paid time ends"}.` : patreon.nextCharge ? `, next payment ${formatDay(patreon.nextCharge)}` : ""}`
              : patreon.status === "declined_patron"
                ? "Your last payment was declined. Update your card on Patreon and Premium comes back by itself."
                : "Not on the Premium tier yet."}
          </p>
          {!patreon.active && plan.join && <div className="mt-4"><JoinButtons join={plan.join} linked /></div>}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <a href="https://www.patreon.com/settings/memberships" target="_blank" rel="noreferrer" className={cn(side, "h-10 text-[13px]")}>
              Payments and cancelling <ExternalLink className="size-3.5" />
            </a>
            {confirm ? (
              <>
                <button type="button" disabled={busy} onClick={disconnect} className={cn(side, "h-10 border-rose-400/30 text-[13px] text-rose-200")}>
                  {busy ? "Disconnecting…" : "Yes, disconnect"}
                </button>
                <button type="button" onClick={() => setConfirm(false)} className="h-10 px-3 text-[13px] text-white/60 hover:text-white">
                  Keep it
                </button>
              </>
            ) : (
              <button type="button" onClick={() => setConfirm(true)} className="h-10 px-3 text-[13px] text-white/60 hover:text-white">
                Disconnect
              </button>
            )}
          </div>
          {confirm && <p className="mt-2.5 text-[12px] text-white/50">Premium stops here, but Patreon keeps charging you until you cancel there.</p>}
          {error && (
            <p role="alert" className="mt-2.5 text-[12.5px] text-rose-300">
              Couldn&apos;t disconnect. Try again in a moment.
            </p>
          )}
        </>
      ) : plan.join ? (
        <JoinButtons join={plan.join} linked={false} />
      ) : (
        <p className="text-[13px] text-white/50">Premium isn&apos;t open yet. You can connect Patreon here once it launches.</p>
      )}
    </div>
  );
}
