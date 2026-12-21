// Discord D4: /request, /apply, pop-up forms (modal), +1 button, "Stop these DMs". Next import nahi (worker.ts).
// Request + application wahi rules / table use karte hain jo website (request-core, application-core): admin panel
// mein dono ek hi list mein aate hain (from_discord = 1).
//
// Discord ke modal mein ab dropdown bhi aata hai: Label (type 18) ke andar text input (4) ya select (3).

import { ActionError } from "../action-error";
import { applicationMail, myApplicationCore, submitApplicationCore, type Applicant } from "../application-core";
import { applicationKinds, applicationPaces, isPackCategory, MAX_LINKS, type ApplicationInput } from "../application-rules";
import { isActive, toAccess } from "../permissions";
import { addRequestCore, setVoteCore } from "../request-core";
import { REQUEST_DETAILS_MAX, REQUEST_SOURCE_MAX, REQUEST_TITLE_MAX, requestKinds, statusLabel, type RequestKind, type RequestStatus } from "../request-rules";
import { discordApi, DiscordError, type DiscordEnv } from "./api";
import { buttons, linkButton, SITE } from "./links";
import { dmsOn, setDms } from "./notify";
import { characterCard, cut, findCharacters, LIME, type Choice, type Message } from "./search";

type Env = DiscordEnv & { DB: D1Database; EMAIL?: { send(m: unknown): Promise<unknown> } };
type Ctx = Pick<ExecutionContext, "waitUntil">;

export type Interaction = {
  type: 1 | 2 | 3 | 4 | 5;
  application_id: string;
  token: string;
  guild_id?: string;
  member?: { user: { id: string; username: string }; roles: string[]; premium_since?: string | null };
  /** DM mein `member` nahi aata, `user` aata hai */
  user?: { id: string; username: string };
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

type Linked = Applicant & { name: string };

/** Discord id → website account (login ek baar website pe zaroori, wahi member ki pehchaan hai) */
async function linkedUser(db: D1Database, discordId: string | null): Promise<Linked | null> {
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

const kindLabel = Object.fromEntries(requestKinds) as Record<RequestKind, string>;

/** Request ka card: public message (+1 button sab dabate hain, ginti isi message mein badalti hai) */
async function requestCard(db: D1Database, id: number): Promise<Message | null> {
  const r = await db
    .prepare(
      `SELECT r.title, r.source_name AS source, r.kind, r.details, r.votes, r.status, r.priority, r.reject_reason AS reason, r.pack_id AS packId, c.label AS category
       FROM requests r LEFT JOIN categories c ON c.id = r.category_id WHERE r.id = ?1`,
    )
    .bind(id)
    .first<{ title: string; source: string; kind: RequestKind; details: string; votes: number; status: RequestStatus; priority: number; reason: string | null; packId: number | null; category: string | null }>();
  if (!r) return null;
  const open = r.status === "open";
  const lines = [
    [r.category, kindLabel[r.kind] === "Either" ? "Scenepack or clip pack" : kindLabel[r.kind], r.priority ? "⭐ Priority" : null].filter(Boolean).join(" · "),
    r.details ? `> ${cut(r.details, 300)}` : null,
    r.status === "rejected" && r.reason ? `**Why not:** ${cut(r.reason, 300)}` : null,
  ].filter(Boolean);
  return {
    embeds: [
      {
        title: cut(`${r.title}${r.source ? ` · ${r.source}` : ""}`, 250),
        url: `${SITE}/request`,
        color: open ? LIME : 0x2b2d31,
        description: lines.join("\n"),
        fields: [
          { name: "Status", value: statusLabel[r.status], inline: true },
          { name: "Votes", value: String(r.votes), inline: true },
        ],
        footer: { text: open ? "Press +1 if you want it too. Most voted gets cut first." : "Votes are closed for this one." },
      },
    ],
    components: buttons(
      open && { type: 2, style: 1, label: `+1 (${r.votes})`, custom_id: `req:vote:${id}`, emoji: { name: "👍" } },
      r.status === "done" && r.packId ? linkButton("Get it", `${SITE}/pack/${r.packId}`) : linkButton("See the queue", `${SITE}/request`),
    ),
  };
}

/** /request ke suggestions: jo likha woh nayi request, site pe maujood characters, queue ki requests */
export async function requestSuggestions(db: D1Database, raw: unknown): Promise<Choice[]> {
  const typed = typeof raw === "string" ? raw.trim().slice(0, REQUEST_TITLE_MAX) : "";
  const q = typed.toLowerCase();
  const out: Choice[] = [];
  if (typed) out.push({ name: cut(`➕ Request "${typed}"`), value: `new:${typed}`.slice(0, 100) });
  if (!q) {
    const { results } = await db
      .prepare("SELECT id, title, source_name AS source, votes FROM requests WHERE status = 'open' ORDER BY priority DESC, votes DESC, id DESC LIMIT 20")
      .all<{ id: number; title: string; source: string; votes: number }>();
    return results.map((r) => ({ name: cut(`👍 ${r.title}${r.source ? ` · ${r.source}` : ""} (${r.votes} votes)`), value: `r:${r.id}` }));
  }
  const [chars, { results: reqs }] = await Promise.all([
    findCharacters(db, q, 8),
    db
      .prepare(
        `SELECT id, title, source_name AS source, votes, status FROM requests
         WHERE status IN ('open', 'in-progress') AND (instr(lower(title), ?1) > 0 OR instr(lower(source_name), ?1) > 0)
         ORDER BY votes DESC LIMIT 12`,
      )
      .bind(q)
      .all<{ id: number; title: string; source: string; votes: number; status: RequestStatus }>(),
  ]);
  for (const c of chars) out.push({ name: cut(`✅ Already on L4: ${c.name} · ${c.title}`), value: `c:${c.id}` });
  for (const r of reqs) out.push({ name: cut(`${r.status === "open" ? "👍" : "✂️"} Requested: ${r.title}${r.source ? ` · ${r.source}` : ""} (${r.votes} votes)`), value: `r:${r.id}` });
  return out.slice(0, 25);
}

/** Request ka pop-up form. `who` / `title` pehle se bhare ho sakte hain */
function requestModal(prefill: { who?: string; title?: string } = {}) {
  return json({
    type: 9,
    data: {
      custom_id: "req:add",
      title: "Request a pack",
      components: [
        textField("Who do you need?", "who", { max: REQUEST_TITLE_MAX, value: prefill.who, placeholder: "A character or a moment, like Toji Fushiguro" }),
        textField("From which title?", "title", { max: REQUEST_SOURCE_MAX, value: prefill.title, placeholder: "Anime, movie, series or game, like Jujutsu Kaisen" }),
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

/** /request [query] */
export async function requestCommand(db: D1Database, it: Interaction) {
  const raw = it.data?.options?.find((o) => o.name === "query")?.value;
  const value = typeof raw === "string" ? raw.trim().slice(0, 100) : "";
  const pick = value.match(/^([cr]):(\d{1,9})$/);
  if (pick?.[1] === "c") {
    const card = await characterCard(db, Number(pick[2]));
    if (card)
      return privately("**Already on L4Packs.** Check these first. Need something different of them? Request it anyway.", {
        embeds: card.embeds,
        components: [...(card.components as unknown[]), ...buttons({ type: 2, style: 2, label: "Request anyway", custom_id: `req:form:c:${pick[2]}` })],
      });
  }
  if (pick?.[1] === "r") {
    const card = await requestCard(db, Number(pick[2]));
    if (card) return reply({ content: "Already in the queue. Press +1 if you want it too.", flags: 64, ...card });
  }
  return requestModal({ who: value.replace(/^new:/, "") });
}

/** "Request it" / "Request anyway" / panel ka button: form kholo (character se bhara hua) */
export async function requestFormButton(db: D1Database, arg: string) {
  const [type, rest] = [arg.slice(0, 1), arg.slice(2)];
  if (type === "c" && /^\d{1,9}$/.test(rest)) {
    const c = await db
      .prepare("SELECT ch.name, s.title FROM characters ch JOIN sources s ON s.id = ch.source_id WHERE ch.id = ?1")
      .bind(Number(rest))
      .first<{ name: string; title: string }>();
    return requestModal(c ? { who: c.name, title: c.title } : {});
  }
  return requestModal({ who: type === "t" ? rest : "" });
}

/** Form bheja */
export async function submitRequest(db: D1Database, it: Interaction) {
  const user = await linkedUser(db, discordIdOf(it));
  if (!user) return needLogin("send a request");
  if (!isActive(user)) return privately("Your L4Packs account is suspended right now.");
  const v = modalValues(it);
  // Premium (Phase 8 / D6) + server boosters: queue mein upar (client, 14 Dec)
  const booster = Boolean(it.member?.premium_since);
  try {
    const r = await addRequestCore(db, user.id, { title: one(v.who), source: one(v.title), kind: one(v.kind), details: one(v.note) }, { priority: booster, fromDiscord: true });
    const card = await requestCard(db, r.id);
    if (r.merged) return privately(`Someone already asked for this, so we added your +1 instead. It has **${r.votes}** votes now.`, card ?? {});
    // Naya: channel mein sabko dikhe, taaki baaki +1 kar sakein
    return reply({
      content: `<@${discordIdOf(it)}> requested a pack.${booster ? " ⭐ Server booster: it goes to the top of the queue." : ""} You'll get a DM when it's being cut and when it's up.`,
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
  const card = await requestCard(env.DB, id);
  // Jisne dabaya use alag se chhota jawab (followup, sirf use dikhe)
  ctx.waitUntil(
    discordApi(env, "POST", `/webhooks/${it.application_id}/${it.token}`, {
      content: had ? `Your +1 is removed. ${votes} votes now.` : `Your +1 is in. ${votes} votes now. You'll get a DM when it's up.`,
      flags: 64,
    }).catch((e) => console.error("[discord] vote reply", e instanceof DiscordError ? `${e.status} ${e.message}` : e)),
  );
  return json({ type: 7, data: { allowed_mentions: { parse: [] }, ...card } });
}

/* ================= Creator applications ================= */

/** /apply + "Become a creator" button: pehle check (login, pehle se waiting?), phir form */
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
        `${e.message}${e.message.startsWith("Pick the categories") ? "\nPick at least one category when you apply for scenepacks & clip packs." : ""}\n\nPress the button or use /apply to try again. You can also apply on the website.`,
        { components: buttons(linkButton("Apply on the website", `${SITE}/creators/apply`)) },
      );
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

/* ================= #requests ka panel ================= */

export function requestPanelMessage() {
  return {
    embeds: [
      {
        title: "Request a pack",
        color: LIME,
        description: [
          "Missing a character? Ask for it here. Same queue as l4packs.com/request.",
          "",
          "📝 **Request a pack**: a short form. Check `/search` first, it may already be on the site.",
          "👍 **+1**: press it on any request you want too. The most voted ones get cut first.",
          "📬 You get a **DM** when your request is being cut and when it's up.",
          "⭐ **Server boosters** go to the top of the queue.",
          "",
          "Log in on l4packs.com once with your Discord account to request or vote.",
        ].join("\n"),
      },
    ],
    components: buttons(
      { type: 2, style: 1, label: "Request a pack", custom_id: "req:form:t:", emoji: { name: "📝" } },
      { type: 2, style: 2, label: "Become a creator", custom_id: "app:open", emoji: { name: "✍️" } },
      linkButton("See the queue", `${SITE}/request`),
    ),
    allowed_mentions: { parse: [] },
  };
}
