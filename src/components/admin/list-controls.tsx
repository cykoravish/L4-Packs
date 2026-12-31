import { cn } from "@/lib/utils";
import { AdminLink as Link, LinkPending } from "./admin-link";

// Admin ki har list (Users, Audit log, aage content / requests) ke filter chips + paging ek jaise.

/** `path?a=b` banata hai; khaali values URL mein nahi jaati */
export function listHref(path: string, params: Record<string, string | number | null | undefined>) {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) s.set(k, String(v));
  return s.size ? `${path}?${s}` : path;
}

/** ?page= → 1 ya upar ka poora number, kuch bhi ajeeb aaye toh 1 */
export const parsePage = (v: unknown) => Math.min(Math.max(1, Math.trunc(Number(v)) || 1), 10_000);
/** ?q= → saaf text. `?q=a&q=b` array deta hai, woh ignore */
export const parseQuery = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 100) : "");

/**
 * Har list ke upar ek hi patti: kaun si list (status) left mein, search right mein. Baaki filters neeche.
 * Phone pe search sabse upar, phir chips.
 */
export function ListToolbar({ chips, search, children, className }: { chips: React.ReactNode; search?: React.ReactNode; children?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("mt-6 space-y-3", className)}>
      <div className="flex flex-col gap-3 lg:flex-row-reverse lg:items-start lg:justify-between lg:gap-6">
        {search && <div className="flex flex-wrap gap-2 lg:shrink-0 lg:flex-nowrap">{search}</div>}
        <div className="min-w-0 lg:mr-auto">{chips}</div>
      </div>
      {children}
    </div>
  );
}

export function FilterChips({ label, items }: { label: string; items: { label: string; href: string; on: boolean; count?: number }[] }) {
  return (
    <nav aria-label={label} className="cfs-chips no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:px-0 lg:flex-wrap lg:overflow-visible lg:[animation:none] lg:[mask-image:none]">
      {items.map((i) => (
        <Link
          key={i.label}
          href={i.href}
          scroll={false}
          aria-current={i.on ? "true" : undefined}
          className={cn(
            "relative flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-[13px] transition-colors",
            i.on ? "bg-accent-400 font-semibold text-on-accent" : "bg-white/[0.04] text-white/65 hover:bg-white/[0.08] hover:text-white",
          )}
        >
          {i.label}
          {i.count !== undefined && (
            <span className={cn("text-[12px] tabular-nums", i.on ? "text-on-accent/70" : "text-white/45")}>{i.count}</span>
          )}
          <LinkPending />
        </Link>
      ))}
    </nav>
  );
}

export function Pager({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-3 text-[13px] text-white/55">
      <PageLink href={page > 1 ? href(page - 1) : null}>Previous</PageLink>
      <span className="tabular-nums">
        Page {page} of {pages}
      </span>
      <PageLink href={page < pages ? href(page + 1) : null}>Next</PageLink>
    </nav>
  );
}

function PageLink({ href, children }: { href: string | null; children: React.ReactNode }) {
  const style = "relative inline-flex h-10 items-center rounded-xl border px-4";
  if (!href) return <span className={cn(style, "border-white/[0.06] text-white/30")}>{children}</span>;
  return (
    <Link href={href} className={cn(style, "border-white/12 text-white/80 transition-colors hover:border-white/30 hover:text-white")}>
      {children}
      <LinkPending />
    </Link>
  );
}
