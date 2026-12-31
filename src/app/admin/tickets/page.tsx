import type { Metadata } from "next";
import { AdminHeading } from "@/components/admin/admin-bits";
import { AdminLink as Link } from "@/components/admin/admin-link";
import { FilterChips, listHref, ListToolbar, Pager, parsePage } from "@/components/admin/list-controls";
import { EmptyState } from "@/components/admin/member-list";
import { listTickets, TICKETS_PER_PAGE } from "@/db/queries/tickets";
import { parseDbTime } from "@/db/types";
import { ticketTopics } from "@/lib/discord/tickets";
import { requireAdmin } from "@/lib/guard";
import { countOf, formatDay, formatTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Support tickets" };

const PATH = "/admin/tickets";

const when = (at: string) => {
  const iso = parseDbTime(at).toISOString();
  return `${formatDay(iso)}, ${formatTime(iso)}`;
};

/** Discord ke support tickets (D5): khule + band, topic se filter */
export default async function TicketsPage({ searchParams }: PageProps<"/admin/tickets">) {
  const actor = await requireAdmin("ticket.manage");
  const params = await searchParams;
  const status = params.status === "closed" ? "closed" : "open";
  const topic = ticketTopics.find((t) => t.id === params.topic)?.id ?? null;
  const page = parsePage(params.page);
  const { items, total, counts } = await listTickets(actor, { status, topic, page });
  const keep = { status: status === "closed" ? "closed" : null };

  return (
    <>
      <AdminHeading title="Support tickets" text="Opened from #support in Discord. Each one is a private channel; closing it saves the chat here." />
      <ListToolbar
        chips={
          <FilterChips
            label="Ticket status"
            items={[
              { label: "Open", href: PATH, on: status === "open", count: counts.open },
              { label: "Closed", href: listHref(PATH, { status: "closed" }), on: status === "closed", count: counts.closed },
            ]}
          />
        }
      >
        <FilterChips
          label="Topic"
          items={[
            { label: "All topics", href: listHref(PATH, keep), on: !topic },
            ...ticketTopics.map((t) => ({ label: t.label, href: listHref(PATH, { ...keep, topic: t.id }), on: topic === t.id })),
          ]}
        />
      </ListToolbar>
      <div className="mt-5">
        {items.length ? (
          <ul className="divide-y divide-white/[0.06] rounded-2xl border border-white/[0.07] bg-white/[0.02]">
            {items.map((t) => (
              <li key={t.id}>
                <Link href={`${PATH}/${t.id}`} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-3 transition-colors hover:bg-white/[0.03]">
                  <span className="text-[12px] text-white/40 tabular-nums">#{t.id}</span>
                  <span className="min-w-0 flex-1 truncate text-[14px] text-white/90">{t.subject}</span>
                  <span className="text-[12.5px] text-white/55">{t.topicLabel}</span>
                  <span className="basis-full text-[12px] text-white/45 sm:basis-auto">
                    {t.discord_name} · {when(t.status === "closed" && t.closed_at ? t.closed_at : t.created_at)}
                    {t.status === "open" && t.claimed_by ? ` · ${t.claimed_by} is on it` : ""}
                    {t.status === "closed" ? ` · ${countOf(t.messages, "message")}` : ""}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : status === "open" ? (
          <EmptyState title="No open tickets" text="When a member opens a ticket in #support, it shows up here." />
        ) : (
          <EmptyState title="No closed tickets yet" text="Closed tickets and their saved chats show up here." />
        )}
      </div>
      <Pager page={page} pages={Math.ceil(total / TICKETS_PER_PAGE)} href={(p) => listHref(PATH, { ...keep, topic, page: p > 1 ? p : null })} />
    </>
  );
}
