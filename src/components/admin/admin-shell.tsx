"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  ArrowUpRight,
  AudioLines,
  Award,
  Blend,
  ChartColumn,
  ClipboardCheck,
  CloudUpload,
  Download,
  Film,
  Flag,
  DatabaseBackup,
  Gauge,
  Gem,
  GraduationCap,
  HardDrive,
  Image as ImageIcon,
  Inbox,
  KeyRound,
  Layers,
  LayoutDashboard,
  Library,
  LifeBuoy,
  Mail,
  Megaphone,
  Menu,
  MessageSquarePlus,
  Mic,
  Music,
  ScrollText,
  Settings,
  Timer,
  Tags,
  TrendingUp,
  Upload,
  Users,
  X,
} from "lucide-react";
import { NavProgress } from "@/components/layout/nav-progress";
import { UserMenu } from "@/components/layout/user-menu";
import { DiscordIcon } from "@/components/ui/brand-icons";
import { Logo } from "@/components/ui/logo";
import type { AdminKey, AdminNavGroup, Waiting } from "@/lib/admin-nav";
import type { Role } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { RoleTag } from "./admin-bits";
import { AdminLink as Link } from "./admin-link";

const icons: Record<AdminKey, React.ComponentType<{ className?: string }>> = {
  overview: LayoutDashboard,
  upload: CloudUpload,
  content: Layers,
  sources: Library,
  genres: Tags,
  approvals: ClipboardCheck,
  requests: MessageSquarePlus,
  reports: Flag,
  users: Users,
  creators: Award,
  applications: Inbox,
  roles: KeyRound,
  tickets: LifeBuoy,
  downloads: Download,
  premium: Gem,
  sponsors: Megaphone,
  gateway: Timer,
  analytics: ChartColumn,
  messages: Mail,
  storage: HardDrive,
  usage: Gauge,
  backups: DatabaseBackup,
  discord: DiscordIcon,
  audit: ScrollText,
  settings: Settings,
  "upload.pack": Film,
  "upload.music": Music,
  "upload.sfx": AudioLines,
  "upload.voice-line": Mic,
  "upload.picture": ImageIcon,
  "upload.overlay": Blend,
  "upload.tutorial": GraduationCap,
  "my-uploads": Upload,
  "my-stats": TrendingUp,
};

const isOn = (href: string, pathname: string) =>
  pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`));
/** Owner ka ek hi "Upload" item hai: saare upload forms pe on rahe */
const isCurrent = (i: { key: AdminKey; href: string }, pathname: string) => isOn(i.key === "upload" ? "/admin/upload" : i.href, pathname);

/** Chhoti screen pe neeche ke items (Settings, Discord) chhupe hote hain: khula hua item hamesha dikhe */
function showCurrent(box?: HTMLElement | null) {
  const on = box?.querySelector<HTMLElement>("[aria-current=page]");
  if (!box || !on) return;
  const top = on.getBoundingClientRect().top - box.getBoundingClientRect().top;
  if (top < 0 || top + on.offsetHeight > box.clientHeight) box.scrollTop += top - box.clientHeight / 2;
}

const FRESH_FOR = 60_000;
/**
 * Sidebar ki ginti. Layout page badalne pe dobara nahi chalta, isliye 1 min se purani ginti chhote se API se
 * taazi hoti hai (page badla ya tab pe wapas aaye). Koi action hua toh server se nayi `first` aati hai.
 */
function useWaiting(first: Waiting, pathname: string): Waiting {
  const [now, setNow] = useState({ first, counts: first });
  if (now.first !== first) setNow({ first, counts: first });
  const at = useRef(0);
  useEffect(() => {
    at.current = Date.now();
  }, [first]);
  useEffect(() => {
    const load = async () => {
      if (document.hidden || Date.now() - at.current < FRESH_FOR) return;
      at.current = Date.now();
      const counts = await fetch("/api/admin/waiting").then((r) => (r.ok ? (r.json() as Promise<Waiting>) : null)).catch(() => null);
      if (counts) setNow((n) => ({ ...n, counts }));
    };
    load();
    document.addEventListener("visibilitychange", load);
    return () => document.removeEventListener("visibilitychange", load);
  }, [pathname]);
  return now.counts;
}

/**
 * Admin panel ka frame: lg+ pe left sidebar (tika hua), usse chhoti screen pe top bar + drawer.
 * Drawer native <dialog> hai: focus andar rehta hai aur Esc se band, dono browser khud karta hai.
 */
export function AdminShell({ nav, role, waiting, children }: { nav: AdminNavGroup[]; role: Role; waiting: Waiting; children: React.ReactNode }) {
  const pathname = usePathname();
  const counts = useWaiting(waiting, pathname);
  const anyWaiting = nav.some((g) => g.items.some((i) => counts[i.key]));
  const drawer = useRef<HTMLDialogElement>(null);
  const current = nav.flatMap((g) => g.items.map((i) => ({ ...i, group: g.title }))).find((i) => isCurrent(i, pathname));

  // Page badla (link, browser back) → drawer band
  useEffect(() => {
    drawer.current?.close();
  }, [pathname]);

  // Tablet ghuma ke screen lg ho jaaye: drawer chhup jaata, par peeche ka page phir bhi locked rehta
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 1024px)");
    const onWide = () => wide.matches && drawer.current?.close();
    wide.addEventListener("change", onWide);
    return () => wide.removeEventListener("change", onWide);
  }, []);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[256px_minmax(0,1fr)]">
      <a
        href="#admin-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-lg focus:bg-accent-400 focus:px-3 focus:py-2 focus:text-[13px] focus:font-semibold focus:text-on-accent"
      >
        Skip to content
      </a>
      <NavProgress />

      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-white/[0.07] bg-ink-900 lg:flex">
        <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-white/[0.06] px-4">
          <Logo />
          <RoleTag role={role} />
        </div>
        <NavList nav={nav} pathname={pathname} waiting={counts} />
      </aside>

      <dialog
        ref={drawer}
        id="admin-drawer"
        aria-label="Admin menu"
        // Dialog khud pe click = bahar (backdrop) click; kisi link pe click = kaam ho gaya
        onClick={(e) => {
          if (e.target === e.currentTarget || (e.target as Element).closest("a")) e.currentTarget.close();
        }}
        className="adm-drawer"
      >
        <div className="flex h-full flex-col">
          <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-white/[0.06] pr-2 pl-4">
            <Logo />
            <RoleTag role={role} />
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => drawer.current?.close()}
              className="ml-auto grid size-11 place-items-center rounded-xl text-white/70 transition-colors hover:text-white"
            >
              <X className="size-5" />
            </button>
          </div>
          <NavList nav={nav} pathname={pathname} waiting={counts} />
        </div>
      </dialog>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-40 flex h-14 shrink-0 items-center gap-3 border-b border-white/[0.06] bg-[#08090a]/90 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
          <button
            type="button"
            aria-label={anyWaiting ? "Open menu, something is waiting for you" : "Open menu"}
            aria-haspopup="dialog"
            aria-controls="admin-drawer"
            onClick={() => {
              drawer.current?.showModal();
              // Band dialog ka koi size nahi hota, isliye scroll khulne ke baad
              showCurrent(drawer.current?.querySelector("nav"));
            }}
            className="relative grid size-10 shrink-0 place-items-center rounded-xl border border-white/12 text-white/80 transition-colors hover:border-white/30 lg:hidden"
          >
            <Menu className="size-[18px]" />
            {anyWaiting && <span aria-hidden className="absolute -top-1 -right-1 size-2.5 rounded-full bg-accent-400 ring-2 ring-[#08090a]" />}
          </button>
          <p className="min-w-0 flex-1 truncate text-[13.5px] text-white/50">
            {current?.group && <span className="max-sm:hidden">{current.group} / </span>}
            <span className="font-medium text-white/90">{current?.label ?? "Admin panel"}</span>
          </p>
          <Link
            href="/"
            className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-[12.5px] text-white/65 transition-colors hover:bg-white/[0.05] hover:text-white"
          >
            View site
            <ArrowUpRight className="size-3.5" />
          </Link>
          <UserMenu />
        </header>
        <main
          id="admin-main"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 outline-none sm:px-6 sm:py-8 lg:px-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}

function NavList({ nav, pathname, waiting }: { nav: AdminNavGroup[]; pathname: string; waiting: Waiting }) {
  const list = useRef<HTMLElement>(null);
  useEffect(() => showCurrent(list.current), [pathname]);
  return (
    <nav ref={list} aria-label="Admin" className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-3 pt-3 pb-6 [scrollbar-color:rgb(255_255_255/0.14)_transparent] [scrollbar-width:thin]">
      {nav.map((g) => (
        <div key={g.title}>
          {g.title && <h2 className="mb-0.5 px-3 text-[12px] font-medium text-white/45">{g.title}</h2>}
          <ul className="space-y-px">
            {g.items.map((i) => {
              const Icon = icons[i.key];
              const on = isCurrent(i, pathname);
              const count = waiting[i.key];
              // Phone pe 44px ki row (ungli ke liye), desktop pe 34px
              const row = "flex h-11 items-center gap-2.5 rounded-xl px-3 text-[13.5px] lg:h-[34px]";
              return (
                <li key={i.key}>
                  {i.ready ? (
                    <Link
                      href={i.href}
                      aria-current={on ? "page" : undefined}
                      className={cn(
                        row,
                        "transition-colors",
                        on ? "bg-white/[0.08] font-medium text-white" : "text-white/65 hover:bg-white/[0.04] hover:text-white",
                      )}
                    >
                      <Icon className={cn("size-4 shrink-0", on ? "text-accent-300" : "text-white/45")} />
                      <span className="min-w-0 flex-1 truncate">{i.label}</span>
                      {!!count && (
                        <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-accent-400/15 px-1.5 text-[11px] font-semibold text-accent-300 tabular-nums">
                          {count > 99 ? "99+" : count}
                          <span className="sr-only"> waiting</span>
                        </span>
                      )}
                    </Link>
                  ) : (
                    <span className={cn(row, "cursor-default text-white/45")}>
                      <Icon className="size-4 shrink-0 text-white/25" />
                      <span className="min-w-0 flex-1 truncate">{i.label}</span>
                      <span className="text-[11px] text-white/40">Soon</span>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
