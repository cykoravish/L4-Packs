"use client";

import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowUpRight, Check, Crown, Download, ExternalLink, FileArchive, Film, LoaderCircle, Lock, Pause } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { DiscordIcon } from "@/components/ui/brand-icons";
import { authClient, signInWithDiscord } from "@/lib/auth-client";
import type { Clip } from "@/lib/clips";
import { formatMb } from "@/lib/clips";
import type { Promo } from "@/lib/mock-promos";
import { cn, countOf } from "@/lib/utils";

/**
 * Download page (client spec §6, docs/pack-system-spec.md):
 * - Har download request = 1 download, chahe poori video ho, ek clip, 10 clips ka ZIP ya Mega link.
 * - Sponsor gateway har request pe sirf ek baar: sponsor + countdown, phir Download.
 *   Tab chhupa ho toh countdown ruk jaata hai (asli version mein server bhi time check karega).
 * - Premium gateway aur free limit skip karta hai; admin gateway band kar sakta hai (settings).
 * - Mega / Drive packs: wahi flow, aakhir mein unka link khulta hai.
 * Abhi sab demo: asli download (R2 signed URL / ZIP stream) functionality phase mein.
 */
export type GatewayPack = {
  id: string;
  character: string;
  title: string;
  sourceTitle: string;
  image: string;
  thumb: string;
  sizeGb: number;
  quality: string;
  kind: "video" | "library" | "external";
  /** Mega / Google Drive (sirf external) */
  hostName?: string;
  clipCount?: number;
};

export type GatewaySettings = {
  gatewayEnabled: boolean;
  countdownSeconds: number;
  freeLimit: number;
  freePeriod: "day" | "month" | null;
  usedDownloads: number;
};

type Phase = "waiting" | "ready" | "starting" | "done";

export function DownloadGateway({ pack, clips, promo, settings }: { pack: GatewayPack; clips: Clip[]; promo: Promo | null; settings: GatewaySettings }) {
  const params = useSearchParams();
  const { data: session, isPending } = authClient.useSession();

  // Kya download ho raha hai: ?clips=3,7,8 sirf library wale packs pe maana jaata hai
  const picked = useMemo(() => {
    if (pack.kind !== "library") return [];
    const wanted = new Set((params.get("clips") ?? "").split(",").map(Number));
    return clips.filter((c) => wanted.has(c.n));
  }, [params, clips, pack.kind]);
  const what = describe(pack, picked);

  // Kaun download kar sakta hai (client, 12 Dec): Discord login zaroori, free = har period mein freeLimit.
  // ?demo=guest | ?demo=limit: sirf design preview mein client ko ye states dikhane ke liye (mock).
  const demo = params.get("demo");
  const used = demo === "limit" ? settings.freeLimit : settings.usedDownloads;
  const access: "pending" | "guest" | "limit" | "ok" =
    demo === "guest" ? "guest" : demo === "limit" ? "limit" : isPending ? "pending" : !session ? "guest" : used >= settings.freeLimit ? "limit" : "ok";

  const gateway = settings.gatewayEnabled && !!promo;
  const [left, setLeft] = useState(gateway ? settings.countdownSeconds : 0);
  const [paused, setPaused] = useState(false);
  // Countdown khatam hone tak "waiting"; uske baad button ka apna state
  const [stage, setStage] = useState<"ready" | "starting" | "done">("ready");
  const phase: Phase = left > 0 ? "waiting" : stage;
  const waiting = left > 0;

  // Countdown: har second ek kam; tab chhupa ho toh ruk jaata hai. Guest / limit pe chalta hi nahi
  // (login ke baad page wapas aata hai aur countdown shuru se).
  const canRun = access === "ok";
  useEffect(() => {
    if (!waiting || !canRun) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "hidden") return;
      setLeft((s) => Math.max(0, s - 1));
    }, 1000);
    const onVis = () => setPaused(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [waiting, canRun]);

  const start = () => {
    if (phase !== "ready") return;
    setStage("starting");
    window.setTimeout(() => setStage("done"), 1200);
  };

  const total = settings.countdownSeconds;
  const progress = gateway ? (total - left) / total : 1;
  const remaining = Math.max(0, settings.freeLimit - used);
  const period = settings.freePeriod === "day" ? " today" : settings.freePeriod === "month" ? " this month" : "";

  return (
    // --shell-max 1240px: client (12 Dec) chahta hai poora page desktop screen mein aaye, sponsor stage itna bada na ho
    <div className="shell pt-6 pb-10 [--shell-max:1240px] sm:pt-10">
      <Link href={`/pack/${pack.id}`} className="inline-flex items-center gap-1.5 text-[12.5px] text-white/50 transition-colors hover:text-white">
        <ArrowLeft className="size-3.5" /> Back to pack
      </Link>

      <div className={cn("mt-5 grid gap-6 lg:gap-8", gateway && "lg:grid-cols-[minmax(0,1fr)_380px]")}>
        {/* -------- Sponsor stage -------- */}
        {gateway && promo && (
          <section aria-label="Sponsor" className="cfh-in min-w-0">
            <Steps phase={phase} />
            <a
              href={promo.href}
              target="_blank"
              rel="sponsored noopener"
              className="group relative mt-4 block overflow-hidden rounded-3xl border border-white/10 bg-[#0c0d0e] transition-colors hover:border-white/20"
            >
              <span suppressHydrationWarning className="img-skeleton relative block aspect-video overflow-hidden bg-ink-900 lg:max-h-[calc(100svh-300px)] lg:min-h-[300px]">
                {promo.video ? (
                  <video src={promo.video} poster={promo.image} autoPlay muted loop playsInline className="absolute inset-0 size-full object-cover" />
                ) : (
                  promo.image && (
                    <Image src={promo.image} alt="" fill preload sizes="(min-width: 1024px) 60vw, 100vw" className="cfs-player-img object-cover" />
                  )
                )}
                <span className="absolute inset-0 hidden bg-gradient-to-t from-black/85 via-black/10 to-black/20 sm:block" />
                <span className="absolute top-3 left-3 rounded-md bg-black/60 px-2 py-1 font-mono text-[10px] tracking-[0.14em] text-white/80 uppercase backdrop-blur-sm">
                  {promo.label}
                </span>
              </span>
              {/* Phone: text image ke neeche; badi screen: image ke upar */}
              <span className="relative block p-4 sm:absolute sm:inset-x-0 sm:bottom-0 sm:p-7">
                <span className="block max-w-xl font-display text-[clamp(1.2rem,2.6vw,2rem)] leading-tight font-bold tracking-[-0.025em] text-white">
                  {promo.title}
                </span>
                <span className="mt-2 hidden max-w-xl text-[13.5px] leading-relaxed text-white/70 sm:block">{promo.text}</span>
                <span className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-[13px] font-semibold text-black transition-transform group-hover:-translate-y-0.5 sm:mt-4">
                  {promo.cta} <ArrowUpRight className="size-3.5" />
                </span>
              </span>
            </a>
            <p className="mt-3 text-center text-[12px] text-white/35">Sponsors keep every pack free. Thanks for waiting a few seconds.</p>
          </section>
        )}

        {/* -------- Download card -------- */}
        <section
          aria-label="Your download"
          className={cn("cfh-in flex min-w-0 flex-col gap-4 [animation-delay:80ms]", !gateway && "mx-auto w-full max-w-[460px]")}
        >
          <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#0c0d0e]/90 p-5 sm:p-6">
            <span aria-hidden className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-accent-400/60 to-transparent" />
            <p className="font-mono text-[10px] tracking-[0.16em] text-white/40 uppercase">You&apos;re downloading</p>
            <div className="mt-3 flex gap-3.5">
              <span className="relative aspect-[2/3] w-14 shrink-0 overflow-hidden rounded-lg bg-ink-800 ring-1 ring-white/10">
                <Image src={pack.image} alt="" fill sizes="96px" className="object-cover object-top" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[15px] font-semibold">{pack.character}</span>
                <span className="block truncate text-[12.5px] text-white/50">
                  {pack.sourceTitle} · {pack.title}
                </span>
                <span className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-accent-400/12 px-2 py-0.5 font-mono text-[10.5px] text-accent-300">
                  {what.icon}
                  {what.label}
                </span>
              </span>
            </div>
            {what.detail && <p className="mt-3 font-mono text-[11px] leading-relaxed break-words text-white/45">{what.detail}</p>}

            <dl className="mt-4 grid grid-cols-3 gap-px overflow-hidden rounded-xl bg-white/[0.07] ring-1 ring-white/[0.07]">
              {[
                ["Size", what.size],
                ["Quality", pack.quality],
                ["Counts as", "1 download"],
              ].map(([l, v]) => (
                <div key={l} className="bg-[#0f1011] px-3 py-2.5">
                  <dt className="font-mono text-[9px] tracking-[0.14em] text-white/40 uppercase">{l}</dt>
                  <dd className={cn("mt-1 text-[13.5px] font-semibold whitespace-nowrap", l === "Quality" ? "text-accent-300" : "text-white")}>{v}</dd>
                </div>
              ))}
            </dl>

            {access === "guest" ? (
              // Guest (client, 12 Dec): download ke liye Discord login zaroori. Browse / preview bina login ke.
              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => signInWithDiscord()}
                  className="inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-xl bg-[#5865F2] text-[14.5px] font-semibold text-white shadow-[0_14px_36px_-14px_rgb(88_101_242/0.8)] transition-colors hover:bg-[#4752c4]"
                >
                  <DiscordIcon className="size-5" /> Log in with Discord to download
                </button>
                <ul className="mt-3.5 space-y-1.5 text-[12.5px] text-white/55">
                  {[`Free account, ${settings.freeLimit} downloads${period === " today" ? " a day" : period === " this month" ? " a month" : ""}`, "One click, no password: we only get your Discord name and avatar", "You come straight back to this download"].map((t) => (
                    <li key={t} className="flex gap-2">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-accent-300" />
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            ) : access === "limit" ? (
              // Free limit khatam: button band, reset kab hoga, Premium (neeche card highlight)
              <div className="mt-5">
                <div className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-white/[0.06] text-[14px] font-semibold text-white/55">
                  <Lock className="size-4" /> {settings.freeLimit} of {settings.freeLimit} free downloads used
                </div>
                <p className="mt-3 text-[12.5px] leading-snug text-white/55">
                  {settings.freePeriod ? (
                    <>
                      Your free downloads refill <span suppressHydrationWarning className="text-white">{resetIn(settings.freePeriod)}</span>. This pack will still be here.
                    </>
                  ) : (
                    "You have used all your free downloads."
                  )}
                </p>
              </div>
            ) : (
              <>
                <div className="mt-5 flex items-center gap-4">
                  {gateway && (
                    <span className="relative grid size-14 shrink-0 place-items-center" aria-hidden>
                      <svg viewBox="0 0 48 48" className="absolute inset-0 -rotate-90">
                        <circle cx="24" cy="24" r="21" fill="none" stroke="rgb(255 255 255 / 0.08)" strokeWidth="3" />
                        <circle
                          cx="24"
                          cy="24"
                          r="21"
                          fill="none"
                          stroke="var(--color-accent-400)"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeDasharray={2 * Math.PI * 21}
                          strokeDashoffset={2 * Math.PI * 21 * (1 - progress)}
                          className="transition-[stroke-dashoffset] duration-1000 ease-linear"
                        />
                      </svg>
                      {phase === "waiting" ? (
                        paused ? <Pause className="size-4 text-white/70" /> : <span className="font-mono text-[15px] font-semibold tabular-nums">{left}</span>
                      ) : (
                        <Check className="size-5 text-accent-300" />
                      )}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={start}
                    disabled={phase === "waiting"}
                    aria-live="polite"
                    className={cn(
                      "shine inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl text-[14.5px] font-semibold whitespace-nowrap transition-colors",
                      phase === "waiting" && "cursor-not-allowed bg-white/[0.06] text-white/45",
                      phase === "ready" && "bg-accent-400 text-on-accent shadow-[0_14px_36px_-12px_rgb(195_239_46/0.7)] hover:bg-accent-300",
                      (phase === "starting" || phase === "done") && "bg-white/[0.08] text-white",
                    )}
                  >
                    {phase === "waiting" && (paused ? "Paused, come back to this tab" : `Ready in ${left}s`)}
                    {phase === "ready" &&
                      (pack.kind === "external" ? (
                        <>
                          <ExternalLink className="size-4" /> Continue to {pack.hostName}
                        </>
                      ) : (
                        <>
                          <Download className="size-4" /> Download now
                        </>
                      ))}
                    {phase === "starting" && (
                      <>
                        <LoaderCircle className="size-4 animate-spin" /> Preparing…
                      </>
                    )}
                    {phase === "done" && (
                      <>
                        <Check className="size-4" /> Opens at launch
                      </>
                    )}
                  </button>
                </div>
                <p className="mt-3 min-h-[2.5em] text-[12px] leading-snug text-white/45">
                  {phase === "done"
                    ? "Downloads switch on when the site launches. This is a design preview."
                    : pack.kind === "external"
                      ? `This pack is hosted on ${pack.hostName}. It opens there in a new tab.`
                      : pack.kind === "library" && picked.length > 1
                        ? "Your clips come as one ZIP with the original files, no re-encoding."
                        : "Original quality, straight from our storage."}
                </p>
              </>
            )}
          </div>

          {/* Free downloads (guest ko upar hi login dikhta hai, yahan nahi) */}
          {access !== "guest" && (
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4">
              {access === "pending" ? (
                <div className="h-12 animate-pulse rounded-lg bg-white/[0.04]" />
              ) : (
                <>
                  <div className="flex items-baseline justify-between gap-3 text-[13px]">
                    <span className="text-white/70">Free downloads{period}</span>
                    <span className="font-mono text-white">
                      {remaining} <span className="text-white/40">/ {settings.freeLimit} left</span>
                    </span>
                  </div>
                  <div className="mt-2.5 flex gap-1">
                    {Array.from({ length: settings.freeLimit }, (_, i) => (
                      <span key={i} className={cn("h-1.5 flex-1 rounded-full", i < remaining ? "bg-accent-400" : "bg-white/10")} />
                    ))}
                  </div>
                  <p className="mt-2 text-[11.5px] text-white/40">{access === "limit" ? "Premium has no limit." : "This one uses 1, however many clips it has."}</p>
                </>
              )}
            </div>
          )}

          {/* Premium (limit khatam ho toh zyada ubhra hua, gateway band ho tab bhi) */}
          {(gateway || access === "limit") && (
            <Link href="/premium" className={cn("flex items-center gap-3 rounded-2xl border bg-[linear-gradient(140deg,rgb(195_239_46/0.08),transparent_60%)] p-4", access === "limit" ? "border-accent-400/50 shadow-[0_18px_50px_-24px_rgb(195_239_46/0.5)]" : "border-accent-400/20 hover:border-accent-400/45")}>
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-400 text-on-accent">
                <Crown className="size-4.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-semibold">{access === "limit" ? "Keep downloading with Premium" : "Skip the wait with Premium"}</span>
                <span className="block text-[12px] text-white/50">No sponsor screen, no limits, every download in one click.</span>
              </span>
              <span className="shrink-0 font-mono text-[10px] tracking-[0.12em] text-accent-300 uppercase">Soon</span>
            </Link>
          )}
        </section>
      </div>
    </div>
  );
}

/* ---------------- Helpers ---------------- */

const pad = (n: number) => String(n).padStart(2, "0");

/** Free limit kab bharega: "in 5h 12m" (din) / "on 1 Jan" (mahina). Mock: browser ka local time; asli reset server batayega */
function resetIn(period: "day" | "month") {
  const now = new Date();
  if (period === "month") {
    const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    return `on ${next.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`;
  }
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const mins = Math.max(1, Math.round((next.getTime() - now.getTime()) / 60000));
  return `in ${Math.floor(mins / 60)}h ${mins % 60}m`;
}

/** Kya download ho raha hai: label (chip), detail (clips list) aur size */
function describe(pack: GatewayPack, picked: Clip[]) {
  if (pack.kind === "external") {
    return { icon: <ExternalLink className="size-3" />, label: `${pack.hostName} link`, detail: null, size: `${pack.sizeGb} GB` };
  }
  if (pack.kind === "library") {
    if (picked.length === 1) {
      return { icon: <Film className="size-3" />, label: `Clip ${pad(picked[0].n)}`, detail: "One original clip file.", size: formatMb(picked[0].sizeMb) };
    }
    if (picked.length > 1) {
      const mb = picked.reduce((s, c) => s + c.sizeMb, 0);
      const list = picked.map((c) => pad(c.n));
      const shown = list.length > 12 ? `${list.slice(0, 12).join(", ")} +${list.length - 12} more` : list.join(", ");
      return { icon: <FileArchive className="size-3" />, label: `${countOf(picked.length, "clip")} · ZIP`, detail: `Clips ${shown}`, size: formatMb(mb) };
    }
    return { icon: <FileArchive className="size-3" />, label: `Full ZIP · ${countOf(pack.clipCount ?? 0, "clip")}`, detail: null, size: `${pack.sizeGb} GB` };
  }
  return { icon: <Film className="size-3" />, label: "Full video", detail: null, size: `${pack.sizeGb} GB` };
}

function Steps({ phase }: { phase: Phase }) {
  const ready = phase !== "waiting";
  return (
    <ol className="flex items-center gap-3 font-mono text-[11px] tracking-[0.08em] uppercase">
      <li className={cn("flex items-center gap-2", ready ? "text-white/40" : "text-white")}>
        <span className={cn("grid size-5 place-items-center rounded-full text-[10px]", ready ? "bg-accent-400/15 text-accent-300" : "bg-accent-400 text-on-accent")}>
          {ready ? <Check className="size-3" /> : 1}
        </span>
        <span className="sm:hidden">Sponsor</span>
        <span className="max-sm:hidden">A word from our sponsor</span>
      </li>
      <li aria-hidden className="h-px w-8 bg-white/15" />
      <li className={cn("flex items-center gap-2", ready ? "text-white" : "text-white/40")}>
        <span className={cn("grid size-5 place-items-center rounded-full text-[10px]", ready ? "bg-accent-400 text-on-accent" : "bg-white/10")}>2</span>
        <span className="sm:hidden">Download</span>
        <span className="max-sm:hidden">Your download</span>
      </li>
    </ol>
  );
}
