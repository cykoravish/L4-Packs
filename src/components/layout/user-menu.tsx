"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { Gem, LayoutDashboard, LogOut, ShieldCheck } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { DiscordIcon } from "@/components/ui/brand-icons";
import { accountIcons, accountLinks } from "@/components/site/site-nav";
import { authClient, signInWithDiscord } from "@/lib/auth-client";
import { useMeter } from "@/components/site/downloads-client";
import { meterBars, thisPeriod } from "@/lib/download-rules";
import { canOpenAdmin, toAccess } from "@/lib/permissions";
import { cn } from "@/lib/utils";


/**
 * Navbar ka login: logged out → "Log in" (Discord), logged in → avatar + chhota menu.
 * Session browser mein aata hai (useSession → /api/auth/get-session), server pe nahi, taaki saare
 * pages static / cached hi rahein.
 */
export function UserMenu() {
  const { data, isPending, refetch } = authClient.useSession();
  const [busy, setBusy] = useState(false);

  if (isPending) return <span className="size-9 animate-pulse rounded-full bg-white/[0.06]" aria-hidden />;

  if (!data) {
    return (
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          signInWithDiscord().catch(() => setBusy(false));
        }}
        className="flex h-9 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 text-[12.5px] font-medium text-white/80 transition-colors hover:bg-white/[0.06] hover:text-white disabled:opacity-60"
        aria-label="Log in with Discord"
      >
        <DiscordIcon className={cn("size-4", busy && "animate-pulse")} />
        <span className="whitespace-nowrap">{busy ? "Opening…" : "Log in"}</span>
      </button>
    );
  }

  return <AccountMenu user={data.user} refresh={refetch} />;
}

export type SessionUser = {
  name: string;
  email: string;
  image?: string | null;
  createdAt?: Date | string;
  // Permissions wale fields: seedha mat padho, toAccess(user) + can() use karo (lib/permissions.ts)
  role?: string | null;
  permissions?: string | null;
  status?: string | null;
  suspendedUntil?: string | null;
};

function AccountMenu({ user, refresh }: { user: SessionUser; refresh: () => void }) {
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // bahar click ya Esc → band
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const access = toAccess(user);
  const { role } = access;
  const item =
    "flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] text-white/80 transition-colors hover:bg-white/[0.06] hover:text-white";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          // Tab khula tha aur beech mein role badla: menu kholte hi taaza role
          if (!open) refresh();
          setOpen(!open);
        }}
        className="grid size-9 place-items-center rounded-full ring-1 ring-white/15 transition-[box-shadow] hover:ring-accent-400/60"
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <UserAvatar user={user} className="size-7" />
      </button>

      <div
        role="menu"
        className={cn(
          "glass-strong absolute top-full right-0 mt-2 w-64 origin-top-right rounded-2xl p-1.5 transition-[opacity,scale,translate] duration-300 ease-(--ease-out-expo)",
          open ? "visible translate-y-0 scale-100 opacity-100" : "invisible -translate-y-1 scale-[0.97] opacity-0",
        )}
      >
        <div className="flex items-center gap-3 px-2.5 py-2">
          <UserAvatar user={user} className="size-9" />
          <div className="min-w-0">
            <p className="truncate text-[13.5px] font-semibold text-white">{user.name}</p>
            <p className="truncate font-mono text-[10.5px] text-(--subtle)">{user.email}</p>
          </div>
        </div>
        {role !== "user" && (
          <p className="mx-2.5 mb-1 inline-flex items-center gap-1 rounded-full bg-accent-500/15 px-2 py-0.5 font-mono text-[10px] tracking-[0.12em] text-accent-200 uppercase ring-1 ring-accent-400/25">
            <ShieldCheck className="size-3" />
            {role}
          </p>
        )}
        <FreeMeter />
        <div className="my-1 h-px bg-white/[0.07]" />
        {/* Account pages (client point 12): link dabao → menu band */}
        <nav onClick={(e) => (e.target as Element).closest("a") && setOpen(false)}>
          {accountLinks.map((l) => {
            const Icon = accountIcons[l.key];
            return (
              <Fragment key={l.key}>
                <Link href={l.href} role="menuitem" className={item}>
                  <Icon className="size-4 text-white/50" />
                  {l.label}
                </Link>
                {/* Client spec §1: Admin Panel, Profile ke theek neeche */}
                {l.key === "profile" && canOpenAdmin(access) && (
                  <Link href="/admin" role="menuitem" className={item}>
                    <LayoutDashboard className="size-4 text-accent-300" />
                    Admin Panel
                  </Link>
                )}
              </Fragment>
            );
          })}
        </nav>
        <div className="my-1 h-px bg-white/[0.07]" />
        <button
          type="button"
          role="menuitem"
          disabled={signingOut}
          onClick={async () => {
            setSigningOut(true);
            await authClient.signOut();
            setSigningOut(false);
            setOpen(false);
          }}
          className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] text-white/80 transition-colors hover:bg-white/[0.06] hover:text-white disabled:opacity-60"
        >
          <LogOut className="size-4" />
          {signingOut ? "Signing out…" : "Sign out"}
        </button>
      </div>
    </div>
  );
}

/**
 * Free plan ka meter: is period mein kitne downloads bache (server se, /api/download/meter).
 * Premium: "Premium · unlimited". Menu khulte hi aata hai (menu sirf login ke baad).
 */
function FreeMeter() {
  const meter = useMeter(true);
  if (!meter) return <div className="mx-1 mt-1 h-[86px] animate-pulse rounded-xl bg-white/[0.03]" />;
  if (meter.unlimited) {
    return <div className="mx-1 mt-1 rounded-xl border border-accent-400/25 bg-accent-400/[0.06] p-2.5 text-[12px] text-accent-200">{meter.owner ? "Owner · unlimited downloads, no wait" : "Premium · unlimited downloads"}</div>;
  }
  const freeLimit = meter.limit;
  const left = Math.max(0, freeLimit - meter.used);
  const when = thisPeriod[meter.period];
  return (
    <div className="mx-1 mt-1 rounded-xl border border-white/[0.07] bg-white/[0.025] p-2.5">
      <div className="flex items-baseline justify-between text-[12px]">
        <span className="text-white/55">Free plan</span>
        <span className="font-mono text-[11px] text-white/80">
          {left} of {freeLimit} left {when}
        </span>
      </div>
      <div className="mt-2 flex gap-1" aria-hidden>
        {meterBars(freeLimit, left).map((on, i) => (
          <span key={i} className={cn("h-1 flex-1 rounded-full", on ? "bg-accent-400" : "bg-white/10")} />
        ))}
      </div>
      <Link href="/premium" className="mt-2.5 flex items-center gap-1.5 text-[12px] font-medium text-accent-300 hover:text-accent-200">
        <Gem className="size-3.5" />
        Go unlimited with Premium
      </Link>
    </div>
  );
}

export function UserAvatar({ user, className }: { user: Pick<SessionUser, "name" | "image">; className?: string }) {
  if (user.image) {
    // Discord CDN ki chhoti avatar, next/image ki zarurat nahi
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={user.image} alt="" referrerPolicy="no-referrer" className={cn("rounded-full object-cover", className)} />;
  }
  return (
    <span className={cn("grid place-items-center rounded-full bg-accent-gradient text-[12px] font-bold text-on-accent", className)}>
      {user.name.slice(0, 1).toUpperCase()}
    </span>
  );
}
