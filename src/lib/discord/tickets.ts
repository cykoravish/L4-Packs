// Support tickets (Discord D5, client 21 Dec: "a support ticket system with different options").
// #support ka panel → topic chuno → chhota form → "Tickets" category mein private channel (member + staff roles + bot).
// Band karna: member ya staff (Owner, Server Manager, Administrator, Moderator). Band hone pe saare messages ka transcript R2 (FILES, tickets/<id>.json) mein,
// channel delete, member ko DM. Admin → Support tickets mein list + transcript. Next import nahi.

import { discordApi, DiscordError, P, bits, ZERO, CHANNEL_TEXT, type DChannel, type DiscordEnv, type DMessage } from "./api";
import { brand, DARK } from "./brand";
import { buttons, linkButton, SITE } from "./links";
import { staffRoleIds, type DiscordSettings } from "./settings";
import { refreshTrapExemptions } from "./setup";

export type TicketEnv = DiscordEnv & { DB: D1Database; FILES?: R2Bucket };
type Ctx = Pick<ExecutionContext, "waitUntil">;

export type TicketTopic = { id: string; label: string; hint: string; link?: string };

export const ticketTopics: TicketTopic[] = [
  { id: "download", label: "Download problem", hint: "A file won't download, open or play.", link: "Pack link (optional)" },
  { id: "account", label: "Account or login", hint: "Logging in, your free downloads, roles." },
  { id: "report", label: "Report a pack", hint: "Wrong character, bad quality, missing clips.", link: "Pack link" },
  { id: "premium", label: "Premium", hint: "Questions about L4 Premium." },
  { id: "creator", label: "Creator help", hint: "Uploading, your application, your packs." },
  { id: "business", label: "Business or sponsorship", hint: "Ads, sponsors and partnerships." },
  { id: "other", label: "Something else", hint: "Anything that doesn't fit above." },
];
export const topicOf = (id: string) => ticketTopics.find((t) => t.id === id);

export const TICKETS_PER_DAY = 5;
const SUBJECT_MAX = 100;
const DETAILS_MAX = 1500;
const LINK_MAX = 300;
/** Transcript mein itne messages tak (100 ek call) */
const MAX_PAGES = 10;

type Interaction = {
  application_id: string;
  token: string;
  guild_id?: string;
  channel_id?: string;
  member?: { user: { id: string; username: string; global_name?: string | null }; roles: string[] };
  data?: { custom_id?: string; values?: string[]; components?: { type: number; component?: { custom_id?: string; value?: string }; components?: { custom_id?: string; value?: string }[] }[] };
};

export type TicketRow = {
  id: number;
  discord_user_id: string;
  discord_name: string;
  user_id: string | null;
  topic: string;
  subject: string;
  details: string;
  link: string;
  status: "open" | "closed";
  channel_id: string | null;
  claimed_by: string;
  closed_by: string;
  transcript_key: string | null;
  messages: number;
  created_at: string;
  closed_at: string | null;
};

const json = (body: unknown) => Response.json(body);
const privately = (content: string, extra: Record<string, unknown> = {}) => json({ type: 4, data: { content, flags: 64, allowed_mentions: { parse: [] }, ...extra } });
const nameOf = (it: Interaction) => it.member?.user.global_name || it.member?.user.username || "member";
const isStaff = (it: Interaction, s: DiscordSettings) => staffRoleIds(s).some((r) => it.member?.roles.includes(r));
const errText = (e: unknown) => (e instanceof DiscordError ? `${e.status} ${e.code ?? ""} ${e.message}` : String((e as Error)?.message ?? e));

const TICKET_COLS = "id, discord_user_id, discord_name, user_id, topic, subject, details, link, status, channel_id, claimed_by, closed_by, transcript_key, messages, created_at, closed_at";
export const getTicket = (db: D1Database, id: number) => db.prepare(`SELECT ${TICKET_COLS} FROM tickets WHERE id = ?1`).bind(id).first<TicketRow>();

/** #mod-log mein ek line (staff log chalu ho tabhi) */
async function staffNote(env: TicketEnv, s: DiscordSettings, text: string) {
  if (!s.staffLog || !s.channels.staffLog) return;
  await discordApi(env, "POST", `/channels/${s.channels.staffLog}/messages`, { embeds: [{ color: DARK, description: text.slice(0, 4000) }], allowed_mentions: { parse: [] } }).catch((e) =>
    console.error("[discord] ticket log", errText(e)),
  );
}

/* ---------------- Kholna ---------------- */

/** Panel ka dropdown: pehle se khula ticket? warna form */
export async function ticketTopicPicked(env: TicketEnv, s: DiscordSettings, it: Interaction) {
  if (!s.tickets || !s.channels.tickets) return privately("Tickets are turned off right now. Use the contact page on l4packs.com.", { components: buttons(linkButton("Contact page", `${SITE}/contact`)) });
  const userId = it.member?.user.id;
  const topic = topicOf(it.data?.values?.[0] ?? "");
  if (!userId || !topic) return privately("Pick a topic from the list.");
  const open = await env.DB.prepare("SELECT channel_id FROM tickets WHERE discord_user_id = ?1 AND status = 'open'").bind(userId).first<{ channel_id: string | null }>();
  if (open) return privately(open.channel_id ? `You already have an open ticket: <#${open.channel_id}>. Close it first to open a new one.` : "Your ticket is being opened, give it a second.");
  return json({
    type: 9,
    data: {
      custom_id: `tk:add:${topic.id}`,
      title: `${topic.label}`.slice(0, 45),
      components: [
        { type: 18, label: "In a few words", component: { type: 4, custom_id: "subject", style: 1, max_length: SUBJECT_MAX, required: true, placeholder: topic.hint.slice(0, 100) } },
        {
          type: 18,
          label: "Tell us more",
          component: { type: 4, custom_id: "details", style: 2, max_length: DETAILS_MAX, required: true, placeholder: "What happened, what you tried, which device / browser…" },
        },
        ...(topic.link
          ? [{ type: 18, label: topic.link, component: { type: 4, custom_id: "link", style: 1, max_length: LINK_MAX, required: topic.id === "report", placeholder: `${SITE}/pack/…` } }]
          : []),
      ],
    },
  });
}

function fields(it: Interaction) {
  const out: Record<string, string> = {};
  for (const part of it.data?.components ?? []) for (const f of part.component ? [part.component] : (part.components ?? [])) if (f.custom_id) out[f.custom_id] = (f.value ?? "").trim();
  return out;
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 20) || "member";

/** Ticket channel ke andar pehla message: kya poochha + Claim / Close */
function ticketIntro(t: TicketRow, staffRole: string | undefined) {
  const topic = topicOf(t.topic);
  return {
    content: `<@${t.discord_user_id}>${staffRole ? ` <@&${staffRole}>` : ""}`,
    embeds: [
      brand(
        {
          title: t.subject.slice(0, 256),
          description: t.details.slice(0, 3500),
          fields: [
            { name: "Topic", value: topic?.label ?? t.topic, inline: true },
            { name: "Ticket", value: `#${t.id}`, inline: true },
            ...(t.link ? [{ name: "Link", value: t.link.slice(0, 1000) }] : []),
          ],
        },
        { footer: "Only you and the L4 team can see this channel. Press Close when it's sorted." },
      ),
    ],
    components: buttons(
      { type: 2, style: 2, label: "Claim (staff)", custom_id: `tk:claim:${t.id}` },
      { type: 2, style: 4, label: "Close ticket", custom_id: `tk:close:${t.id}` },
    ),
    allowed_mentions: { users: [t.discord_user_id], roles: staffRole ? [staffRole] : [] },
  };
}

/** Form bheja: row → private channel → pehla message. Channel na bane toh row hata do */
export async function submitTicket(env: TicketEnv & { DISCORD_CLIENT_ID?: string }, s: DiscordSettings, it: Interaction, ctx: Ctx) {
  if (!s.tickets || !s.channels.tickets || !s.guildId || it.guild_id !== s.guildId) return privately("Tickets are turned off right now.");
  const topic = topicOf((it.data?.custom_id ?? "").slice("tk:add:".length));
  const user = it.member?.user;
  if (!topic || !user) return privately("This form doesn't work anymore. Pick the topic again.");
  const v = fields(it);
  const subject = (v.subject ?? "").slice(0, SUBJECT_MAX);
  const details = (v.details ?? "").slice(0, DETAILS_MAX);
  const link = (v.link ?? "").slice(0, LINK_MAX);
  if (!subject || !details) return privately("Fill in both boxes, then try again.");

  const db = env.DB;
  const ins = await db
    .prepare(
      `INSERT INTO tickets (discord_user_id, discord_name, user_id, topic, subject, details, link)
       SELECT ?1, ?2, (SELECT user_id FROM accounts WHERE provider_id = 'discord' AND account_id = ?1), ?3, ?4, ?5, ?6
       WHERE (SELECT count(*) FROM tickets WHERE discord_user_id = ?1 AND created_at > datetime('now', '-1 day')) < ${TICKETS_PER_DAY}
       ON CONFLICT DO NOTHING`,
    )
    .bind(user.id, nameOf(it).slice(0, 100), topic.id, subject, details, link)
    .run();
  if (!ins.meta.changes) {
    const open = await db.prepare("SELECT channel_id FROM tickets WHERE discord_user_id = ?1 AND status = 'open'").bind(user.id).first<{ channel_id: string | null }>();
    return privately(open ? `You already have an open ticket${open.channel_id ? `: <#${open.channel_id}>` : "."}` : `You can open ${TICKETS_PER_DAY} tickets a day. Try again tomorrow, or use the contact page.`);
  }
  const id = Number(ins.meta.last_row_id);
  const t = (await getTicket(db, id))!;

  const see = bits(P.VIEW_CHANNEL, P.SEND_MESSAGES, P.READ_HISTORY, P.ATTACH_FILES, P.EMBED_LINKS);
  try {
    const channel = await discordApi<DChannel>(
      env,
      "POST",
      `/guilds/${s.guildId}/channels`,
      {
        name: `ticket-${id}-${slug(user.username)}`,
        type: CHANNEL_TEXT,
        parent_id: s.channels.tickets,
        topic: `${topic.label} · ${subject}`.slice(0, 1024),
        permission_overwrites: [
          { id: s.guildId, type: 0, allow: "0", deny: String(bits(P.VIEW_CHANNEL)) },
          { id: user.id, type: 1, allow: String(see), deny: String(ZERO) },
          ...staffRoleIds(s).map((id) => ({ id, type: 0, allow: String(see | P.MANAGE_MESSAGES), deny: "0" })),
          ...(env.DISCORD_CLIENT_ID ? [{ id: env.DISCORD_CLIENT_ID, type: 1, allow: String(see | P.MANAGE_CHANNELS | P.MANAGE_MESSAGES | P.MENTION_EVERYONE), deny: "0" }] : []),
        ],
      },
      `L4Packs: ticket #${id}`,
    );
    await db.prepare("UPDATE tickets SET channel_id = ?2 WHERE id = ?1").bind(id, channel.id).run();
    ctx.waitUntil(
      (async () => {
        await discordApi(env, "POST", `/channels/${channel.id}/messages`, ticketIntro(t, s.roles.moderator)).catch((e) => console.error("[discord] ticket intro", errText(e)));
        await staffNote(env, s, `**New ticket #${id}** · ${topic.label} · by **${t.discord_name}** → <#${channel.id}>\n${subject}`);
        // Trap rule ki chhoot mein naya channel (warna member ka pehla message trap ki tarah pakda jaaye)
        if (s.guildId) await refreshTrapExemptions(env, s.guildId, s).catch((e) => console.error("[discord] trap exemptions", errText(e)));
      })(),
    );
    return privately(`Your ticket is open: <#${channel.id}>. The team will answer there.`);
  } catch (e) {
    console.error("[discord] ticket channel", errText(e));
    await db.prepare("DELETE FROM tickets WHERE id = ?1").bind(id).run();
    return privately("Couldn't open the ticket right now. Try again in a minute, or use the contact page.", { components: buttons(linkButton("Contact page", `${SITE}/contact`)) });
  }
}

/* ---------------- Claim / close ---------------- */

export async function claimTicket(env: TicketEnv, s: DiscordSettings, it: Interaction, id: number) {
  if (!isStaff(it, s)) return privately("Only staff can claim a ticket.");
  const t = await getTicket(env.DB, id);
  if (!t || t.status !== "open") return privately("This ticket is already closed.");
  const who = nameOf(it).slice(0, 100);
  await env.DB.prepare("UPDATE tickets SET claimed_by = ?2 WHERE id = ?1").bind(id, who).run();
  return json({ type: 4, data: { content: `**${who}** is on it.`, allowed_mentions: { parse: [] } } });
}

/** Close dabaya: pehle poochho (galti se band na ho) */
export async function closeTicketAsk(env: TicketEnv, s: DiscordSettings, it: Interaction, id: number) {
  const t = await getTicket(env.DB, id);
  if (!t || t.status !== "open") return privately("This ticket is already closed.");
  if (t.discord_user_id !== it.member?.user.id && !isStaff(it, s)) return privately("Only the person who opened it or staff can close this ticket.");
  return privately("Close this ticket? The channel is deleted and a copy of the chat is saved for the team.", {
    components: buttons({ type: 2, style: 4, label: "Yes, close it", custom_id: `tk:closeyes:${id}` }),
  });
}

/** "Yes, close it": jawab turant, kaam waitUntil mein (transcript + delete ~3-12 calls) */
export async function closeTicketConfirmed(env: TicketEnv, s: DiscordSettings, it: Interaction, id: number, ctx: Ctx) {
  const t = await getTicket(env.DB, id);
  if (!t || t.status !== "open") return privately("This ticket is already closed.");
  if (t.discord_user_id !== it.member?.user.id && !isStaff(it, s)) return privately("Only the person who opened it or staff can close this ticket.");
  ctx.waitUntil(closeTicketCore(env, s, t, nameOf(it)).catch((e) => console.error("[discord] ticket close", errText(e))));
  return json({ type: 4, data: { content: "Closing this ticket and saving the chat…", allowed_mentions: { parse: [] } } });
}

export type TranscriptLine = { at: string; author: string; bot: boolean; text: string; files: string[] };

/**
 * Band karo (Discord button ya admin panel). Status pehle "closed" (UPDATE … WHERE open = ek hi baar chale), phir
 * transcript, channel delete, DM. Channel pehle hi delete ho gaya ho toh bhi ticket band ho jaata hai.
 */
export async function closeTicketCore(env: TicketEnv, s: DiscordSettings, t: TicketRow, by: string) {
  const db = env.DB;
  const got = await db.prepare("UPDATE tickets SET status = 'closed', closed_by = ?2, closed_at = CURRENT_TIMESTAMP WHERE id = ?1 AND status = 'open'").bind(t.id, by.slice(0, 100)).run();
  if (!got.meta.changes) return false;

  const lines: TranscriptLine[] = [];
  if (t.channel_id) {
    try {
      let before = "";
      for (let page = 0; page < MAX_PAGES; page++) {
        const batch = await discordApi<DMessage[]>(env, "GET", `/channels/${t.channel_id}/messages?limit=100${before ? `&before=${before}` : ""}`);
        for (const m of batch)
          lines.push({
            at: m.timestamp,
            author: m.author.global_name || m.author.username,
            bot: Boolean(m.author.bot),
            text: [m.content, ...(m.embeds ?? []).map((e) => [e.title, e.description].filter(Boolean).join("\n"))].filter(Boolean).join("\n").slice(0, 4000),
            files: (m.attachments ?? []).map((a) => a.url),
          });
        if (batch.length < 100) break;
        before = batch[batch.length - 1].id;
      }
    } catch (e) {
      // Channel pehle hi delete: transcript khaali
      console.error("[discord] ticket transcript", t.id, errText(e));
    }
  }
  lines.reverse();
  let key: string | null = null;
  if (env.FILES && lines.length) {
    key = `tickets/${t.id}.json`;
    await env.FILES.put(key, JSON.stringify({ ticket: { ...t, status: "closed", closed_by: by }, messages: lines }), { httpMetadata: { contentType: "application/json" } });
  }
  await db.prepare("UPDATE tickets SET transcript_key = ?2, messages = ?3 WHERE id = ?1").bind(t.id, key, lines.length).run();

  if (t.channel_id) await discordApi(env, "DELETE", `/channels/${t.channel_id}`, undefined, `L4Packs: ticket #${t.id} closed by ${by}`).catch((e) => console.error("[discord] ticket delete", errText(e)));

  // Member ko DM (band ho toh koi baat nahi)
  try {
    const dm = await discordApi<{ id: string }>(env, "POST", "/users/@me/channels", { recipient_id: t.discord_user_id });
    await discordApi(env, "POST", `/channels/${dm.id}/messages`, {
      embeds: [brand({ title: "Your ticket is closed", description: `**${t.subject}** (#${t.id}) was closed by ${by}. Still stuck? Open a new one in the L4Packs server any time.` })],
      components: buttons(linkButton("L4Packs", SITE)),
    });
  } catch {
    // DM band
  }
  await staffNote(env, s, `**Ticket #${t.id} closed** by ${by} · ${topicOf(t.topic)?.label ?? t.topic} · ${lines.length} messages saved`);
  return true;
}
