import "server-only";
import { ActionError, type Actor } from "@/lib/guard";
import { MESSAGE_MAX, messageTopics, type MessageInput, type MessageTopic } from "@/lib/message-rules";
import { isOwner } from "@/lib/permissions";
import { getDb } from "../d1";
import { parseDbTime } from "../types";
import { invalid, text } from "./clean";

// Contact form ke messages: site se aate hain (login zaroori nahi), sirf owner padhta hai.

/** Ek ghante mein ek jagah se itne, aur poori site se ek din mein itne. Spam se DB ya inbox na bhare */
const PER_HOUR = 5;
const PER_DAY = 200;

export async function addMessage(raw: MessageInput, senderHash: string) {
  const topic = raw.topic;
  if (typeof topic !== "string" || !Object.hasOwn(messageTopics, topic)) throw invalid("Choose a topic.");
  const name = text(raw.name, "Your name", 80).replace(/\s+/g, " ");
  const email = text(raw.email, "Your email", 200);
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)) throw invalid("That email address doesn't look right.");
  const message = text(raw.message, "Your message", MESSAGE_MAX);

  const db = await getDb();
  const [, saved] = await db.batch([
    db.prepare("UPDATE messages SET sender_hash = NULL WHERE sender_hash IS NOT NULL AND created_at < datetime('now', '-1 day')"),
    // Ginti INSERT ke andar hi: ek saath 20 request aayein tab bhi limit nahi tootti
    db
      .prepare(
        `INSERT INTO messages (topic, name, email, message, sender_hash)
         SELECT ?1, ?2, ?3, ?4, ?5
         WHERE (SELECT count(*) FROM messages WHERE sender_hash = ?5 AND created_at > datetime('now', '-1 hour')) < ${PER_HOUR}
           AND (SELECT count(*) FROM messages WHERE created_at > datetime('now', '-1 day')) < ${PER_DAY}`,
      )
      .bind(topic, name, email, message, senderHash),
  ]);
  if (!saved.meta.changes) throw invalid("Too many messages were sent. Please try again later, or email us instead.");
  return { topic, name, email, message };
}

function ownerOnly(actor: Actor) {
  if (!isOwner(actor)) throw new ActionError("forbidden", "Only the owner can do this.");
}

export const MESSAGES_PER_PAGE = 25;
export type MessageStatus = "new" | "done";
type Row = { id: number; topic: MessageTopic; name: string; email: string; message: string; status: MessageStatus; created_at: string };
export type SiteMessage = Omit<Row, "created_at"> & { at: string };

export async function listMessages(actor: Actor, { status, page }: { status: MessageStatus; page: number }) {
  ownerOnly(actor);
  const db = await getDb();
  const [rows, counts] = await db.batch([
    db
      .prepare("SELECT id, topic, name, email, message, status, created_at FROM messages WHERE status = ?1 ORDER BY id DESC LIMIT ?2 OFFSET ?3")
      .bind(status, MESSAGES_PER_PAGE, (page - 1) * MESSAGES_PER_PAGE),
    db.prepare("SELECT status, count(*) AS n FROM messages GROUP BY status"),
  ]);
  const count = (s: MessageStatus) => (counts.results as { status: MessageStatus; n: number }[]).find((c) => c.status === s)?.n ?? 0;
  return {
    items: (rows.results as Row[]).map<SiteMessage>(({ created_at, ...r }) => ({ ...r, at: parseDbTime(created_at).toISOString() })),
    counts: { new: count("new"), done: count("done") },
  };
}

export async function setMessageStatus(actor: Actor, id: number, status: MessageStatus) {
  ownerOnly(actor);
  if (status !== "new" && status !== "done") throw invalid("That can't be saved.");
  const db = await getDb();
  await db.prepare("UPDATE messages SET status = ?2 WHERE id = ?1").bind(Number(id), status).run();
}

export async function deleteMessage(actor: Actor, id: number) {
  ownerOnly(actor);
  const db = await getDb();
  await db.prepare("DELETE FROM messages WHERE id = ?1").bind(Number(id)).run();
}
