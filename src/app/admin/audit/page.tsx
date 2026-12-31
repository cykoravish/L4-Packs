import type { Metadata } from "next";
import { X } from "lucide-react";
import { AdminHeading } from "@/components/admin/admin-bits";
import { AdminLink as Link } from "@/components/admin/admin-link";
import { AdminSearch } from "@/components/admin/admin-search";
import { FilterChips, listHref, ListToolbar, Pager, parsePage, parseQuery } from "@/components/admin/list-controls";
import { EmptyState } from "@/components/admin/member-list";
import { AUDIT_PER_PAGE, isAuditType, listAudit, type AuditItem, type AuditType } from "@/db/queries/audit";
import { getUserDetail } from "@/db/queries/users";
import { requireAdmin } from "@/lib/guard";
import { formatDay, formatTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Audit log" };

const PATH = "/admin/audit";
const typeLabels: [AuditType, string][] = [
  ["all", "Everything"],
  ["access", "Roles and permissions"],
  ["status", "Suspensions and bans"],
  ["logout", "Log outs"],
  ["application", "Applications"],
  ["content", "Content"],
  ["requests", "Requests and reports"],
  ["sponsors", "Sponsors"],
];

/** Kisne, kab, kya badla (client spec §18). Sirf padhne ke liye: yahan se kuch badalta ya mitta nahi. */
export default async function AuditPage({ searchParams }: PageProps<"/admin/audit">) {
  await requireAdmin("owner");
  const params = await searchParams;
  const type = isAuditType(params.type) ? params.type : "all";
  const q = parseQuery(params.q);
  const page = parsePage(params.page);
  const userId = parseQuery(params.user) || null;

  const [{ items, total }, user] = await Promise.all([
    listAudit({ type, q, userId, limit: AUDIT_PER_PAGE, page }),
    userId ? getUserDetail(userId) : null,
  ]);
  const typeParam = (t: AuditType) => (t === "all" ? null : t);
  const filtered = type !== "all" || !!q || !!userId;

  return (
    <>
      <AdminHeading title="Audit log" text="Every change your team makes, with who did it and when. Nothing here can be edited or removed." />

      <ListToolbar
        chips={
          <FilterChips
            label="Filter by kind of change"
            items={typeLabels.map(([t, label]) => ({ label, href: listHref(PATH, { type: typeParam(t), q, user: userId }), on: t === type }))}
          />
        }
        search={<AdminSearch q={q} path={PATH} keep={{ type: typeParam(type), user: userId }} label="Search the audit log" placeholder="Name of anyone involved" />}
      >
        {userId && (
          <p className="flex items-center gap-2 text-[13px] text-white/60">
            <span className="min-w-0 truncate">
              Changes made to <b className="font-medium text-white">{user?.name ?? "this account"}</b>
            </span>
            <Link
              href={listHref(PATH, { type: typeParam(type), q })}
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2 text-white/70 transition-colors hover:bg-white/[0.06] hover:text-white"
            >
              <X className="size-3.5" /> Show everyone
            </Link>
          </p>
        )}
      </ListToolbar>

      <div className="mt-5">
        {items.length ? (
          <div className="space-y-6">
            {byDay(items).map(([day, rows]) => (
              <section key={day}>
                <h2 className="text-[13px] font-medium text-white/60">{day}</h2>
                <ul className="mt-2 divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02]">
                  {rows.map((a) => (
                    <AuditRow key={a.id} a={a} />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ) : filtered ? (
          <EmptyState title="No changes match" text="Try another name or kind of change." />
        ) : (
          <EmptyState title="Nothing logged yet" text="When you or your staff change a role, suspend someone or log them out, it shows up here." />
        )}
      </div>

      <Pager
        page={page}
        pages={Math.ceil(total / AUDIT_PER_PAGE)}
        href={(p) => listHref(PATH, { type: typeParam(type), q, user: userId, page: p > 1 ? p : null })}
      />
      {items.length > 0 && <p className="mt-4 text-[12px] text-white/50">Times are in India time (IST).</p>}
    </>
  );
}

function AuditRow({ a }: { a: AuditItem }) {
  const person = "font-medium text-white underline-offset-2 hover:underline";
  return (
    <li className="flex items-baseline gap-4 px-4 py-3 text-[13.5px]">
      <div className="min-w-0 flex-1 leading-relaxed text-white/60 wrap-anywhere">
        <Link href={`/admin/users/${a.actorId}`} className={person}>
          {a.actor}
        </Link>{" "}
        {a.text}{" "}
        {a.target &&
          (a.targetHref ? (
            <Link href={a.targetHref} className={person}>
              {a.target}
            </Link>
          ) : (
            <b className="font-medium text-white">{a.target}</b>
          ))}
        {a.note && <p className="mt-0.5 text-[12.5px] text-white/55">{a.note}</p>}
      </div>
      <time dateTime={a.at} className="shrink-0 text-[12.5px] text-white/50 tabular-nums">
        {formatTime(a.at)}
      </time>
    </li>
  );
}

/** Rows pehle se naye → purane hain, toh bas din badalte hi naya group */
function byDay(items: AuditItem[]) {
  const today = formatDay(new Date().toISOString());
  const yesterday = formatDay(new Date(Date.now() - 86_400_000).toISOString());
  const groups: [string, AuditItem[]][] = [];
  for (const a of items) {
    const day = formatDay(a.at);
    const label = day === today ? "Today" : day === yesterday ? "Yesterday" : day;
    const last = groups.at(-1);
    if (last?.[0] === label) last[1].push(a);
    else groups.push([label, [a]]);
  }
  return groups;
}
