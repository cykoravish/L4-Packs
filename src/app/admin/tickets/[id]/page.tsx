import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { AdminHeading, Panel } from "@/components/admin/admin-bits";
import { AdminLink } from "@/components/admin/admin-link";
import { BackLink } from "@/components/admin/back-link";
import { DiscordAction } from "@/components/admin/discord-controls";
import { getTicketDetail } from "@/db/queries/tickets";
import { parseDbTime } from "@/db/types";
import { requireAdmin } from "@/lib/guard";
import { cn, countOf, formatDay, formatTime } from "@/lib/utils";
import { closeTicket } from "../actions";

export const metadata: Metadata = { title: "Support ticket" };

const when = (iso: string) => `${formatDay(iso)}, ${formatTime(iso)}`;
const dbWhen = (at: string) => when(parseDbTime(at).toISOString());

/** Ek ticket: kya poochha, kaun, aur band ho chuka ho toh poori baatcheet */
export default async function TicketPage({ params }: PageProps<"/admin/tickets/[id]">) {
  const actor = await requireAdmin("ticket.manage");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const d = await getTicketDetail(actor, id);
  if (!d) notFound();
  const t = d.ticket;
  const open = t.status === "open";

  return (
    <>
      <BackLink href={open ? "/admin/tickets" : "/admin/tickets?status=closed"}>Support tickets</BackLink>
      <AdminHeading
        title={t.subject}
        text={`#${t.id} · ${t.topicLabel} · opened ${dbWhen(t.created_at)}${open ? "" : ` · closed by ${t.closed_by}${t.closed_at ? `, ${dbWhen(t.closed_at)}` : ""}`}`}
      />
      <div className="mt-6 grid items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel title={open ? "Chat" : `Saved chat (${countOf(d.messages.length, "message")})`}>
          {open ? (
            <p className="text-[13px] leading-relaxed text-white/60">The chat is still in Discord. It&apos;s saved here when the ticket is closed.</p>
          ) : d.messages.length ? (
            <ol className="grid gap-3">
              {d.messages.map((m, i) => (
                <li key={i} className={cn("rounded-xl border px-3 py-2.5", m.bot ? "border-white/[0.05] bg-white/[0.015]" : "border-white/[0.08] bg-white/[0.03]")}>
                  <p className="text-[12px] text-white/45">
                    <span className={cn("font-medium", m.bot ? "text-white/55" : "text-white/85")}>{m.author}</span> · {when(m.at)}
                  </p>
                  {m.text && <p className="mt-1 text-[13.5px] leading-relaxed wrap-anywhere whitespace-pre-wrap text-white/85">{m.text}</p>}
                  {m.files.map((f) => (
                    <a key={f} href={f} target="_blank" rel="noreferrer" className="mt-1 block truncate text-[12.5px] text-accent-300 hover:text-accent-200">
                      {f.split("?")[0].split("/").pop()}
                    </a>
                  ))}
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-[13px] text-white/60">No chat was saved (the channel was already gone).</p>
          )}
        </Panel>

        <div className="grid gap-4">
          <Panel title="Ticket">
            <dl className="grid gap-2.5 text-[13px]">
              <div>
                <dt className="text-white/45">From</dt>
                <dd className="text-white/90">
                  {t.discord_name}{" "}
                  {d.account ? (
                    <AdminLink href={`/admin/users/${d.account.id}`} className="text-accent-300 hover:text-accent-200">
                      (L4Packs account)
                    </AdminLink>
                  ) : (
                    <span className="text-white/45">(no L4Packs account)</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-white/45">What they wrote</dt>
                <dd className="leading-relaxed wrap-anywhere whitespace-pre-wrap text-white/85">{t.details}</dd>
              </div>
              {t.link && (
                <div>
                  <dt className="text-white/45">Link</dt>
                  <dd className="wrap-anywhere text-white/85">{t.link}</dd>
                </div>
              )}
              {t.claimed_by && (
                <div>
                  <dt className="text-white/45">Claimed by</dt>
                  <dd className="text-white/85">{t.claimed_by}</dd>
                </div>
              )}
            </dl>
            {open && (
              <div className="mt-4 grid gap-3">
                {d.channelUrl && (
                  <a href={d.channelUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-accent-300 hover:text-accent-200">
                    Open the ticket in Discord <ExternalLink className="size-3.5" />
                  </a>
                )}
                <DiscordAction label="Close ticket" busyLabel="Closing…" action={closeTicket.bind(null, t.id)} />
                <p className="text-[12px] leading-relaxed text-white/45">Saves the chat, deletes the channel and tells the member by DM.</p>
              </div>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
