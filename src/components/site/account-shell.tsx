"use client";

import { createContext, Suspense, useContext, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Check, Gem, ShieldCheck } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { DiscordIcon } from "@/components/ui/brand-icons";
import { UserAvatar, type SessionUser } from "@/components/layout/user-menu";
import { authClient, setWantsDiscordJoin, signInWithDiscord, wantsDiscordJoin } from "@/lib/auth-client";
import { useSiteData } from "./site-data";
import { uploadSections } from "@/lib/admin-nav";
import { useMeterView } from "./downloads-client";
import { meterBars, thisPeriod } from "@/lib/download-rules";
import { can, isActive, toAccess, uploadPermissions, type UploadPermission } from "@/lib/permissions";
import { cn, formatDay } from "@/lib/utils";
import { accountIcons, accountLinks } from "./site-nav";

/**
 * /account/* ka frame (12 Dec, client point 12). Session browser mein aata hai (pages static rehte
 * hain). Logged out → Discord login card. Logged in → upar account header, lg+ pe left nav,
 * phone pe tabs. Pages `useAccount()` se user lete hain.
 */

const AccountContext = createContext<SessionUser | null>(null);
export const useAccount = () => useContext(AccountContext)!;
/** Upload UI dikhana hai ya nahi: ek bhi upload permission on ho (asli check server pe) */
export const canUpload = (u: SessionUser) => (Object.keys(uploadPermissions) as UploadPermission[]).some((p) => can(toAccess(u), p));
/** Upload button kahan le jaaye: pehla form jiski ijazat hai */
export const firstUpload = (u: SessionUser) => uploadSections(toAccess(u))[0]?.href;

export function AccountShell({ children }: { children: React.ReactNode }) {
  const { data, isPending } = authClient.useSession();
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);

  // Phone pe tabs side-scroll hote hain: active tab beech mein laao (warna "My uploads" kinare pe kat jaata)
  useEffect(() => {
    const nav = navRef.current;
    const el = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (nav && el && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = el.offsetLeft - (nav.clientWidth - el.clientWidth) / 2;
  }, [pathname, data]);

  if (isPending) return <ShellSkeleton />;
  if (!data) return <LoginGate />;
  const user = data.user as SessionUser;

  return (
    <AccountContext.Provider value={user}>
      <div className="shell pt-8 sm:pt-10">
        <AccountHeader user={user} />
        <SuspendedNote user={user} />
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
          <nav ref={navRef} aria-label="Account" className="cfs-chips no-scrollbar relative -mx-(--gutter) overflow-x-auto px-(--gutter) lg:mx-0 lg:overflow-visible lg:px-0">
            <ul className="flex w-max gap-1 lg:sticky lg:top-28 lg:w-auto lg:flex-col">
              {accountLinks.map((l) => {
                const Icon = accountIcons[l.key];
                const on = pathname === l.href || (l.href !== "/account" && pathname.startsWith(l.href + "/"));
                return (
                  <li key={l.key}>
                    <Link
                      href={l.href}
                      aria-current={on ? "page" : undefined}
                      className={cn(
                        "flex h-10 items-center gap-2.5 rounded-xl px-3.5 text-[13.5px] whitespace-nowrap transition-colors",
                        on ? "bg-white/[0.07] font-medium text-white ring-1 ring-white/10" : "text-white/55 hover:bg-white/[0.04] hover:text-white",
                      )}
                    >
                      <Icon className={cn("size-4", on ? "text-accent-300" : "text-white/40")} />
                      {l.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div key={pathname} className="cfh-in min-w-0">
            {children}
          </div>
        </div>
      </div>
    </AccountContext.Provider>
  );
}

function SuspendedNote({ user }: { user: SessionUser }) {
  const access = toAccess(user);
  if (isActive(access)) return null;
  return (
    <p role="status" className="mt-4 rounded-xl border border-amber-300/20 bg-amber-300/[0.07] px-4 py-3 text-[13px] leading-relaxed text-amber-100">
      Your account is suspended{access.suspendedUntil && ` until ${formatDay(access.suspendedUntil)}`}. You can still browse the site. Think it&apos;s a
      mistake?{" "}
      <Link href="/contact" className="underline underline-offset-2">
        Contact us
      </Link>
      .
    </p>
  );
}

function AccountHeader({ user }: { user: SessionUser }) {
  const m = useMeterView(true);
  const { role } = toAccess(user);
  const since = user.createdAt ? new Date(user.createdAt).toLocaleDateString("en-GB", { month: "short", year: "numeric" }) : null;

  return (
    <header className="cfh-in flex flex-col gap-5 rounded-2xl border border-white/[0.07] bg-[#0c0d0e]/80 p-5 backdrop-blur-xl sm:flex-row sm:items-center sm:p-6">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <UserAvatar user={user} className="size-16 text-[22px] ring-2 ring-white/10" />
        <div className="min-w-0">
          <h1 className="truncate font-display text-[1.6rem] leading-tight font-bold tracking-[-0.025em]">{user.name}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px] text-white/45">
            <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] tracking-[0.08em] text-white/60 uppercase">{m.owner ? "Owner" : m.premium ? "Premium" : "Free plan"}</span>
            {role !== "user" && (
              <span className="inline-flex items-center gap-1 rounded-md bg-accent-400/12 px-1.5 py-0.5 font-mono text-[10px] tracking-[0.08em] text-accent-300 uppercase">
                <ShieldCheck className="size-3" />
                {role}
              </span>
            )}
            {since && <span>Member since {since}</span>}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-4 sm:border-l sm:border-white/[0.07] sm:pl-6">
        <div className="min-w-0 flex-1 sm:w-44 sm:flex-none">
          <p className="flex items-baseline justify-between text-[12px] text-white/50">
            {m.unlimited ? "Downloads" : "Free downloads"}
            <span className="font-mono text-[11px] text-white/85">
              {m.unlimited ? "Unlimited" : `${m.left ?? "…"}/${m.limit} ${thisPeriod[m.period]}`}
            </span>
          </p>
          <div className="mt-2 flex gap-1" aria-hidden>
            {meterBars(m.limit, m.unlimited ? m.limit : (m.left ?? 0)).map((on, i) => (
              <span key={i} className={cn("h-1.5 flex-1 rounded-full", on ? "bg-accent-400" : "bg-white/10")} />
            ))}
          </div>
        </div>
        <Link href="/premium" className="cfm-premium flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3 text-[12.5px] font-semibold">
          <Gem className="size-3.5" />
          Premium
        </Link>
      </div>
    </header>
  );
}

function LoginGate() {
  const [busy, setBusy] = useState(false);
  // Discord D2: server join ki tick (admin ne chalu kiya ho tab). Pasand browser mein yaad rehti hai
  const joinOffered = useSiteData().discordJoin;
  const [join, setJoin] = useState(wantsDiscordJoin); // login card browser mein session check ke baad hi dikhta hai
  return (
    <div className="shell grid min-h-[70svh] place-items-center py-16">
      <div className="cfh-in w-full max-w-md rounded-2xl border border-white/[0.08] bg-[#0c0d0e]/85 p-7 text-center backdrop-blur-xl">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-[#5865f2] text-white">
          <DiscordIcon className="size-7" />
        </span>
        <h1 className="mt-5 font-display text-[1.6rem] font-bold tracking-[-0.025em]">Your L4 account</h1>
        <p className="mt-2 text-[13.5px] leading-relaxed text-white/55">Log in with Discord to see your account. It takes one click, no new password.</p>
        <ul className="mx-auto mt-5 w-fit space-y-2 text-left">
          {["Your download history", "Saved packs", "Free downloads left today", "Requests and settings"].map((t) => (
            <li key={t} className="flex items-center gap-2.5 text-[13px] text-white/70">
              <Check className="size-4 text-accent-300" />
              {t}
            </li>
          ))}
        </ul>
        <Suspense>
          <LoginError />
        </Suspense>
        {joinOffered && (
          <label className="mx-auto mt-6 flex w-fit cursor-pointer items-center gap-2.5 text-left text-[13px] text-white/70">
            <input
              type="checkbox"
              checked={join}
              onChange={(e) => {
                setJoin(e.target.checked);
                setWantsDiscordJoin(e.target.checked);
              }}
              className="size-4 accent-[#c3ef2e]"
            />
            Also join the L4Packs Discord server
          </label>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            // /admin ne yahan bheja (guard.ts) → login ke baad wahin. Sirf yeh ek fixed jagah, koi bhi URL nahi.
            const fromAdmin = new URLSearchParams(window.location.search).get("from") === "admin";
            signInWithDiscord(fromAdmin ? "/admin" : undefined).catch(() => setBusy(false));
          }}
          className={cn(
            joinOffered ? "mt-4" : "mt-7",
            "flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#5865f2] text-[14px] font-semibold text-white transition-opacity disabled:opacity-60",
          )}
        >
          <DiscordIcon className="size-4" />
          {busy ? "Opening Discord…" : "Log in with Discord"}
        </button>
      </div>
    </div>
  );
}

/** Discord login se wapas error ke saath aaye (auth.ts ka errorURL) */
function LoginError() {
  const error = useSearchParams().get("error");
  if (!error) return null;
  return (
    <p role="alert" className="mt-6 rounded-xl border border-amber-300/20 bg-amber-300/[0.07] px-3.5 py-2.5 text-[13px] leading-relaxed text-amber-100">
      {error === "BANNED_USER" ? (
        <>
          This account is banned from L4Packs. Think it&apos;s a mistake?{" "}
          <Link href="/contact" className="underline underline-offset-2">
            Contact us
          </Link>
          .
        </>
      ) : (
        "The login didn't go through. Please try again."
      )}
    </p>
  );
}

function ShellSkeleton() {
  return (
    <div className="shell pt-8 sm:pt-10" aria-busy>
      <div className="h-[106px] animate-pulse rounded-2xl bg-white/[0.04]" />
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
        <div className="hidden space-y-2 lg:block">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-xl bg-white/[0.03]" />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-2xl bg-white/[0.03]" />
      </div>
    </div>
  );
}
