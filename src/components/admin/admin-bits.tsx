import type { Role, UserStatus } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { AdminLink as Link } from "./admin-link";

/** Admin pages ke chhote blocks. Site ka hi look, par shaant: koi bada animation ya glow nahi. */

export function AdminHeading({ title, text, action }: { title: string; text?: string; action?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="font-display text-[clamp(1.5rem,2.4vw,1.9rem)] leading-tight font-bold tracking-[-0.03em] wrap-anywhere">
          {title}
        </h1>
        {text && <p className="mt-1 text-[13.5px] leading-relaxed text-white/55">{text}</p>}
      </div>
      {action}
    </header>
  );
}

type PanelProps = { title: string; text?: string; action?: React.ReactNode; children: React.ReactNode };

export function Panel({ title, text, action, children }: PanelProps) {
  return (
    <section className="min-w-0 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-[14.5px] font-semibold">{title}</h2>
        {action}
      </div>
      {text && <p className="mt-0.5 text-[12.5px] text-white/55">{text}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

type StatCardProps = { icon: React.ReactNode; label: string; value?: number | string; note: string; href?: string; className?: string };

/** `value` na ho toh "—": abhi track nahi hota (0 likhna galat hota) */
export function StatCard({ icon, label, value, note, href, className }: StatCardProps) {
  const style = cn("flex min-w-0 flex-col rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4", href && "transition-colors hover:border-white/20", className);
  const body = (
    <>
      <p className="flex items-center gap-2 text-[12.5px] text-white/65 [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-white/40">
        {icon}
        {label}
      </p>
      <p
        className={cn(
          "mt-2.5 font-display text-[1.75rem] leading-none font-bold tracking-[-0.03em] tabular-nums",
          value === undefined && "text-white/30",
        )}
      >
        {value === undefined ? "—" : typeof value === "number" ? value.toLocaleString("en-US") : value}
      </p>
      <p className="mt-auto pt-2.5 text-[12px] leading-snug text-white/50">{note}</p>
    </>
  );
  if (!href) return <div className={style}>{body}</div>;
  return (
    <Link href={href} className={style}>
      {body}
    </Link>
  );
}

const tagStyle: Record<string, string> = {
  owner: "bg-accent-400/12 text-accent-300",
  staff: "bg-accent-400/12 text-accent-300",
  creator: "bg-white/[0.08] text-white/75",
  suspended: "bg-amber-300/12 text-amber-200",
  banned: "bg-rose-400/12 text-rose-200",
};

/** Banned / suspended ho toh wahi dikhta hai, warna role. Normal user ke liye kuch nahi. */
export function RoleTag({ role, status = "active" }: { role: Role; status?: UserStatus }) {
  const label = status === "active" ? role : status;
  if (label === "user") return null;
  return (
    <span className={cn("shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-medium capitalize", tagStyle[label])}>{label}</span>
  );
}

type Activity = { id: number; actor: string; text: string; target: string | null; note: string | null; when: string };

/** Audit log ki lines. `showTarget` band: user ke apne page pe naam baar-baar likhne ki zarurat nahi */
export function ActivityList({ items, empty, showTarget = true }: { items: Activity[]; empty: string; showTarget?: boolean }) {
  if (!items.length) return <p className="text-[13px] leading-relaxed text-white/55">{empty}</p>;
  return (
    <ul className="space-y-3">
      {items.map((a) => (
        <li key={a.id} className="flex items-baseline gap-3 text-[13px]">
          <div className="min-w-0 flex-1 text-white/60 wrap-anywhere">
            <b className="font-medium text-white/90">{a.actor}</b> {a.text}{" "}
            {a.target !== null && (showTarget ? <b className="font-medium text-white/90">{a.target}</b> : "this account")}
            {a.note && <p className="mt-0.5 text-[12px] leading-relaxed text-white/50">{a.note}</p>}
          </div>
          <span className="shrink-0 font-mono text-[11px] text-white/50">{a.when}</span>
        </li>
      ))}
    </ul>
  );
}
