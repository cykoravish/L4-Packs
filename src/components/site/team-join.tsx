"use client";

import { useEffect, useState } from "react";
import { DiscordIcon } from "@/components/ui/brand-icons";
import { signInWithDiscord } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

type State = { can: boolean; here: boolean };

/**
 * "Join the team server" (creators + staff). Do kadam jaan-bujh ke: pehle marzi server pe likhi jaati hai
 * (POST team: true), phir Discord apni screen pe poochta hai. Iske bina koi team server mein nahi judta.
 * `state` na do toh card khud poochta hai; jise access nahi use kuch nahi dikhta.
 */
export function TeamJoinCard({ state, back, className }: { state?: State; back: string; className?: string }) {
  const [s, setS] = useState<State | null>(state ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ask = !state;
  useEffect(() => {
    if (!ask) return;
    let live = true;
    fetch("/api/account/discord")
      .then((r) => r.json() as Promise<{ team?: State }>)
      .then((d) => live && setS(d.team ?? null))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [ask]);

  const join = async () => {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/account/discord", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ team: true }) }).catch(() => null);
    if (!res?.ok) {
      const d = (await res?.json().catch(() => null)) as { message?: string } | null;
      setError(d?.message ?? "That didn't work. Try again in a moment.");
      setBusy(false);
      return;
    }
    signInWithDiscord(back, { join: true }).catch(() => {
      setError("Discord didn't open. Try again in a moment.");
      setBusy(false);
    });
  };

  if (!s?.can) return null;
  return (
    <section id="team" className={cn("scroll-mt-20 rounded-2xl border border-accent-400/20 bg-accent-400/[0.04] p-4 sm:p-5", className)}>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="min-w-0 flex-1 basis-64">
          <h2 className="text-[14.5px] font-semibold">L4 team server</h2>
          <p className="mt-0.5 text-[12.5px] leading-relaxed text-white/60">
            {s.here ? "You're in. Your roles there follow your access on the website." : "The private Discord for creators and staff: announcements, upload guide, assignments and chat."}
          </p>
        </div>
        {!s.here && (
          <button
            type="button"
            disabled={busy}
            onClick={join}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#5865f2] px-4 text-[13.5px] font-semibold text-white transition-opacity disabled:opacity-60"
          >
            <DiscordIcon className="size-4" />
            {busy ? "Opening Discord…" : "Join the team server"}
          </button>
        )}
      </div>
      {!s.here && <p className="mt-2 text-[12px] text-white/45">Discord asks you once, then you&apos;re in.</p>}
      {error && <p className="mt-2 text-[12px] text-rose-300">{error}</p>}
    </section>
  );
}
