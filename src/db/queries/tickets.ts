import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { ActionError, type Actor } from "@/lib/guard";
import { can } from "@/lib/permissions";
import { botReady, type DiscordEnv } from "@/lib/discord/api";
import { closeTicketCore, getTicket, topicOf, type TicketRow, type TranscriptLine } from "@/lib/discord/tickets";
import { getDb } from "../d1";
import { getDiscordSettings } from "./discord";

// Admin → Support tickets (`ticket.manage`). Tickets Discord mein khulte hain (lib/discord/tickets.ts), yahan list,
// transcript (R2 FILES) aur admin se band karna.

export const TICKETS_PER_PAGE = 30;

const need = (actor: Actor) => {
  if (!can(actor, "ticket.manage")) throw new ActionError("forbidden", "You can't handle support tickets.");
};

export type TicketItem = TicketRow & { topicLabel: string; total: number };

export async function listTickets(actor: Actor, o: { status: "open" | "closed"; topic: string | null; page: number }) {
  need(actor);
  const db = await getDb();
  const [list, counts] = await db.batch([
    db
      .prepare(
        `SELECT id, discord_user_id, discord_name, user_id, topic, subject, details, link, status, channel_id, claimed_by, closed_by, transcript_key, messages,
                created_at, closed_at, COUNT(*) OVER() AS total
         FROM tickets WHERE status = ?1 AND (?2 IS NULL OR topic = ?2) ORDER BY id DESC LIMIT ?3 OFFSET ?4`,
      )
      .bind(o.status, o.topic, TICKETS_PER_PAGE, (o.page - 1) * TICKETS_PER_PAGE),
    db.prepare("SELECT status, count(*) AS n FROM tickets GROUP BY status"),
  ]);
  const by = Object.fromEntries((counts.results as { status: string; n: number }[]).map((r) => [r.status, r.n]));
  const items = (list.results as (TicketRow & { total: number })[]).map((t) => ({ ...t, topicLabel: topicOf(t.topic)?.label ?? t.topic }));
  return { items, total: items[0]?.total ?? 0, counts: { open: by.open ?? 0, closed: by.closed ?? 0 } };
}

export async function getTicketDetail(actor: Actor, id: number) {
  need(actor);
  const db = await getDb();
  const t = await getTicket(db, id);
  if (!t) return null;
  const s = await getDiscordSettings();
  let messages: TranscriptLine[] = [];
  if (t.transcript_key) {
    const { env } = await getCloudflareContext({ async: true });
    const obj = await (env as { FILES?: R2Bucket }).FILES?.get(t.transcript_key);
    if (obj) messages = ((await obj.json()) as { messages?: TranscriptLine[] }).messages ?? [];
  }
  const account = t.user_id ? await db.prepare("SELECT id, name FROM users WHERE id = ?1").bind(t.user_id).first<{ id: string; name: string }>() : null;
  return {
    ticket: { ...t, topicLabel: topicOf(t.topic)?.label ?? t.topic },
    messages,
    account,
    channelUrl: t.status === "open" && t.channel_id && s.guildId ? `https://discord.com/channels/${s.guildId}/${t.channel_id}` : null,
  };
}

/** Admin se band (member gaayab ho, ya channel kisi ne delete kar diya) */
export async function closeTicketAsAdmin(actor: Actor, id: number) {
  need(actor);
  const db = await getDb();
  const t = await getTicket(db, id);
  if (!t) throw new ActionError("invalid", "That ticket doesn't exist.");
  if (t.status !== "open") throw new ActionError("invalid", "This ticket is already closed.");
  const { env } = await getCloudflareContext({ async: true });
  const e = env as DiscordEnv & { DB: D1Database; FILES?: R2Bucket };
  if (!botReady(e)) throw new ActionError("invalid", "The bot isn't connected.");
  const done = await closeTicketCore({ ...e, DB: db }, await getDiscordSettings(), t, actor.name);
  if (!done) throw new ActionError("invalid", "This ticket is already closed.");
  await db
    .prepare("INSERT INTO audit_log (actor_id, actor_name, action, target_type, target_id, target_label, details) VALUES (?1, ?2, 'ticket.close', 'ticket', ?3, ?4, ?5)")
    .bind(actor.id, actor.name, String(t.id), `#${t.id} ${t.subject}`.slice(0, 120), JSON.stringify({ note: `${topicOf(t.topic)?.label ?? t.topic} · by ${t.discord_name}` }))
    .run();
}
