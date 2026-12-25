// Discord: request + creator forms (modal), +1 button, "Stop these DMs". Next import nahi (worker.ts).
// Layout 3 (client, 22 Dec): /request aur /apply commands nahi, sirf panels ke buttons. Priority request = #priority-requests
// ka button (L4 Premium ya server booster).
// Request + application wahi rules / table use karte hain jo website (request-core, application-core): admin panel
// mein dono ek hi list mein aate hain (from_discord = 1).
//
// Discord ke modal mein ab dropdown bhi aata hai: Label (type 18) ke andar text input (4) ya select (3).

import { ActionError } from "../action-error";
import { applicationMail, myApplicationCore, submitApplicationCore, submitModeratorApplicationCore, type Applicant } from "../application-core";
import { applicationKinds, applicationPaces, isPackCategory, MAX_LINKS, MOD_ANSWER_MAX, moderatorPaces, type ApplicationInput } from "../application-rules";
import { can, isActive, toAccess } from "../permissions";
import { addRequestCore, setVoteCore } from "../request-core";
import { REQUEST_DETAILS_MAX, REQUEST_SOURCE_MAX, REQUEST_TITLE_MAX, requestKinds } from "../request-rules";
import { discordApi, DiscordError, type DiscordEnv } from "./api";
import { buttons, linkButton, SITE } from "./links";
import { dmsOn, setDms } from "./notify";
import { type Message } from "./search";
import { createRequestPost, getRequestRow, markSynced, postOf, requestCardOf } from "./forum";
import { readDiscordSettings } from "./sync";

type Env = DiscordEnv & { DB: D1Database; EMAIL?: { send(m: unknown): Promise<unknown> } };
type Ctx = Pick<ExecutionContext, "waitUntil">;

export type Interaction = {
  type: 1 | 2 | 3 | 4 | 5;
  application_id: string;
  token: string;
  guild_id?: string;
  channel_id?: string;
  member?: { user: { id: string; username: string; global_name?: string | null }; roles: string[]; premium_since?: string | null };
  /** DM mein `member` nahi aata, `user` aata hai */
  user?: { id: string; username: string };
  /** Jis message ka button dabaya (flags 64 = sirf usi ko dikhta hai) */
  message?: { flags?: number };
  data?: {
    name?: string;
    custom_id?: string;
    values?: string[];
    options?: { name: string; value?: unknown; focused?: boolean }[];
    components?: ModalPart[];
  };
};
type ModalField = { type: number; custom_id?: string; value?: string; values?: string[] };
type ModalPart = { type: number; component?: ModalField; components?: ModalField[] };

const json = (body: unknown) => Response.json(body);
const reply = (data: Record<string, unknown>) => json({ type: 4, data: { allowed_mentions: { parse: [] }, ...data } });
const privately = (content: string, extra: Record<string, unknown> = {}) => reply({ content, flags: 64, ...extra });
const loginButton = buttons(linkButton("Log in on L4Packs", `${SITE}/account`));

const discordIdOf = (it: Interaction) => it.member?.user.id ?? it.user?.id ?? null;

export type Linked = Applicant & { name: string };

/** Discord id → website account (login ek baar website pe zaroori, wahi member ki pehchaan hai) */
export async function linkedUser(db: D1Database, discordId: string | null): Promise<Linked | null> {
  if (!discordId) return null;
  const u = await db
    .prepare(
      `SELECT u.id, u.name, u.role, u.permissions, u.status, u.suspended_until AS suspendedUntil
       FROM accounts a JOIN users u ON u.id = a.user_id WHERE a.provider_id = 'discord' AND a.account_id = ?1`,
    )
    .bind(discordId)
    .first<{ id: string; name: string; role: string; permissions: string; status: string; suspendedUntil: string | null }>();
  return u ? { ...toAccess(u), id: u.id, name: u.name } : null;
}

const needLogin = (what: string) =>
  privately(`To ${what}, log in on l4packs.com once with this Discord account. It takes one click, then come back here.`, { components: loginButton });

/** Modal ki saari values: custom_id → string (select = pehli value) / string[] (multi select) */
function modalValues(it: Interaction) {
  const out: Record<string, string | string[]> = {};
  for (const part of it.data?.components ?? []) {
    for (const f of part.component ? [part.component] : (part.components ?? [])) {
      if (!f.custom_id) continue;
      out[f.custom_id] = f.values ?? f.value ?? "";
    }
  }
  return out;
}
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? (v[0] ?? "") : (v ?? ""));

/** Label (18) + text input (4). Discord ka naya modal format */
const textField = (label: string, id: string, o: { long?: boolean; max: number; required?: boolean; value?: string; placeholder?: string; description?: string }) => ({
  type: 18,
  label,
  ...(o.description && { description: o.description }),
  component: {
    type: 4,
    custom_id: id,
    style: o.long ? 2 : 1,
    max_length: o.max,
    required: o.required ?? true,
    ...(o.value && { value: o.value.slice(0, o.max) }),
    ...(o.placeholder && { placeholder: o.placeholder }),
  },
});
/** Label (18) + dropdown (3) */
const selectField = (label: string, id: string, options: { label: string; value: string; default?: boolean }[], o: { multi?: boolean; required?: boolean; description?: string } = {}) => ({
  type: 18,
  label,
  ...(o.description && { description: o.description }),
  component: {
    type: 3,
    custom_id: id,
    options: options.slice(0, 25),
    ...(o.multi && { min_values: o.required === false ? 0 : 1, max_values: Math.min(25, options.length) }),
    required: o.required ?? true,
  },
});

/* ================= Requests ================= */

/** Request ka card (+1 button sab dabate hain, ginti isi message mein badalti hai). Forum post ka bhi yahi */
async function requestCard(db: D1Database, id: number): Promise<Message | null> {
  const r = await getRequestRow(db, id);
  return r ? requestCardOf(r) : null;
}

/** Post ka link (forum chalu ho aur post ban chuka ho) */
async function postLink(db: D1Database, id: number) {
  const p = await postOf(db, id);
  return p?.thread ? ` <#${p.thread}>` : "";
}

/** Request ka pop-up form. `who` / `title` pehle se bhare ho sakte hain */
async function requestModal(db: D1Database, prefill: { who?: string; title?: string } = {}, priority = false) {
  const { results: cats } = await db.prepare("SELECT id, label FROM categories ORDER BY sort_order, id").all<{ id: string; label: string }>();
  return json({
    type: 9,
    data: {
      custom_id: priority ? "req:add:p" : "req:add",
      title: priority ? "Priority request" : "Request a pack",
      components: [
        textField("Who do you need?", "who", { max: REQUEST_TITLE_MAX, value: prefill.who, placeholder: "A character or a moment, like Toji Fushiguro" }),
        textField("From which title?", "title", { max: REQUEST_SOURCE_MAX, value: prefill.title, placeholder: "Anime, movie, series or game, like Jujutsu Kaisen" }),
        selectField(
          "Category",
          "category",
          cats.map((c) => ({ value: c.id, label: c.label })),
          { required: false, description: "Adds the right tag to your post." },
        ),
        selectField(
          "What kind of pack?",
          "kind",
          requestKinds.map(([value, label]) => ({ value, label: label === "Either" ? "Either is fine" : label, default: value === "either" })),
        ),
        textField("Anything else?", "note", { long: true, max: REQUEST_DETAILS_MAX, required: false, placeholder: "Season, episode, a scene… (optional)" }),
      ],
    },
  });
}

/** "Request it" / "Request anyway" / panel ka button: form kholo (character se bhara hua) */
export async function requestFormButton(db: D1Database, arg: string, it?: Interaction) {
  const [type, rest] = [arg.slice(0, 1), arg.slice(2)];
  if (type === "p") {
    const why = await priorityBlocked(db, it);
    return why ? privately(why, { components: buttons(linkButton("L4 Premium", `${SITE}/premium`)) }) : requestModal(db, {}, true);
  }
  if (type === "c" && /^\d{1,9}$/.test(rest)) {
    const c = await db
      .prepare("SELECT ch.name, s.title FROM characters ch JOIN sources s ON s.id = ch.source_id WHERE ch.id = ?1")
      .bind(Number(rest))
      .first<{ name: string; title: string }>();
    return requestModal(db, c ? { who: c.name, title: c.title } : {});
  }
  return requestModal(db, { who: type === "t" ? rest : "" });
}

/** Priority request: server booster (Discord batata hai) ya L4 Premium (Phase 8, abhi kisi ke paas nahi). null = theek */
async function priorityBlocked(db: D1Database, it?: Interaction) {
  if (it?.member?.premium_since) return null;
  const user = await linkedUser(db, it ? discordIdOf(it) : null);
  if (user && (await isPremiumUser(db, user.id))) return null;
  return "Priority requests are for server boosters and L4 Premium members. Use the normal requests forum, or boost the server.";
}

/** Phase 8 (Patreon) tak koi Premium nahi (downloads.ts isPremium jaisa). Tab yahan asli check */
const isPremiumUser = async (_db: D1Database, _userId: string) => false;

/**
 * Form bheja. Forum chalu: request ka post #requests forum mein (sabke +1 ke liye), member ko sirf link.
 * Forum band: purana tareeqa, card isi channel mein.
 */
export async function submitRequest(env: Env, it: Interaction) {
  const db = env.DB;
  const user = await linkedUser(db, discordIdOf(it));
  if (!user) return needLogin("send a request");
  if (!isActive(user)) return privately("Your L4Packs account is suspended right now.");
  const v = modalValues(it);
  // Priority form (#priority-requests ka button): dobara check, form khulne ke baad boost hata ho toh normal
  const priority = (it.data?.custom_id ?? "") === "req:add:p" && !(await priorityBlocked(db, it));
  try {
    const r = await addRequestCore(db, user.id, { title: one(v.who), source: one(v.title), category: one(v.category), kind: one(v.kind), details: one(v.note) }, { priority, fromDiscord: true });
    const s = await readDiscordSettings(db);
    const card = await requestCard(db, r.id);
    if (r.merged) return privately(`Someone already asked for this, so we added your +1 instead.${await postLink(db, r.id)} It has **${r.votes}** votes now.`, card ?? {});
    if (s.forum && s.channels.requests) {
      const thread = await createRequestPost(env, s, r.id);
      return privately(
        thread
          ? `Your request is posted: <#${thread}>.${priority ? " It's marked Priority." : ""} You'll get a DM when it's being cut and when it's up.`
          : "Your request is in the queue. Its post shows up in the requests forum in a few minutes.",
      );
    }
    // Forum band: channel mein sabko dikhe, taaki baaki +1 kar sakein
    return reply({
      content: `<@${discordIdOf(it)}> requested a pack.${priority ? " Priority: it goes to the top of the queue." : ""} You'll get a DM when it's being cut and when it's up.`,
      ...card,
    });
  } catch (e) {
    if (e instanceof ActionError) return privately(e.message);
    throw e;
  }
}

/** +1 button: laga hai toh hatao, nahi toh lagao. Message ki ginti sabke liye badalti hai (type 7) */
export async function voteButton(env: Env, it: Interaction, id: number, ctx: Ctx) {
  const user = await linkedUser(env.DB, discordIdOf(it));
  if (!user) return needLogin("vote");
  if (!isActive(user)) return privately("Your L4Packs account is suspended right now.");
  const had = await env.DB.prepare("SELECT 1 AS x FROM request_votes WHERE request_id = ?1 AND user_id = ?2").bind(id, user.id).first();
  let votes: number;
  try {
    votes = await setVoteCore(env.DB, user.id, id, !had);
  } catch (e) {
    if (e instanceof ActionError) return privately(e.message);
    throw e;
  }
  const r = await getRequestRow(env.DB, id);
  if (!r) return privately("That request doesn't exist any more.");
  // Forum post pe dabaya: post isi jawab se update, cron dobara na kare
  await markSynced(env.DB, r, it.channel_id);
  // Jisne dabaya use alag se chhota jawab (followup, sirf use dikhe)
  ctx.waitUntil(
    discordApi(env, "POST", `/webhooks/${it.application_id}/${it.token}`, {
      content: had ? `Your +1 is removed. ${votes} votes now.` : `Your +1 is in. ${votes} votes now. You'll get a DM when it's up.`,
      flags: 64,
    }).catch((e) => console.error("[discord] vote reply", e instanceof DiscordError ? `${e.status} ${e.message}` : e)),
  );
  return json({ type: 7, data: { allowed_mentions: { parse: [] }, ...requestCardOf(r) } });
}

/* ================= Creator applications ================= */

/** "Apply here" button: pehle check (login, pehle se waiting?), phir form */
export async function applyCommand(db: D1Database, it: Interaction) {
  const user = await linkedUser(db, discordIdOf(it));
  if (!user) return needLogin("apply as a creator");
  if (!isActive(user)) return privately("Your L4Packs account can't apply right now.");
  const now = await myApplicationCore(db, user);
  if (now.state === "owner") return privately("You're the owner, you can already upload everything.");
  if (now.state === "pending") return privately("Your application is already waiting. You'll get a DM when it's decided.");
  if (now.state === "wait") return privately(`Your last application wasn't approved. You can apply again <t:${Math.floor(Date.parse(now.again) / 1000)}:R>.\n\n**Why:** ${now.reason}`);
  const { results: cats } = await db.prepare("SELECT id, label FROM categories ORDER BY sort_order, id").all<{ id: string; label: string }>();
  return json({
    type: 9,
    data: {
      custom_id: "app:add",
      title: "Apply as an L4 creator",
      components: [
        selectField(
          "What do you make?",
          "kind",
          Object.entries(applicationKinds).map(([value, k]) => ({ value, label: k.label })),
          { description: "One main type per application. You can apply for more later." },
        ),
        selectField(
          "Which categories? (packs only)",
          "categories",
          cats.filter((c) => isPackCategory(c.id)).map((c) => ({ value: c.id, label: c.label })),
          { multi: true, required: false, description: "Pick every category you cut packs from." },
        ),
        selectField(
          "How often can you upload?",
          "pace",
          Object.entries(applicationPaces).map(([value, label]) => ({ value, label })),
        ),
        textField("Where do you post your work?", "links", {
          long: true,
          max: 900,
          placeholder: `TikTok, YouTube, Instagram… one link per line, up to ${MAX_LINKS}`,
        }),
        textField("A sample of your work", "sample", { max: 300, placeholder: "A Mega, Drive or YouTube link" }),
      ],
    },
  });
}

export async function submitApply(env: Env, it: Interaction, ctx: Ctx) {
  const user = await linkedUser(env.DB, discordIdOf(it));
  if (!user) return needLogin("apply as a creator");
  const v = modalValues(it);
  const raw: ApplicationInput = {
    kind: one(v.kind) as ApplicationInput["kind"],
    categories: Array.isArray(v.categories) ? v.categories : [],
    links: one(v.links)
      .split(/\s+/)
      .map((l) => l.trim())
      .filter(Boolean),
    sample: one(v.sample),
    pace: one(v.pace) as ApplicationInput["pace"],
    about: "",
  };
  try {
    const saved = await submitApplicationCore(env.DB, user, raw, { fromDiscord: true });
    if (env.EMAIL) ctx.waitUntil(env.EMAIL.send(applicationMail(user.name, saved, true)).catch((e) => console.error("[discord] apply email", (e as Error).message)));
    return privately(`Application sent. The owner reviews every one by hand. You'll get a DM when it's decided${(await dmsOn(env.DB, user.id)) ? "" : " (turn DMs back on in Account → Settings)"}.`);
  } catch (e) {
    if (e instanceof ActionError)
      return privately(
        `${e.message}${e.message.startsWith("Pick the categories") ? "\nPick at least one category when you apply for scenepacks & clip packs." : ""}\n\nPress the Apply button to try again. You can also apply on the website.`,
        { components: buttons(linkButton("Apply on the website", `${SITE}/creators/apply`)) },
      );
    throw e;
  }
}

/* ================= Moderator applications (client, 23 Dec) ================= */

/** "Moderator application" button: login, pehle se moderator / waiting?, phir form */
export async function moderatorApplyButton(db: D1Database, it: Interaction) {
  const user = await linkedUser(db, discordIdOf(it));
  if (!user) return needLogin("apply as a moderator");
  if (!isActive(user)) return privately("Your L4Packs account can't apply right now.");
  if (can(user, "discord.moderate")) return privately("You can already moderate this server.");
  const now = await myApplicationCore(db, user);
  if (now.state === "owner") return privately("You're the owner.");
  if (now.state === "pending") return privately("Your application is already waiting. You'll get a DM when it's decided.");
  if (now.state === "wait") return privately(`Your last application wasn't approved. You can apply again <t:${Math.floor(Date.parse(now.again) / 1000)}:R>.\n\n**Why:** ${now.reason}`);
  return json({
    type: 9,
    data: {
      custom_id: "app:mod:add",
      title: "Apply as a moderator",
      components: [
        textField("Your timezone or country", "timezone", { max: 100, placeholder: "Like IST (India) or GMT+1" }),
        selectField(
          "How active can you be?",
          "pace",
          Object.entries(moderatorPaces).map(([value, label]) => ({ value, label })),
        ),
        textField("Moderation experience", "experience", { long: true, max: MOD_ANSWER_MAX, placeholder: "Servers you helped run, what you did there. None yet? Say so." }),
        textField("Why do you want to help?", "why", { long: true, max: MOD_ANSWER_MAX }),
        textField("Links (optional)", "links", { long: true, max: 600, required: false, placeholder: `Your socials or servers, one per line, up to ${MAX_LINKS}` }),
      ],
    },
  });
}

export async function submitModeratorApply(env: Env, it: Interaction, ctx: Ctx) {
  const user = await linkedUser(env.DB, discordIdOf(it));
  if (!user) return needLogin("apply as a moderator");
  const v = modalValues(it);
  try {
    const saved = await submitModeratorApplicationCore(env.DB, user, {
      timezone: one(v.timezone),
      pace: one(v.pace),
      experience: one(v.experience),
      why: one(v.why),
      links: one(v.links).split(/\s+/).filter(Boolean),
    });
    if (env.EMAIL) ctx.waitUntil(env.EMAIL.send(applicationMail(user.name, saved, true)).catch((e) => console.error("[discord] mod apply email", (e as Error).message)));
    return privately(`Application sent. The owner reviews every one by hand. You'll get a DM when it's decided${(await dmsOn(env.DB, user.id)) ? "" : " (turn DMs back on in Account → Settings)"}.`);
  } catch (e) {
    if (e instanceof ActionError) return privately(`${e.message}\n\nPress Moderator application to try again.`);
    throw e;
  }
}

/* ================= DMs ================= */

/** DM ka "Stop these DMs" button */
export async function stopDms(db: D1Database, it: Interaction) {
  const user = await linkedUser(db, discordIdOf(it));
  if (!user) return privately("We couldn't find your L4Packs account.");
  await setDms(db, user.id, false);
  return privately("Done. L4Packs won't DM you about requests and applications anymore. Turn it back on any time in Account → Settings.", {
    components: buttons(linkButton("Account settings", `${SITE}/account/settings`)),
  });
}
