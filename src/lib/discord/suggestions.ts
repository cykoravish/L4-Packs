// #suggestions forum (client, 23 Dec: "a simple suggestion form with voting"). Pinned guide ka button → form → ek forum
// post, usme Up / Down buttons. Har member ka ek vote (dobara wahi dabao = hat jaata hai, dusra dabao = badal jaata hai).
// Website account zaroori nahi (Discord id hi pehchaan). Members post mein reply kar sakte hain. Next import nahi.

import { discordApi, type DiscordEnv } from "./api";
import { brand } from "./brand";
import { cut } from "./search";
import { readDiscordSettings } from "./sync";

type Env = DiscordEnv & { DB: D1Database };
type It = {
  guild_id?: string;
  channel_id?: string;
  member?: { user: { id: string; username: string; global_name?: string | null } };
  data?: { custom_id?: string; components?: { component?: { custom_id?: string; value?: string }; components?: { custom_id?: string; value?: string }[] }[] };
};

export const SUGGEST_TITLE_MAX = 100;
export const SUGGEST_DETAILS_MAX = 1500;
/** Ek member ek din mein itne suggestions (forum spam se na bhare) */
const PER_DAY = 3;

const json = (body: unknown) => Response.json(body);
const privately = (content: string) => json({ type: 4, data: { content, flags: 64, allowed_mentions: { parse: [] } } });

type Row = { id: number; title: string; details: string; up: number; down: number; author_id: string; author_name: string };

function card(r: Row) {
  return {
    embeds: [
      brand(
        {
          title: cut(r.title, 250),
          description: [r.details ? cut(r.details, 1500) : null, `-# Suggested by <@${r.author_id}>`].filter(Boolean).join("\n\n"),
          fields: [
            { name: "Up", value: String(r.up), inline: true },
            { name: "Down", value: String(r.down), inline: true },
          ],
        },
        { footer: "Vote with the buttons. Press again to take your vote back." },
      ),
    ],
    components: [
      {
        type: 1,
        components: [
          { type: 2, style: 3, label: `Up (${r.up})`, custom_id: `sg:v:${r.id}:1` },
          { type: 2, style: 2, label: `Down (${r.down})`, custom_id: `sg:v:${r.id}:-1` },
        ],
      },
    ],
    allowed_mentions: { parse: [] },
  };
}

/** Guide ka "Make a suggestion" button: form */
export async function suggestButton(env: Env, it: It) {
  const s = await readDiscordSettings(env.DB);
  if (!s.channels.suggestions || it.guild_id !== s.guildId) return privately("Suggestions aren't open on this server.");
  return json({
    type: 9,
    data: {
      custom_id: "sg:add",
      title: "Make a suggestion",
      components: [
        { type: 18, label: "Your idea in one line", component: { type: 4, custom_id: "title", style: 1, max_length: SUGGEST_TITLE_MAX, required: true, placeholder: "Like: a dark mode for the music player" } },
        {
          type: 18,
          label: "Tell us more (optional)",
          component: { type: 4, custom_id: "details", style: 2, max_length: SUGGEST_DETAILS_MAX, required: false, placeholder: "Why it helps, how it could work" },
        },
      ],
    },
  });
}

const value = (it: It, id: string) => {
  for (const part of it.data?.components ?? []) for (const f of part.component ? [part.component] : (part.components ?? [])) if (f.custom_id === id) return (f.value ?? "").trim();
  return "";
};

/** Form bheja: row + forum post */
export async function submitSuggestion(env: Env, it: It) {
  const s = await readDiscordSettings(env.DB);
  const forum = s.channels.suggestions;
  const who = it.member?.user;
  if (!forum || !who || it.guild_id !== s.guildId) return privately("Suggestions aren't open on this server.");
  const title = value(it, "title").replace(/\s+/g, " ").slice(0, SUGGEST_TITLE_MAX);
  const details = value(it, "details").slice(0, SUGGEST_DETAILS_MAX);
  if (title.length < 3) return privately("Write your idea in a few words.");
  const name = (who.global_name || who.username).slice(0, 100);
  // Din ki had aur insert ek hi query mein (do baar jaldi dabaya toh bhi had paar nahi)
  const row = await env.DB.prepare(
    `INSERT INTO discord_suggestions (guild_id, author_id, author_name, title, details)
     SELECT ?1, ?2, ?3, ?4, ?5 WHERE (SELECT count(*) FROM discord_suggestions WHERE author_id = ?2 AND created_at > datetime('now', '-1 day')) < ${PER_DAY}
     RETURNING id`,
  )
    .bind(s.guildId, who.id, name, title, details)
    .first<{ id: number }>();
  if (!row) return privately(`You can post ${PER_DAY} suggestions a day. Vote on the others meanwhile.`);
  const r: Row = { id: row.id, title, details, up: 0, down: 0, author_id: who.id, author_name: name };
  try {
    const thread = await discordApi<{ id: string }>(env, "POST", `/channels/${forum}/threads`, { name: cut(title, 100), message: { ...card(r), content: cut(details.replace(/\s+/g, " ") || "Suggestion", 300) } });
    await env.DB.prepare("UPDATE discord_suggestions SET thread_id = ?2 WHERE id = ?1").bind(r.id, thread.id).run();
    return privately(`Thanks! Your suggestion is up: <#${thread.id}>.`);
  } catch (e) {
    console.error("[discord] suggestion post", e);
    await env.DB.prepare("DELETE FROM discord_suggestions WHERE id = ?1").bind(r.id).run();
    return privately("Couldn't post it right now. Try again in a minute.");
  }
}

/** Up / Down: naya vote, badla, ya wapas. Ginti votes table se (sach wahi), message sabke liye update (type 7) */
export async function suggestionVote(env: Env, it: It, id: number, dir: 1 | -1) {
  const who = it.member?.user.id;
  if (!who) return privately("Vote inside the server.");
  const had = await env.DB.prepare("SELECT vote FROM discord_suggestion_votes WHERE suggestion_id = ?1 AND member_id = ?2").bind(id, who).first<{ vote: number }>();
  const recount = env.DB.prepare(
    `UPDATE discord_suggestions SET
       up = (SELECT count(*) FROM discord_suggestion_votes WHERE suggestion_id = ?1 AND vote = 1),
       down = (SELECT count(*) FROM discord_suggestion_votes WHERE suggestion_id = ?1 AND vote = -1)
     WHERE id = ?1 RETURNING id, title, details, up, down, author_id, author_name`,
  ).bind(id);
  const change =
    had?.vote === dir
      ? env.DB.prepare("DELETE FROM discord_suggestion_votes WHERE suggestion_id = ?1 AND member_id = ?2").bind(id, who)
      : env.DB.prepare(
          "INSERT INTO discord_suggestion_votes (suggestion_id, member_id, vote) SELECT ?1, ?2, ?3 WHERE EXISTS (SELECT 1 FROM discord_suggestions WHERE id = ?1) ON CONFLICT (suggestion_id, member_id) DO UPDATE SET vote = excluded.vote",
        ).bind(id, who, dir);
  const [, counted] = await env.DB.batch([change, recount]);
  const r = counted.results[0] as Row | undefined;
  if (!r) return privately("That suggestion doesn't exist anymore.");
  return json({ type: 7, data: card(r) });
}

/** Admin page ke liye: 7 din ke suggestions aur sabse upar wale */
export async function suggestionStats(db: D1Database) {
  const [week, top] = await db.batch([
    db.prepare("SELECT count(*) AS n FROM discord_suggestions WHERE created_at > datetime('now', '-7 days')"),
    db.prepare("SELECT id, title, up, down, thread_id AS thread FROM discord_suggestions ORDER BY (up - down) DESC, id DESC LIMIT 5"),
  ]);
  return {
    week: (week.results[0] as { n: number } | undefined)?.n ?? 0,
    top: top.results as { id: number; title: string; up: number; down: number; thread: string | null }[],
  };
}

