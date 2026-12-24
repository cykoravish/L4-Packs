// Request forums (client, 21 Dec: "request forums with relevant tags"). Har request (website ya Discord) ek post:
// tags = status (Queued / Cutting / Up on L4 / Can't do) + type + category. +1 button post mein.
// Layout 3: priority requests (L4 Premium, server boosters) #priority-requests forum mein, baaki #requests mein.
// Status ya votes badle toh bot post update karta hai (cron, admin action, vote button). Done / rejected = post band
// (archive + lock). Request delete = post bhi delete. Members naya post nahi bana sakte, sirf form se. Next import nahi.

import { discordApi, DiscordError, type DiscordEnv } from "./api";
import { categoryTag, kindTags, statusTags } from "./blueprint";
import { brand, DARK } from "./brand";
import { buttons, linkButton, SITE } from "./links";
import { cut, type Message } from "./search";
import type { DiscordSettings } from "./settings";
import { requestKinds, statusLabel, type RequestKind, type RequestStatus } from "../request-rules";

type Env = DiscordEnv & { DB: D1Database };

const MAX_TRIES = 5;
const kindLabel = Object.fromEntries(requestKinds) as Record<RequestKind, string>;

export type RequestRow = {
  id: number;
  title: string;
  source: string;
  kind: RequestKind;
  details: string;
  votes: number;
  status: RequestStatus;
  priority: number;
  reason: string | null;
  packId: number | null;
  categoryId: string | null;
  category: string | null;
};

const REQUEST_SQL = `SELECT r.id, r.title, r.source_name AS source, r.kind, r.details, r.votes, r.status, r.priority, r.reject_reason AS reason,
    r.pack_id AS packId, r.category_id AS categoryId, c.label AS category
  FROM requests r LEFT JOIN categories c ON c.id = r.category_id`;

export const getRequestRow = (db: D1Database, id: number) => db.prepare(`${REQUEST_SQL} WHERE r.id = ?1`).bind(id).first<RequestRow>();

/** Discord pe jo dikhna chahiye uski chhaap: badle toh post update */
export const syncKey = (r: Pick<RequestRow, "status" | "votes" | "priority">) => `${r.status}:${r.votes}:${r.priority}`;

/** Request ka card (forum post ka pehla message, ya forum band ho toh channel mein) */
const finished = (st: RequestStatus) => st === "done" || st === "rejected";

export function requestCardOf(r: RequestRow): Message {
  const open = r.status === "open";
  const lines = [
    [r.category, r.kind === "either" ? "Scenepack or clip pack" : kindLabel[r.kind], r.priority ? "Priority" : null].filter(Boolean).join(" · "),
    r.details ? `> ${cut(r.details, 300).replace(/\n/g, "\n> ")}` : null,
    r.status === "rejected" && r.reason ? `**Why not:** ${cut(r.reason, 300)}` : null,
  ].filter(Boolean);
  return {
    embeds: [
      brand(
        {
          title: cut(`${r.title}${r.source ? ` · ${r.source}` : ""}`, 250),
          url: `${SITE}/request`,
          ...(finished(r.status) && { color: DARK }),
          description: lines.join("\n"),
          fields: [
            { name: "Status", value: statusLabel[r.status], inline: true },
            { name: "Votes", value: String(r.votes), inline: true },
          ],
        },
        { footer: open ? "Press +1 if you want it too. Most voted gets cut first." : "Votes are closed for this one." },
      ),
    ],
    components: buttons(
      open && { type: 2, style: 1, label: `+1 (${r.votes})`, custom_id: `req:vote:${r.id}` },
      r.status === "done" && r.packId ? linkButton("Get it", `${SITE}/pack/${r.packId}`) : linkButton("See the queue", `${SITE}/request`),
    ),
  };
}

/** Request kis forum mein: priority (aur #priority-requests bana ho) = wahan, baaki #requests */
const inPriority = (r: Pick<RequestRow, "priority">, s: DiscordSettings) => Boolean(r.priority && s.channels.priorityRequests);
export const forumOf = (r: Pick<RequestRow, "priority">, s: DiscordSettings) => (inPriority(r, s) ? s.channels.priorityRequests : s.channels.requests);

/** Tags us forum ke jisme post sach mein hai (priority baad mein badle toh bhi post wahi rehta hai) */
function tagsFor(r: RequestRow, s: DiscordSettings, forumId: string | null | undefined) {
  const keys = [statusTags[r.status].key];
  if (r.kind !== "either") keys.push(kindTags[r.kind].key);
  if (r.categoryId) keys.push(categoryTag(r.categoryId, "").key);
  const map = forumId && forumId === s.channels.priorityRequests ? s.priorityTags : s.forumTags;
  return keys.map((k) => map[k]).filter((x): x is string => Boolean(x)).slice(0, 5);
}

/** Forum list mein post ke neeche dikhne wali line (embed wahan "Click to see attachment" dikhta hai). Votes nahi: woh embed mein */
const postContent = (r: RequestRow) =>
  cut([r.category, r.kind === "either" ? null : kindLabel[r.kind], r.details.replace(/\s+/g, " ").trim() || null].filter(Boolean).join(" · ") || "Pack request", 300);

const threadName = (r: RequestRow) => cut(`${r.title}${r.source ? ` · ${r.source}` : ""}`, 100);
const errText = (e: unknown) => (e instanceof DiscordError ? `Discord ${e.status}: ${e.message}` : String((e as Error)?.message ?? e)).slice(0, 300);

/** Status badalne pe post mein ek line (forum ki activity bhi dikhe) */
function statusNote(r: RequestRow) {
  if (r.status === "in-progress") return { content: "**This one is being cut now.**" };
  if (r.status === "done")
    return { content: "**It's up on L4Packs.**", components: buttons(linkButton("Get it", r.packId ? `${SITE}/pack/${r.packId}` : `${SITE}/search?q=${encodeURIComponent(r.title)}`)) };
  if (r.status === "rejected") return { content: `**We can't do this one.**${r.reason ? `\n**Why:** ${cut(r.reason, 500)}` : ""}` };
  return { content: "**Back in the queue.**" };
}

/**
 * Ek request ka post banao. Row pehle "claim" (INSERT … DO NOTHING / failed → posting), do saath chalein toh bhi ek post.
 * Jawab: thread id, ya null (forum band, pehle se bana, ya fail).
 */
export async function createRequestPost(env: Env, s: DiscordSettings, requestId: number): Promise<string | null> {
  if (!s.forum || !s.channels.requests) return null;
  const db = env.DB;
  const claim = await db
    .prepare(
      `INSERT INTO discord_request_posts (request_id) VALUES (?1)
       ON CONFLICT (request_id) DO UPDATE SET status = 'posting', updated_at = CURRENT_TIMESTAMP
       WHERE discord_request_posts.status = 'failed' AND discord_request_posts.attempts < ${MAX_TRIES}`,
    )
    .bind(requestId)
    .run();
  if (!claim.meta.changes) return null;
  const r = await getRequestRow(db, requestId);
  if (!r) {
    await db.prepare("DELETE FROM discord_request_posts WHERE request_id = ?1").bind(requestId).run();
    return null;
  }
  try {
    const card = requestCardOf(r);
    const forumId = forumOf(r, s)!;
    const thread = await discordApi<{ id: string }>(env, "POST", `/channels/${forumId}/threads`, {
      name: threadName(r),
      applied_tags: tagsFor(r, s, forumId),
      message: { ...card, content: postContent(r), allowed_mentions: { parse: [] } },
    });
    await db
      .prepare("UPDATE discord_request_posts SET thread_id = ?2, status = 'posted', synced = ?3, forum_id = ?4, error = NULL, updated_at = CURRENT_TIMESTAMP WHERE request_id = ?1")
      .bind(requestId, thread.id, syncKey(r), forumId)
      .run();
    // Pehle hi done / rejected: post band
    if (finished(r.status)) await discordApi(env, "PATCH", `/channels/${thread.id}`, { archived: true, locked: true }).catch(() => undefined);
    return thread.id;
  } catch (e) {
    console.error("[discord] request post", requestId, errText(e));
    await db
      .prepare("UPDATE discord_request_posts SET status = 'failed', attempts = attempts + 1, error = ?2, updated_at = CURRENT_TIMESTAMP WHERE request_id = ?1")
      .bind(requestId, errText(e))
      .run();
    return null;
  }
}

/** Post ko request jaisa karo (status / votes / priority badle) */
async function updatePost(env: Env, s: DiscordSettings, r: RequestRow, threadId: string, synced: string, forum: string | null) {
  const [before, , priority] = synced.split(":");
  // Purana post (forum_id nahi likha): thread ka parent ek baar padho aur yaad rakho
  let forumId = forum;
  if (!forumId) {
    forumId = (await discordApi<{ parent_id?: string | null }>(env, "GET", `/channels/${threadId}`)).parent_id ?? null;
    if (forumId) await env.DB.prepare("UPDATE discord_request_posts SET forum_id = ?2 WHERE request_id = ?1").bind(r.id, forumId).run();
  }
  const tags = tagsFor(r, s, forumId);
  const card = { ...requestCardOf(r), content: postContent(r), allowed_mentions: { parse: [] } };
  if (before === r.status) {
    // Sirf votes / priority. Band post ko pehle kholna padta hai (archived thread edit nahi hota)
    const closed = finished(r.status);
    if (closed) await discordApi(env, "PATCH", `/channels/${threadId}`, { archived: false });
    await discordApi(env, "PATCH", `/channels/${threadId}/messages/${threadId}`, card);
    if (closed || priority !== String(r.priority)) await discordApi(env, "PATCH", `/channels/${threadId}`, { applied_tags: tags, ...(closed && { archived: true, locked: true }) });
    return;
  }
  await discordApi(env, "PATCH", `/channels/${threadId}`, { applied_tags: tags, archived: false, locked: false });
  await discordApi(env, "PATCH", `/channels/${threadId}/messages/${threadId}`, card);
  await discordApi(env, "POST", `/channels/${threadId}/messages`, { ...statusNote(r), allowed_mentions: { parse: [] } });
  if (finished(r.status)) await discordApi(env, "PATCH", `/channels/${threadId}`, { archived: true, locked: true });
}

/**
 * Cron + admin actions: naye posts, badli hui requests, delete hui requests. Ek run mein `limit` kaam
 * (har kaam 1-4 calls, Workers Free ki 50 calls ki had: runDiscordJobs dekho).
 * Forum chalu karte waqt purani khuli requests bhi dheere-dheere post ho jaati hain.
 */
export async function syncRequestForum(env: Env, s: DiscordSettings, limit = 4) {
  const out = { posted: 0, updated: 0, removed: 0 };
  if (!s.forum || !s.channels.requests || limit < 1) return out;
  const db = env.DB;
  let left = limit;

  // 1. Delete hui requests ke post
  const { results: gone } = await db
    .prepare("SELECT p.request_id AS id, p.thread_id AS thread FROM discord_request_posts p LEFT JOIN requests r ON r.id = p.request_id WHERE r.id IS NULL LIMIT ?1")
    .bind(left)
    .all<{ id: number; thread: string | null }>();
  for (const g of gone) {
    if (g.thread) await discordApi(env, "DELETE", `/channels/${g.thread}`, undefined, "L4Packs: request deleted").catch((e) => console.error("[discord] request post delete", errText(e)));
    await db.prepare("DELETE FROM discord_request_posts WHERE request_id = ?1").bind(g.id).run();
    out.removed++;
    left--;
  }
  if (left < 1) return out;

  // 2. Badli hui
  const { results: changed } = await db
    .prepare(
      `SELECT p.request_id AS id, p.thread_id AS thread, p.synced, p.forum_id AS forum FROM discord_request_posts p JOIN requests r ON r.id = p.request_id
       WHERE p.status = 'posted' AND p.thread_id IS NOT NULL AND p.synced <> (r.status || ':' || r.votes || ':' || r.priority)
       ORDER BY p.updated_at LIMIT ?1`,
    )
    .bind(left)
    .all<{ id: number; thread: string; synced: string; forum: string | null }>();
  for (const c of changed) {
    left--;
    const r = await getRequestRow(db, c.id);
    if (!r) continue;
    // Pehle chhaap likho: beech mein vote aaye toh agla run phir pakdega
    const moved = await db
      .prepare("UPDATE discord_request_posts SET synced = ?2, updated_at = CURRENT_TIMESTAMP WHERE request_id = ?1 AND synced = ?3")
      .bind(c.id, syncKey(r), c.synced)
      .run();
    if (!moved.meta.changes) continue;
    try {
      await updatePost(env, s, r, c.thread, c.synced, c.forum);
      out.updated++;
    } catch (e) {
      console.error("[discord] request post update", c.id, errText(e));
      // Post Discord mein delete kar diya gaya: dobara banao
      if (e instanceof DiscordError && e.status === 404) await db.prepare("DELETE FROM discord_request_posts WHERE request_id = ?1").bind(c.id).run();
      else await db.prepare("UPDATE discord_request_posts SET synced = ?2, error = ?3 WHERE request_id = ?1").bind(c.id, c.synced, errText(e)).run();
    }
  }
  if (left < 1) return out;

  // 3. Naye (aur fail hue, 10 min baad)
  const { results: fresh } = await db
    .prepare(
      `SELECT r.id FROM requests r LEFT JOIN discord_request_posts p ON p.request_id = r.id
       WHERE r.status IN ('open', 'in-progress')
         AND (p.request_id IS NULL OR (p.status = 'failed' AND p.attempts < ${MAX_TRIES} AND p.updated_at <= datetime('now', '-10 minutes')))
       ORDER BY r.priority DESC, r.id LIMIT ?1`,
    )
    .bind(left)
    .all<{ id: number }>();
  for (const f of fresh) if (await createRequestPost(env, s, f.id)) out.posted++;
  return out;
}

/** Discord ke +1 button ne post khud update kiya: chhaap bhi likh do (cron dobara na kare) */
export const markSynced = (db: D1Database, r: RequestRow, threadId: string | undefined) =>
  threadId ? db.prepare("UPDATE discord_request_posts SET synced = ?2, updated_at = CURRENT_TIMESTAMP WHERE request_id = ?1 AND thread_id = ?3").bind(r.id, syncKey(r), threadId).run() : null;

/** Request ka post (link ke liye) */
export const postOf = (db: D1Database, requestId: number) =>
  db.prepare("SELECT thread_id AS thread FROM discord_request_posts WHERE request_id = ?1 AND status = 'posted'").bind(requestId).first<{ thread: string | null }>();

/** Admin page: forum ki halat */
export async function forumStats(db: D1Database) {
  const [counts, problems] = await db.batch([
    db.prepare("SELECT status, count(*) AS n FROM discord_request_posts GROUP BY status"),
    db.prepare(
      `SELECT p.request_id AS id, r.title, p.error, p.updated_at AS at FROM discord_request_posts p LEFT JOIN requests r ON r.id = p.request_id
       WHERE p.status = 'failed' OR p.error IS NOT NULL ORDER BY p.updated_at DESC LIMIT 5`,
    ),
  ]);
  const by = Object.fromEntries((counts.results as { status: string; n: number }[]).map((r) => [r.status, r.n]));
  const waiting = await db
    .prepare("SELECT count(*) AS n FROM requests r WHERE r.status IN ('open', 'in-progress') AND NOT EXISTS (SELECT 1 FROM discord_request_posts p WHERE p.request_id = r.id)")
    .first<{ n: number }>();
  return {
    posted: by.posted ?? 0,
    failed: by.failed ?? 0,
    waiting: waiting?.n ?? 0,
    problems: problems.results as { id: number; title: string | null; error: string | null; at: string }[],
  };
}
