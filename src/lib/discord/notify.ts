// Discord D4: request / application ka status badle toh member ko bot ka DM. Next import nahi (worker + Next dono).
//
// Kaise: website ka action (status badla) usi db.batch mein discord_dms mein row daalta hai (queueRequestDms /
// queueApplicationDm), message wahin ban jaata hai. Bhejna baad mein: admin action ke baad (waitUntil) aur har
// 10 min cron. Discord band ho, member ke DM band hon ya bot server mein na ho: website ka kaam phir bhi poora.
// Member DM band kar sakta hai: DM ka "Stop these DMs" button ya Account → Settings (discord_prefs.dms = 0).

import { discordApi, DiscordError, type DiscordEnv } from "./api";
import { buttons, linkButton, packUrl, SITE } from "./links";
import type { DiscordSettings } from "./settings";
import { brand } from "./brand";
import type { RequestStatus } from "../request-rules";

type Env = DiscordEnv & { DB: D1Database };

const MAX_TRIES = 5;
const BACKOFF = [10, 60, 360, 1440];
/** Ek request ke "done" pe +1 wale bhi DM paate hain, par itne tak (spam na lage, queue chhoti rahe) */
const MAX_VOTERS = 200;

/** Admin ka switch on hai aur member ne DM band nahi kiye (SQL, batch ke andar hi check) */
const WANTS = (user: string) =>
  `coalesce(json_extract((SELECT value FROM settings WHERE key = 'discord'), '$.dms'), 0) = 1
   AND NOT EXISTS (SELECT 1 FROM discord_prefs dp WHERE dp.user_id = ${user} AND dp.dms = 0)`;

const stopButton = { type: 2, style: 2, label: "Stop these DMs", custom_id: "dm:off" };
const footer = { text: "L4Packs · Turn these off any time: button below or Account → Settings" };

type Msg = { embeds: unknown[]; components: unknown[] };

const msg = (title: string, description: string, link: [string, string] | null): Msg => ({
  embeds: [brand({ title, description, footer: { ...footer, icon_url: "https://l4packs.com/apple-icon.png" } })],
  components: buttons(link && linkButton(link[0], link[1]), stopButton),
});

/* ---------------- Requests ---------------- */

export type RequestInfo = { id: number; title: string; source: string; userId: string | null };

const who = (r: RequestInfo) => `**${r.title}**${r.source ? ` · ${r.source}` : ""}`;

function requestMessage(r: RequestInfo, status: RequestStatus, opts: { reason?: string | null; packId?: number | null; voter?: boolean }): Msg | null {
  const getIt: [string, string] = opts.packId ? ["Get it on L4Packs", packUrl(opts.packId)] : ["Find it on L4Packs", `${SITE}/search?q=${encodeURIComponent(r.title)}`];
  if (status === "in-progress") return msg("We're cutting your request", `${who(r)} is being cut right now. You'll get another DM when it's up.`, ["See the queue", `${SITE}/request`]);
  if (status === "done")
    return opts.voter
      ? msg("A request you +1'd is up", `${who(r)} is on L4Packs now. Thanks for voting!`, getIt)
      : msg("Your request is up", `${who(r)} is on L4Packs now. Enjoy the edit!`, getIt);
  if (status === "rejected") return msg("About your request", `We can't do ${who(r)} right now.\n\n**Why:** ${opts.reason ?? "No reason given."}`, ["Request something else", `${SITE}/request`]);
  return null;
}

/**
 * Status badalne ke batch mein jodo. Pehle is request ke purane (abhi tak na gaye) DM chhod do, phir naya:
 * maangne wale ko, aur "done" pe +1 walon ko bhi. Reopen (open) = koi DM nahi.
 */
export function queueRequestDms(db: D1Database, r: RequestInfo, status: RequestStatus, opts: { reason?: string | null; packId?: number | null } = {}): D1PreparedStatement[] {
  const out = [db.prepare("UPDATE discord_dms SET status = 'skipped' WHERE kind = 'request' AND ref_id = ?1 AND status = 'pending'").bind(r.id)];
  const mine = requestMessage(r, status, opts);
  if (!mine) return out;
  if (r.userId)
    out.push(
      db
        .prepare(`INSERT INTO discord_dms (user_id, kind, ref_id, body) SELECT ?1, 'request', ?2, ?3 WHERE ${WANTS("?1")}`)
        .bind(r.userId, r.id, JSON.stringify(mine)),
    );
  if (status === "done") {
    const voters = requestMessage(r, status, { ...opts, voter: true });
    out.push(
      db
        .prepare(
          `INSERT INTO discord_dms (user_id, kind, ref_id, body)
           SELECT v.user_id, 'request', ?1, ?2 FROM request_votes v
           WHERE v.request_id = ?1 AND v.user_id <> coalesce(?3, '') AND ${WANTS("v.user_id")}
           ORDER BY v.created_at LIMIT ${MAX_VOTERS}`,
        )
        .bind(r.id, JSON.stringify(voters), r.userId),
    );
  }
  return out;
}

/* ---------------- Creator + moderator applications ---------------- */

export function queueApplicationDm(db: D1Database, a: { id: number; userId: string; kindLabel: string; moderator: boolean; team?: boolean }, decision: { approved: true } | { approved: false; reason: string; reapplyDays: number }) {
  const again = decision.approved ? "" : `**Why:** ${decision.reason}\n\nYou can apply again in ${decision.reapplyDays} days.`;
  // Team server pe access chalu ho tabhi uska zikr
  const team = a.team ? " You can join the private L4 team server from there too." : "";
  // Moderator ka alag text (pehle inhe bhi "creator" likha jaata tha). Reject pe link nahi: form Discord ke #apply mein hai
  const body = a.moderator
    ? decision.approved
      ? msg("You're an L4 moderator now", "Your moderator application was approved. Welcome to the staff! Your role and permissions on the L4Packs server update by themselves in a few minutes." + team, ["Open the staff panel", `${SITE}/admin`])
      : msg("About your moderator application", `Your moderator application wasn't approved this time.\n\n${again}`, null)
    : decision.approved
    ? msg("You're an L4 creator now", `Your application for **${a.kindLabel}** was approved. Upload from the creator panel on the website.${team}`, ["Open the creator panel", `${SITE}/admin`])
    : msg(
        "About your creator application",
        `Your application for **${a.kindLabel}** wasn't approved this time.\n\n${again}`,
        ["Creator page", `${SITE}/creators/apply`],
      );
  // Sirf tab jab isi batch mein faisla sach mein save hua (beech mein kisi aur ne decide kiya toh DM nahi)
  return db
    .prepare(
      `INSERT INTO discord_dms (user_id, kind, ref_id, body) SELECT ?1, 'application', ?2, ?3
       WHERE (SELECT status FROM creator_applications WHERE id = ?2) = ?4 AND ${WANTS("?1")}`,
    )
    .bind(a.userId, a.id, JSON.stringify(body), decision.approved ? "approved" : "rejected");
}

/* ---------------- Member ki pasand ---------------- */

export async function dmsOn(db: D1Database, userId: string) {
  const row = await db.prepare("SELECT dms FROM discord_prefs WHERE user_id = ?1").bind(userId).first<{ dms: number }>();
  return row?.dms !== 0;
}

/** DM on / off. Off pe jo DM abhi line mein hain woh bhi nahi jaate */
export function setDms(db: D1Database, userId: string, on: boolean) {
  return db.batch([
    db
      .prepare(
        `INSERT INTO discord_prefs (user_id, dms) VALUES (?1, ?2)
         ON CONFLICT (user_id) DO UPDATE SET dms = ?2, updated_at = CURRENT_TIMESTAMP`,
      )
      .bind(userId, on ? 1 : 0),
    db.prepare("UPDATE discord_dms SET status = 'skipped' WHERE user_id = ?1 AND status = 'pending' AND ?2 = 0").bind(userId, on ? 1 : 0),
  ]);
}

/* ---------------- Bhejna ---------------- */

type Row = { id: number; user_id: string; body: string; attempts: number; discordId: string | null; dms: number | null; channel: string | null };

const errorText = (e: unknown) => (e instanceof DiscordError ? `Discord ${e.status}: ${e.message}` : String((e as Error)?.message ?? e)).slice(0, 300);

/**
 * Line ke kuch DM bhejo. Ek DM = 1 call (DM channel yaad rehta hai), pehli baar 2.
 * Workers Free ki 50 calls wali had: bulane wala `limit` chhota rakhta hai.
 */
export async function processDmQueue(env: Env, s: DiscordSettings, limit: number) {
  const out = { sent: 0, failed: 0, skipped: 0 };
  if (!s.dms || limit < 1) return out;
  const claim = crypto.randomUUID();
  await env.DB.prepare(
    `UPDATE discord_dms SET claim = ?1, claimed_at = CURRENT_TIMESTAMP
     WHERE id IN (SELECT id FROM discord_dms WHERE status = 'pending' AND next_try <= CURRENT_TIMESTAMP
                    AND (claim IS NULL OR claimed_at < datetime('now', '-5 minutes')) ORDER BY id LIMIT ?2)`,
  )
    .bind(claim, limit)
    .run();
  const { results } = await env.DB.prepare(
    `SELECT d.id, d.user_id, d.body, d.attempts, a.account_id AS discordId, p.dms, p.dm_channel AS channel
     FROM discord_dms d
     LEFT JOIN accounts a ON a.user_id = d.user_id AND a.provider_id = 'discord'
     LEFT JOIN discord_prefs p ON p.user_id = d.user_id
     WHERE d.claim = ?1 AND d.status = 'pending'`,
  )
    .bind(claim)
    .all<Row>();

  for (const r of results) {
    const done = (status: "sent" | "failed" | "skipped", error: string | null = null) =>
      env.DB.prepare("UPDATE discord_dms SET status = ?2, error = ?3, claim = NULL, sent_at = CASE WHEN ?2 = 'sent' THEN CURRENT_TIMESTAMP ELSE sent_at END WHERE id = ?1")
        .bind(r.id, status, error)
        .run();
    if (r.dms === 0) {
      await done("skipped");
      out.skipped++;
      continue;
    }
    if (!r.discordId) {
      await done("failed", "No Discord account linked.");
      out.failed++;
      continue;
    }
    try {
      let channel = r.channel;
      if (!channel) {
        channel = (await discordApi<{ id: string }>(env, "POST", "/users/@me/channels", { recipient_id: r.discordId })).id;
        await env.DB.prepare(
          `INSERT INTO discord_prefs (user_id, dm_channel) VALUES (?1, ?2) ON CONFLICT (user_id) DO UPDATE SET dm_channel = ?2, updated_at = CURRENT_TIMESTAMP`,
        )
          .bind(r.user_id, channel)
          .run();
      }
      await discordApi(env, "POST", `/channels/${channel}/messages`, { ...JSON.parse(r.body), allowed_mentions: { parse: [] } });
      await done("sent");
      out.sent++;
    } catch (e) {
      // 50007 = member ke DM band / koi common server nahi, 50033 = galat user: dobara try bekaar
      if (e instanceof DiscordError && (e.code === 50007 || e.code === 50033 || e.code === 50278)) {
        await done("failed", "Their Discord DMs are closed, or they left the server.");
        out.failed++;
        continue;
      }
      // DM channel purana ho gaya: bhool jao, agli baar naya
      if (e instanceof DiscordError && e.code === 10003) await env.DB.prepare("UPDATE discord_prefs SET dm_channel = NULL WHERE user_id = ?1").bind(r.user_id).run();
      const tries = r.attempts + 1;
      if (tries >= MAX_TRIES) {
        await done("failed", errorText(e));
        out.failed++;
      } else
        await env.DB.prepare(
          `UPDATE discord_dms SET attempts = ?2, error = ?3, claim = NULL, next_try = datetime('now', ?4) WHERE id = ?1`,
        )
          .bind(r.id, tries, errorText(e), `+${BACKOFF[tries - 1]} minutes`)
          .run();
    }
  }
  return out;
}

/** Admin page ke liye: pichle 7 din ke DM */
export async function dmStats(db: D1Database) {
  const [counts, problems] = await db.batch([
    db.prepare("SELECT status, count(*) AS n FROM discord_dms WHERE created_at > datetime('now', '-7 days') GROUP BY status"),
    db.prepare(
      `SELECT d.id, d.kind, d.error, d.created_at AS at, u.name FROM discord_dms d JOIN users u ON u.id = d.user_id
       WHERE d.status = 'failed' AND d.created_at > datetime('now', '-7 days') ORDER BY d.id DESC LIMIT 5`,
    ),
  ]);
  const n = (s: string) => (counts.results as { status: string; n: number }[]).find((c) => c.status === s)?.n ?? 0;
  return {
    sent: n("sent"),
    waiting: n("pending"),
    failed: n("failed"),
    problems: problems.results as { id: number; kind: string; error: string | null; at: string; name: string }[],
  };
}
