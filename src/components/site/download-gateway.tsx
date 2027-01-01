"use client";

import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowUpRight, Check, Crown, Download, ExternalLink, File as FileIcon, FileArchive, Film, LoaderCircle, Lock, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { L4Mark } from "@/components/ui/l4-mark";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { DiscordIcon } from "@/components/ui/brand-icons";
import { authClient, signInWithDiscord } from "@/lib/auth-client";
import type { Clip } from "@/lib/clips";
import { meterBars, packNumbers, unpackNumbers, perPeriod, resetIn, thisPeriod, type DownloadSettings } from "@/lib/download-rules";
import { askDownload, startFile, type DownloadAnswer, type Meter } from "./downloads-client";
import { useSiteData } from "./site-data";
import { formatMb } from "@/lib/clips";
import { mediaSrc } from "@/lib/media";
import type { GatewaySponsor } from "@/lib/promo-rules";
import { cn, countOf, formatGb } from "@/lib/utils";
import { trackPromo, usePromoView } from "./promo-track";

/**
 * Download page (client spec §6, docs/pack-system-spec.md):
 * - Har download request = 1 download, chahe poori video ho, ek clip, 10 clips ka ZIP ya Mega link.
 * - Sponsor gateway har request pe sirf ek baar: sponsor + countdown, phir Download. Sponsor server chunta hai (pass ke saath).
 *   Timer: tab chhupa ho toh ruk jaata hai. Video sponsor (client, 19 Dec): countdown = video ki lambai, video khatam = unlock.
 * - Premium gateway aur free limit skip karta hai; admin gateway band kar sakta hai (settings).
 * - Mega / Drive packs: wahi flow, aakhir mein unka link khulta hai.
 * Phase 5: asli. Pass + ginti + link server pe (db/queries/downloads.ts), file / ZIP Worker se (lib/download-core.ts).
 */
export type GatewayPack = {
  id: string;
  character: string;
  title: string;
  sourceTitle: string;
  /** Kit file (music / SFX) ki koi image nahi hoti: tab icon */
  image: string | null;
  thumb: string;
  sizeGb: number;
  quality: string;
  kind: "video" | "library" | "external";
  /** Mega / Google Drive (sirf external) */
  hostName?: string;
  clipCount?: number;
  /** "clip" ya "intro" */
  noun?: string;
  /** Creator Kit file (`/download/kit-<id>`): resource id, wapas jaane ka page, size text */
  kitId?: number;
  back?: string;
  sizeText?: string;
  /** false: is download se free downloads kam nahi hote (kit type ka admin rule) */
  counts?: boolean;
};

export type GatewaySettings = DownloadSettings;

type Phase = "waiting" | "ready" | "starting" | "done";

export function DownloadGateway({ pack, clips, sponsors, settings }: { pack: GatewayPack; clips: Clip[]; sponsors: GatewaySponsor[]; settings: GatewaySettings }) {
  const premiumOpen = Boolean(useSiteData().premium.join);
  const params = useSearchParams();
  const { data: session, isPending } = authClient.useSession();

  // Kya download ho raha hai: ?clips=3,7,8 sirf library wale packs pe maana jaata hai
  const picked = useMemo(() => {
    if (pack.kind !== "library") return [];
    // "3,7,8" ya "1-5,9" (history ka Again)
    const wanted = new Set(unpackNumbers(params.get("clips") ?? "") ?? []);
    return clips.filter((c) => wanted.has(c.n));
  }, [params, clips, pack.kind]);
  const what = describe(pack, picked);

  // Kaun download kar sakta hai (client, 12 Dec): Discord login zaroori, free = har period mein freeLimit.
  // Server tay karta hai (/api/download "pass"): limit, block, aur gateway ka start time. Countdown yahan sirf dikhta
  // hai; link tabhi milta hai jab server pe likhe time se itne second guzar jaayein (Phase 5).
  const clipParam = pack.kind === "library" && picked.length ? packNumbers(picked.map((c) => c.n)) : null;
  const [pass, setPass] = useState<{ token: string; wait: number; sponsor: GatewaySponsor | null } | null>(null);
  const [meter, setMeterState] = useState<Meter | null>(null);
  const [problem, setProblem] = useState<{ code: string; message: string } | null>(null);
  const [link, setLink] = useState<{ url: string; external: boolean } | null>(null);
  const [left, setLeft] = useState(0);
  const [paused, setPaused] = useState(false);
  const [stage, setStage] = useState<"ready" | "starting" | "done">("ready");

  const loggedIn = !!session;
  // Server ka jawab → state (effect se .then() mein: effect ke andar seedha setState nahi)
  const applyPass = useCallback((a: DownloadAnswer) => {
    setLink(null);
    setStage("ready");
    if (a.meter) setMeterState(a.meter);
    setProblem(a.ok ? null : { code: a.code, message: a.message });
    if (!a.ok) return setPass(null);
    if (a.pass) {
      setPass({ token: a.pass, wait: a.wait, sponsor: a.sponsor ?? null });
      setLeft(a.wait);
    }
  }, []);
  const passBody = useMemo(() => (pack.kitId ? { action: "pass", kit: pack.kitId } : { action: "pass", pack: Number(pack.id), clips: clipParam }), [pack.kitId, pack.id, clipParam]);
  const requestPass = useCallback(() => askDownload(passBody).then(applyPass), [passBody, applyPass]);

  useEffect(() => {
    // Login pata chalte hi pass (guest ko login card)
    if (!loggedIn) return;
    let alive = true;
    askDownload(passBody).then((a) => alive && applyPass(a));
    return () => {
      alive = false;
    };
  }, [loggedIn, passBody, applyPass]);
  const counts = pack.counts !== false;

  const access: "pending" | "guest" | "limit" | "blocked" | "error" | "loading" | "ok" = isPending
    ? "pending"
    : !session
      ? "guest"
      : problem?.code === "limit"
        ? "limit"
        : problem?.code === "blocked" || problem?.code === "suspended"
          ? "blocked"
          : problem
            ? "error"
            : pass
              ? "ok"
              : "loading";

  // Premium / owner ko gateway nahi; baaki ko tab jab admin ne on kiya ho aur sponsor ho. Pass aane ke baad wahi sponsor
  // jo server ne chuna (uska time server pe likha hai); usse pehle (guest, loading) pehla chalu sponsor bas dikhane ko.
  const sponsor = pass ? pass.sponsor : settings.gatewayEnabled ? (sponsors[0] ?? null) : null;
  const gateway = !!sponsor && !meter?.unlimited;
  const phase: Phase = access !== "ok" ? "waiting" : left > 0 ? "waiting" : stage;
  const waiting = left > 0;
  const [videoFailed, setVideoFailed] = useState(false);
  // Video sponsor: ghadi video ke saath chalti hai (buffer / ruka = countdown bhi ruka). Video na chale toh timer.
  const videoMode = !!pass?.sponsor && pass.sponsor.unlock === "video" && !!pass.sponsor.video && !videoFailed;

  // Countdown (timer): har second ek kam; tab chhupa ho toh ruk jaata hai (server ka time phir bhi chalta hai, koi nuksaan nahi)
  const canRun = access === "ok";
  useEffect(() => {
    if (!waiting || !canRun || videoMode) return;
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
  }, [waiting, canRun, videoMode]);

  const start = async () => {
    if (phase !== "ready" || !pass) return;
    setStage("starting");
    const a = await askDownload({ action: "redeem", pass: pass.token });
    if (a.meter) setMeterState(a.meter);
    if (a.ok && a.url) {
      setLink({ url: a.url, external: a.external });
      startFile(a.url, a.external);
      setStage("done");
      return;
    }
    if (!a.ok && a.code === "wait") {
      // Ghadi thodi aage-peeche: do second aur
      setLeft(2);
      setStage("ready");
      return;
    }
    if (!a.ok && a.code === "expired") return requestPass();
    if (!a.ok) setProblem({ code: a.code, message: a.message });
    setStage("ready");
  };

  const total = pass?.wait || sponsor?.seconds || settings.countdownSeconds;
  const progress = gateway ? (pass ? (total - left) / total : 0) : 1;
  const limit = meter?.limit ?? settings.freeLimit;
  const remaining = meter ? Math.max(0, meter.limit - meter.used) : null;
  const period = ` ${thisPeriod[meter?.period ?? settings.freePeriod]}`;

  return (
    // Ek column (client, 27 Dec §13): sponsor upar, pack ki details uske neeche. Stage ki height ki had taaki desktop pe
    // dono ek hi screen mein aayein
    <div className={cn("shell pt-6 pb-10 sm:pt-8", gateway ? "[--shell-max:1200px]" : "[--shell-max:1080px]")}>
      <Link href={pack.back ?? `/pack/${pack.id}`} className="inline-flex items-center gap-1.5 text-[12.5px] text-white/50 transition-colors hover:text-white">
        <ArrowLeft className="size-3.5" /> {pack.kitId ? `Back to ${pack.sourceTitle.toLowerCase()}` : "Back to pack"}
      </Link>

      <div className="mt-4 grid grid-cols-1 gap-5">
        {/* -------- Sponsor stage -------- */}
        {gateway && sponsor && (
          <section aria-label="Sponsor" className="cfh-in min-w-0">
            <Steps phase={phase} />
            <SponsorStage
              key={`${pass?.token ?? "preview"}:${sponsor.id}`}
              sponsor={sponsor}
              videoMode={videoMode}
              wait={pass?.wait ?? 0}
              counted={!!pass}
              onLeft={setLeft}
              onPaused={setPaused}
              onFail={() => setVideoFailed(true)}
            />
          </section>
        )}

        {/* -------- Download card -------- */}
        <section
          aria-label="Your download"
          className={cn("cfh-in flex min-w-0 flex-col gap-4 [animation-delay:80ms]", !gateway && "mx-auto w-full max-w-[460px]")}
        >
          <div className={cn("relative overflow-hidden rounded-3xl border border-white/10 bg-[#0c0d0e] p-5 sm:p-6", gateway && "md:grid md:grid-cols-[minmax(0,1fr)_minmax(320px,400px)] md:items-center md:gap-x-10")}>
            <div className="min-w-0">
            <span aria-hidden className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-accent-400/60 to-transparent" />
            <p className="text-[12.5px] text-white/50">You&apos;re downloading</p>
            <div className="mt-2.5 flex items-center gap-4">
              <span className="relative grid aspect-square w-[72px] shrink-0 place-items-center overflow-hidden rounded-xl bg-ink-800 ring-1 ring-white/10">
                {pack.image ? <Image src={pack.image} alt="" fill sizes="144px" className="object-cover object-[50%_15%]" /> : <FileIcon className="size-5 text-white/40" />}
              </span>
              <span className="min-w-0">
                <span className="line-clamp-2 text-[16px] leading-snug font-semibold">{pack.kitId ? pack.character : pack.title}</span>
                <span className="mt-0.5 block truncate text-[13px] text-white/55">{pack.kitId ? pack.title : pack.sourceTitle}</span>
                <span className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-accent-400/12 px-2 py-0.5 text-[11.5px] font-medium text-accent-300">
                  {what.icon}
                  {what.label}
                </span>
              </span>
            </div>
            {what.detail && <p className={cn("mt-3 text-[12px] leading-relaxed break-words text-white/55", gateway && "max-md:hidden")}>{what.detail}</p>}
            {/* Phone pe ek line, taaki Download button bina scroll ke dikhe */}
            {gateway && (
              <p className="mt-3 text-[12.5px] text-white/60 md:hidden">
                {what.size} · {pack.quality} · {counts ? "counts as 1 download" : "free"}
              </p>
            )}

            <dl className={cn("mt-4 grid grid-cols-3 gap-px overflow-hidden rounded-xl bg-white/[0.07] ring-1 ring-white/[0.07]", gateway && "max-md:hidden")}>
              {[
                ["Size", what.size],
                ["Quality", pack.quality],
                ["Counts as", counts ? "1 download" : "Free"],
              ].map(([l, v]) => (
                <div key={l} className="bg-[#0f1011] px-3 py-2.5">
                  <dt className="text-[11px] text-white/50">{l}</dt>
                  <dd className={cn("mt-1 text-[13.5px] font-semibold whitespace-nowrap", l === "Quality" ? "text-accent-300" : "text-white")}>{v}</dd>
                </div>
              ))}
            </dl>
            </div>

            <div className="min-w-0">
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
                  {[`Free account, ${settings.freeLimit} downloads ${perPeriod[settings.freePeriod]}`, "One click, no password: we only get your Discord name and avatar", "You come straight back to this download"].map((t) => (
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
                  <Lock className="size-4" /> {limit} of {limit} free downloads used
                </div>
                <p className="mt-3 text-[12.5px] leading-snug text-white/55">
                  Your free downloads refill <span suppressHydrationWarning className="text-white">{resetIn(meter?.period ?? settings.freePeriod)}</span>. This pack will still be here.
                </p>
              </div>
            ) : access === "blocked" || access === "error" ? (
              <div className="mt-5">
                <div className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-white/[0.06] px-4 text-center text-[13.5px] font-medium text-white/70">
                  {access === "blocked" && <Lock className="size-4 shrink-0" />} {problem?.message}
                </div>
                {access === "error" ? (
                  <button type="button" onClick={requestPass} className="mt-3 text-[12.5px] font-medium text-accent-300 hover:text-accent-200">
                    Try again
                  </button>
                ) : (
                  <p className="mt-3 text-[12.5px] text-white/50">
                    Questions?{" "}
                    <Link href="/contact#support" className="text-white underline underline-offset-2">
                      Contact us
                    </Link>
                    .
                  </p>
                )}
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
                    {phase === "waiting" && (access !== "ok" ? "Getting your download ready…" : paused ? "Paused, come back to this tab" : `Ready in ${left}s`)}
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
                        <Check className="size-4" /> {link?.external ? `Opened ${pack.hostName}` : "Download started"}
                      </>
                    )}
                  </button>
                </div>
                <p className="mt-3 min-h-[2.5em] text-[12px] leading-snug text-white/45">
                  {phase === "done" && link ? (
                    <>
                      {link.external ? "Didn't open?" : "Didn't start?"}{" "}
                      <a href={link.url} target={link.external ? "_blank" : undefined} rel={link.external ? "noopener noreferrer" : undefined} className="text-white underline underline-offset-2">
                        {link.external ? `Open ${pack.hostName}` : "Download it here"}
                      </a>
                      {link.external ? "." : ". The link works for 30 minutes and doesn't count again. If a download stops, press Resume in your browser."}
                    </>
                  ) : pack.kind === "external"
                      ? `This pack is hosted on ${pack.hostName}. It opens there in a new tab.`
                      : pack.kind === "library" && picked.length > 1
                        ? `Your ${pack.noun ?? "clip"}s come as one ZIP with the original files, no re-encoding.`
                        : "Original quality, straight from our storage."}
                </p>
              </>
            )}
            </div>
          </div>

          <div className={cn("grid grid-cols-1 gap-4", gateway && "md:grid-cols-2")}>
          {/* Free downloads (guest ko upar hi login dikhta hai, yahan nahi). Kit file jo gini nahi jaati: meter bekaar */}
          {access !== "guest" && counts && (
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4">
              {access === "pending" ? (
                <div className="h-12 animate-pulse rounded-lg bg-white/[0.04]" />
              ) : (
                <>
                  <div className="flex items-baseline justify-between gap-3 text-[13px]">
                    <span className="text-white/70">Free downloads{period}</span>
                    <span className="font-mono text-white">
                      {meter?.unlimited ? "Unlimited" : (remaining ?? "…")} {!meter?.unlimited && <span className="text-white/40">/ {limit} left</span>}
                    </span>
                  </div>
                  <div className="mt-2.5 flex gap-1">
                    {meterBars(limit, meter?.unlimited ? limit : (remaining ?? 0)).map((on, i) => (
                      <span key={i} className={cn("h-1.5 flex-1 rounded-full", on ? "bg-accent-400" : "bg-white/10")} />
                    ))}
                  </div>
                  <p className="mt-2 text-[11.5px] text-white/40">{meter?.owner ? "Owner account: no limit, no wait." : access === "limit" ? "Premium has no limit." : "This one uses 1, however many clips it has."}</p>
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
              {!premiumOpen && <span className="shrink-0 text-[12px] font-medium text-accent-300">Soon</span>}
            </Link>
          )}
          </div>
          {gateway && <p className="text-center text-[12px] text-white/45">Sponsors keep every pack free. Thanks for waiting a few seconds.</p>}
        </section>
      </div>
    </div>
  );
}

/* ---------------- Helpers ---------------- */

const pad = (n: number) => String(n).padStart(2, "0");

/** Free limit kab bharega: "in 5h 12m" (din) / "on 1 Jan" (mahina). Mock: browser ka local time; asli reset server batayega */
/** Kya download ho raha hai: label (chip), detail (clips list) aur size */
function describe(pack: GatewayPack, picked: Clip[]) {
  if (pack.kitId) return { icon: <FileIcon className="size-3" />, label: `${pack.sourceTitle} file`, detail: null, size: pack.sizeText ?? "—" };
  if (pack.kind === "external") {
    return { icon: <ExternalLink className="size-3" />, label: `${pack.hostName} link`, detail: null, size: formatGb(pack.sizeGb) };
  }
  if (pack.kind === "library") {
    const noun = pack.noun ?? "clip", Noun = noun === "intro" ? "Intro" : "Clip";
    if (picked.length === 1) {
      return { icon: <Film className="size-3" />, label: `${Noun} ${pad(picked[0].n)}`, detail: `One original ${noun} file.`, size: formatMb(picked[0].sizeMb) };
    }
    if (picked.length > 1) {
      const mb = picked.reduce((s, c) => s + c.sizeMb, 0);
      const list = picked.map((c) => pad(c.n));
      const shown = list.length > 12 ? `${list.slice(0, 12).join(", ")} +${list.length - 12} more` : list.join(", ");
      return { icon: <FileArchive className="size-3" />, label: `${countOf(picked.length, noun)} · ZIP`, detail: `${Noun}s ${shown}`, size: formatMb(mb) };
    }
    return { icon: <FileArchive className="size-3" />, label: `Full ZIP · ${countOf(pack.clipCount ?? 0, noun)}`, detail: null, size: formatGb(pack.sizeGb) };
  }
  return { icon: <Film className="size-3" />, label: "Full video", detail: null, size: formatGb(pack.sizeGb) };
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

/**
 * Sponsor ki image / video hamesha poori 16:9. Badi screen pe height ki had: neeche pack ki details bhi usi screen mein
 * aayein, aur bagal wale text ko kam se kam ~300px mile (client, 1 Jan: 126px mein shabd beech se toot rahe the)
 */
const stageSize = "aspect-video w-full lg:h-[min(438px,34vw,max(240px,calc(100svh-460px)))] lg:w-auto";

/**
 * Sponsor ka bada hissa. Poora card sponsor ka link (nayi tab, click gina jaata hai). Video sponsor: loop nahi, controls
 * nahi (aage nahi badha sakte); countdown video ke time se (`onLeft`). Autoplay ruk jaaye toh "Play".
 * Aawaz ka button har video pe (client, 1 Jan): browser video sirf muted hi apne aap chalata hai.
 * Image / video na ho (L4 ka apna "Advertise" card): L4 mark wala panel.
 */
function SponsorStage({
  sponsor,
  videoMode,
  wait,
  counted,
  onLeft,
  onPaused,
  onFail,
}: {
  sponsor: GatewaySponsor;
  videoMode: boolean;
  wait: number;
  /** View tabhi gina jaaye jab sach mein download ka intezaar ho (guest ka preview nahi) */
  counted: boolean;
  onLeft: (n: number) => void;
  onPaused: (b: boolean) => void;
  onFail: () => void;
}) {
  const view = usePromoView("gateway", counted ? sponsor.id : null);
  const video = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [needsTap, setNeedsTap] = useState(false);

  useEffect(() => {
    const v = video.current;
    if (!videoMode || !v) return;
    // Muted autoplay aksar chal jaata hai; na chale (data saver, purana browser) toh user "Play" dabaye
    v.play().catch(() => setNeedsTap(true));
  }, [videoMode]);

  const tick = (v: HTMLVideoElement) => {
    const length = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : wait;
    onLeft(v.ended ? 0 : Math.max(1, Math.ceil(length - v.currentTime)));
  };

  const toggleSound = () => {
    const v = video.current;
    if (!v) return;
    // Seedha element pe bhi: iOS aawaz sirf click ke andar hi kholta hai
    v.muted = !muted;
    setMuted(!muted);
    if (v.paused && !v.ended) v.play().catch(() => {});
  };

  return (
    <div ref={view} className="relative mt-4">
      <a
        href={sponsor.href}
        target={sponsor.href.startsWith("/") ? undefined : "_blank"}
        rel="sponsored noopener"
        onClick={() => trackPromo("gateway", sponsor.id, "click")}
        className="group relative block overflow-hidden rounded-3xl border border-white/10 bg-[#0c0d0e] transition-colors hover:border-white/20 lg:grid lg:grid-cols-[auto_minmax(0,1fr)] lg:items-center"
      >
        <span suppressHydrationWarning className={cn("img-skeleton relative block overflow-hidden bg-ink-900", stageSize)}>
          {sponsor.video && videoMode ? (
            <video
              ref={video}
              src={sponsor.video}
              poster={(sponsor.image && mediaSrc(sponsor.image, 1280)) || sponsor.image || undefined}
              muted={muted}
              playsInline
              preload="auto"
              disablePictureInPicture
              onTimeUpdate={(e) => tick(e.currentTarget)}
              onLoadedMetadata={(e) => tick(e.currentTarget)}
              onEnded={() => onLeft(0)}
              onPlay={() => {
                setNeedsTap(false);
                onPaused(false);
              }}
              onPause={(e) => !e.currentTarget.ended && onPaused(true)}
              onError={onFail}
              className="absolute inset-0 size-full object-cover"
            />
          ) : sponsor.video ? (
            <video ref={video} src={sponsor.video} poster={(sponsor.image && mediaSrc(sponsor.image, 1280)) || sponsor.image || undefined} autoPlay muted={muted} loop playsInline className="absolute inset-0 size-full object-cover" />
          ) : sponsor.image ? (
            <Image src={sponsor.image} alt="" fill preload sizes="(min-width: 1024px) 60vw, 100vw" className="cfs-player-img object-cover" />
          ) : (
            <span className="absolute inset-0 grid place-items-center bg-[radial-gradient(90%_80%_at_80%_10%,rgb(195_239_46/0.16),transparent_60%),linear-gradient(160deg,#141708,#0b0c0d)]">
              <L4Mark className="h-[38%] w-auto opacity-25" />
            </span>
          )}
          <span className="absolute top-3 left-3 rounded-md bg-black/70 px-2 py-1 text-[11.5px] leading-none font-medium text-white/90">
            {sponsor.label}
          </span>
        </span>
        {/* Text image ke upar nahi (safed ad pe padha nahi jaata tha): phone pe neeche, badi screen pe bagal mein */}
        <span className="block min-w-0 p-4 sm:p-6">
          <span className="block max-w-xl font-display text-[clamp(1.2rem,1.7vw,1.7rem)] leading-tight break-words font-bold tracking-[-0.025em] text-white">{sponsor.title}</span>
          {sponsor.text && <span className="mt-2 hidden max-w-xl text-[14px] leading-relaxed text-white/65 sm:block">{sponsor.text}</span>}
          <span className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-[13px] font-semibold text-black transition-transform group-hover:-translate-y-0.5 sm:mt-4">
            {sponsor.cta} <ArrowUpRight className="size-3.5" />
          </span>
        </span>
      </a>

      {sponsor.video && (
        // Video ke upar wali khaali parat: button hamesha video ke kone mein, link ke andar nahi
        <span className={cn("pointer-events-none absolute top-0 left-0 z-20 flex items-end justify-end p-3", stageSize)}>
          <button
            type="button"
            onClick={toggleSound}
            aria-label={muted ? "Turn sound on" : "Turn sound off"}
            className="pointer-events-auto inline-flex h-10 items-center gap-2 rounded-full border border-white/20 bg-black/75 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-black"
          >
            {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4 text-accent-300" />}
            {muted ? "Turn on sound" : "Sound on"}
          </button>
        </span>
      )}
      {videoMode && needsTap && (
        <button
          type="button"
          onClick={() => video.current?.play().catch(() => onFail())}
          className={cn("absolute top-0 left-0 z-10 grid place-items-center rounded-3xl bg-black/40", stageSize)}
        >
          <span className="flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[14px] font-semibold text-black">
            <Play className="size-4 fill-current" /> Play to unlock your download
          </span>
        </button>
      )}
    </div>
  );
}
