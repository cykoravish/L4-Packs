// Patreon (Phase 8). Next / server-only import nahi: website ke routes, webhook aur worker.ts ka cron teeno yahi chalate hain.
//
// Do alag connect:
// 1. Owner "Connect Patreon page" (/admin/premium): client ke page ka token (encrypted, D1 settings key 'patreon'),
//    page + tiers ki list, aur webhook apne aap ban jaata hai.
// 2. Member "Connect Patreon" (Account → Subscription): sirf pata chalta hai ki kaunsa Patreon account hai. Uska token
//    turant phenk dete hain. Membership hamesha owner ke token se padhi jaati hai (refreshMember), toh ek hi sach.
//
// Kab taaza hota hai: connect pe, webhook pe (join / payment / cancel), aur cron: har Premium member din mein ek baar.
// Secrets: PATREON_CLIENT_ID, PATREON_CLIENT_SECRET (`npx wrangler secret put …`). Na hon toh sab "not connected".
// Docs: https://docs.patreon.com (API v2). User-Agent zaroori hai, warna 403.

import { createHmac, timingSafeEqual } from "node:crypto";
import { queueSync } from "./discord/sync";
import { parsePremium, patreonUrl, type PatreonPage, type PremiumSettings } from "./premium-rules";

export type PatreonEnv = { DB: D1Database; BETTER_AUTH_SECRET: string; BETTER_AUTH_URL: string; PATREON_CLIENT_ID?: string; PATREON_CLIENT_SECRET?: string };

export const patreonReady = (env: PatreonEnv) => Boolean(env.PATREON_CLIENT_ID && env.PATREON_CLIENT_SECRET);
export const CALLBACK_PATH = "/api/patreon/callback";
export const WEBHOOK_PATH = "/api/patreon/webhook";

/** Member se sirf pehchaan: `identity` akela hi hamare page ki membership deta hai, baaki pages ki nahi (utna humein chahiye bhi nahi) */
const MEMBER_SCOPE = "identity";
const OWNER_SCOPE = "identity campaigns campaigns.members w:campaigns.webhook";
const TRIGGERS = ["members:create", "members:update", "members:delete", "members:pledge:create", "members:pledge:update", "members:pledge:delete"];

const API = "https://www.patreon.com/api/oauth2";
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Naya jawab na mile (Patreon band, connection toota) toh bhi itne din Premium chalta rahe */
const GRACE = 7 * DAY;

export class PatreonError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "PatreonError";
  }
}
const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 300);
/** D1 ka CURRENT_TIMESTAMP wala format */
const sqlTime = (ms: number) => new Date(ms).toISOString().slice(0, 19).replace("T", " ");

/* ---------------- Tokens encrypted ---------------- */

const aesKey = async (env: PatreonEnv) =>
  crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`patreon:${env.BETTER_AUTH_SECRET}`)), "AES-GCM", false, ["encrypt", "decrypt"]);

async function seal(env: PatreonEnv, text: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(env), new TextEncoder().encode(text));
  return `${Buffer.from(iv).toString("base64")}.${Buffer.from(data).toString("base64")}`;
}
async function unseal(env: PatreonEnv, sealed: string) {
  const [iv, data] = sealed.split(".").map((s) => Buffer.from(s, "base64"));
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, await aesKey(env), data));
}

/* ---------------- HTTP ---------------- */

type Resource = {
  id: string;
  type: string;
  attributes?: Record<string, unknown>;
  relationships?: Record<string, { data?: { id: string } | { id: string }[] | null } | undefined>;
};
type Doc = { data: Resource | Resource[]; included?: Resource[] };

async function call(url: string, init: RequestInit): Promise<unknown> {
  const res = await fetch(url, { ...init, headers: { "User-Agent": "L4Packs - Website", ...init.headers }, signal: AbortSignal.timeout(10_000) });
  const body = await res.text();
  if (!res.ok) {
    let why = "";
    try {
      const j = JSON.parse(body) as { error?: string; errors?: { detail?: string; title?: string }[] };
      why = j.errors?.[0]?.detail ?? j.errors?.[0]?.title ?? j.error ?? "";
    } catch {}
    throw new PatreonError(res.status, `Patreon ${res.status}${why ? `: ${why}` : ""}`);
  }
  return body ? JSON.parse(body) : null;
}

const api = (token: string, method: string, path: string, body?: unknown) =>
  call(`${API}/v2${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, ...(body !== undefined && { "content-type": "application/json" }) },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  }) as Promise<Doc>;

type Tokens = { access: string; refresh: string; expires: number };
async function tokenCall(env: PatreonEnv, params: Record<string, string>): Promise<Tokens> {
  const t = (await call(`${API}/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ ...params, client_id: env.PATREON_CLIENT_ID!, client_secret: env.PATREON_CLIENT_SECRET! }).toString(),
  })) as { access_token?: string; refresh_token?: string; expires_in?: number | string } | null;
  if (!t?.access_token) throw new PatreonError(502, "Patreon gave no token.");
  return { access: t.access_token, refresh: t.refresh_token ?? "", expires: Date.now() + (Number(t.expires_in) || 30 * 86400) * 1000 };
}

const redirectUri = (env: PatreonEnv) => `${env.BETTER_AUTH_URL}${CALLBACK_PATH}`;
export function authorizeUrl(env: PatreonEnv, kind: "member" | "owner", state: string) {
  const q = new URLSearchParams({
    response_type: "code",
    client_id: env.PATREON_CLIENT_ID!,
    redirect_uri: redirectUri(env),
    scope: kind === "owner" ? OWNER_SCOPE : MEMBER_SCOPE,
    state,
  });
  return `https://www.patreon.com/oauth2/authorize?${q}`;
}
const exchange = (env: PatreonEnv, code: string) => tokenCall(env, { grant_type: "authorization_code", code, redirect_uri: redirectUri(env) });

/* ---------------- Owner ke page ka connection ---------------- */

/** settings key 'patreon'. access / refresh / hookSecret encrypted. busy = token abhi koi aur run badal raha hai (ms) */
type Auth = { access: string; refresh: string; expires: number; hookSecret: string | null; hookError: string | null; error: string | null; busy: number; hookLast?: HookLast };

/** Patreon ka aakhri message (admin page pe dikhta hai, kisi member ka naam nahi). Iske bina pata nahi chalta tha ki khabar kahan ruki */
export type HookLast = { at: number; event: string; result: "updated" | "not-connected" | "other-member" | "retry" };

async function readAuth(db: D1Database): Promise<Auth | null> {
  const row = await db.prepare("SELECT value FROM settings WHERE key = 'patreon'").first<{ value: string }>();
  return row ? (JSON.parse(row.value) as Auth) : null;
}
export async function readPremium(db: D1Database): Promise<PremiumSettings> {
  const row = await db.prepare("SELECT value FROM settings WHERE key = 'premium'").first<{ value: string }>();
  try {
    return parsePremium(row ? JSON.parse(row.value) : null);
  } catch {
    return parsePremium(null);
  }
}

const patchAuth = (db: D1Database, patch: Partial<Auth>) =>
  db.prepare("UPDATE settings SET value = json_patch(value, ?1), updated_at = CURRENT_TIMESTAMP WHERE key = 'patreon'").bind(JSON.stringify(patch)).run();

/** Admin page + Overview: jude hue page ka haal (koi token nahi) */
export async function connectionHealth(env: PatreonEnv) {
  const a = await readAuth(env.DB);
  return { keys: patreonReady(env), connected: Boolean(a), error: a?.error || null, live: Boolean(a?.hookSecret), hookError: a?.hookError ?? null, last: a?.hookLast ? { ...a.hookLast, ms: Date.now() - a.hookLast.at } : null };
}

/**
 * Client ke page ka token. Khatam hone wala ho toh naya. Refresh token ek hi baar chalta hai, isliye ek waqt mein ek hi
 * run badalta hai (busy), doosra tab tak purana use karta hai.
 */
async function creatorToken(env: PatreonEnv): Promise<string> {
  const a = await readAuth(env.DB);
  if (!a || !patreonReady(env)) throw new PatreonError(0, "Patreon isn't connected.");
  const now = Date.now();
  if (a.expires - now > 6 * HOUR) return unseal(env, a.access);
  const lock = await env.DB.prepare(
    "UPDATE settings SET value = json_set(value, '$.busy', ?1) WHERE key = 'patreon' AND json_extract(value, '$.refresh') = ?2 AND coalesce(json_extract(value, '$.busy'), 0) < ?3",
  )
    .bind(now, a.refresh, now - 60_000)
    .run();
  if (lock.meta.changes) {
    try {
      const t = await tokenCall(env, { grant_type: "refresh_token", refresh_token: await unseal(env, a.refresh) });
      await patchAuth(env.DB, { access: await seal(env, t.access), refresh: await seal(env, t.refresh), expires: t.expires, busy: 0, error: "" });
      return t.access;
    } catch (e) {
      await patchAuth(env.DB, { error: `Couldn't renew the Patreon connection (${errorText(e)}). Connect the page again.` });
      console.error("[patreon] refresh", errorText(e));
    }
  }
  if (a.expires > now) return unseal(env, a.access);
  throw new PatreonError(0, "The Patreon connection needs to be renewed.");
}

/**
 * Owner wapas aaya: token, page, tiers aur webhook. Page ki public info 'premium' settings mein, token 'patreon' mein.
 * Webhook na bane toh bhi connect ho jaata hai (tab din mein ek baar wali check chalti hai), wajah admin page pe.
 */
export async function connectPage(env: PatreonEnv, code: string): Promise<{ page: PatreonPage; hookError: string | null }> {
  const t = await exchange(env, code);
  const doc = await api(t.access, "GET", "/campaigns?include=tiers&fields%5Bcampaign%5D=creation_name,url,vanity&fields%5Btier%5D=title,amount_cents,published");
  const c = [doc.data].flat()[0];
  if (!c) throw new PatreonError(404, "This Patreon account has no creator page.");
  const mine = new Set([c.relationships?.tiers?.data ?? []].flat().map((x) => x.id));
  const page: PatreonPage = {
    campaignId: c.id,
    name: String(c.attributes?.creation_name || c.attributes?.vanity || "Patreon"),
    url: patreonUrl(c.attributes?.url),
    // Free tier (0) se Premium nahi milta, isliye list mein nahi
    tiers: (doc.included ?? [])
      .filter((x) => x.type === "tier" && mine.has(x.id) && x.attributes?.published !== false && Number(x.attributes?.amount_cents) > 0)
      .map((x) => ({ id: x.id, title: String(x.attributes?.title ?? "Tier"), cents: Number(x.attributes?.amount_cents) }))
      .sort((a, b) => a.cents - b.cents),
  };

  let hookSecret: string | null = null;
  let hookError: string | null = null;
  const uri = `${env.BETTER_AUTH_URL}${WEBHOOK_PATH}`;
  if (!uri.startsWith("https://")) hookError = "Live updates only work on the live site.";
  else {
    try {
      const old = await api(t.access, "GET", "/webhooks?fields%5Bwebhook%5D=uri");
      for (const w of [old.data].flat()) if (w.attributes?.uri === uri) await api(t.access, "DELETE", `/webhooks/${encodeURIComponent(w.id)}`);
      const made = await api(t.access, "POST", "/webhooks", {
        data: { type: "webhook", attributes: { triggers: TRIGGERS, uri }, relationships: { campaign: { data: { type: "campaign", id: c.id } } } },
      });
      const secret = [made.data].flat()[0]?.attributes?.secret;
      if (typeof secret !== "string" || !secret) throw new PatreonError(502, "Patreon gave no webhook secret.");
      hookSecret = await seal(env, secret);
    } catch (e) {
      hookError = errorText(e);
      console.error("[patreon] webhook setup", hookError);
    }
  }

  const auth: Auth = { access: await seal(env, t.access), refresh: await seal(env, t.refresh), expires: t.expires, hookSecret, hookError, error: null, busy: 0 };
  const before = await readPremium(env.DB);
  const save = "INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP";
  await env.DB.batch([
    env.DB.prepare(save).bind("patreon", JSON.stringify(auth)),
    // Chune hue tiers wahi rahein jo is page pe abhi bhi hain (parsePremium baaki hata deta hai)
    env.DB.prepare(save).bind("premium", JSON.stringify(parsePremium({ ...before, page }))),
  ]);
  return { page, hookError };
}

/* ---------------- Members ---------------- */

/**
 * Patreon connect ke waqt kabhi kabhi membership khaali bhejta hai, paid member ke liye bhi (developer forum pe kai
 * reports). Tab client ke page ki member list mein us Patreon id ko dhoondo (purani + nayi dono membership). Ek page = 1000 members.
 */
async function findMemberIds(token: string, campaignId: string, patreonUserId: string): Promise<string[]> {
  const ids: string[] = [];
  let cursor = "";
  for (let i = 0; i < 10; i++) {
    const doc = (await api(
      token,
      "GET",
      `/campaigns/${encodeURIComponent(campaignId)}/members?include=user&page%5Bcount%5D=1000${cursor && `&page%5Bcursor%5D=${encodeURIComponent(cursor)}`}`,
    )) as Doc & { meta?: { pagination?: { cursors?: { next?: string | null } } } };
    ids.push(...[doc.data].flat().filter((m) => [m.relationships?.user?.data ?? []].flat()[0]?.id === patreonUserId).map((m) => m.id));
    cursor = doc.meta?.pagination?.cursors?.next ?? "";
    if (!cursor) break;
  }
  return ids;
}

type Member = { id: string; userId: string; status: string; tiers: { id: string; title: string }[]; nextCharge: number | null; /** Agla payment hoga hi nahi */ noCharge: boolean };

/** Client ke token se ek membership. null = ab hai hi nahi (404) */
async function fetchMember(token: string, memberId: string): Promise<Member | null> {
  let doc: Doc;
  try {
    doc = await api(
      token,
      "GET",
      `/members/${encodeURIComponent(memberId)}?include=currently_entitled_tiers,user&fields%5Bmember%5D=patron_status,next_charge_date,will_pay_amount_cents,is_gifted&fields%5Btier%5D=title`,
    );
  } catch (e) {
    if (e instanceof PatreonError && e.status === 404) return null;
    throw e;
  }
  const m = [doc.data].flat()[0];
  const title = new Map((doc.included ?? []).filter((x) => x.type === "tier").map((x) => [x.id, String(x.attributes?.title ?? "")]));
  const next = Date.parse(String(m.attributes?.next_charge_date ?? ""));
  return {
    id: m.id,
    userId: [m.relationships?.user?.data ?? []].flat()[0]?.id ?? "",
    status: String(m.attributes?.patron_status ?? ""),
    tiers: [m.relationships?.currently_entitled_tiers?.data ?? []].flat().map((x) => ({ id: x.id, title: title.get(x.id) ?? "" })),
    nextCharge: Number.isFinite(next) ? next : null,
    noCharge: m.attributes?.will_pay_amount_cents === 0 && m.attributes?.is_gifted !== true,
  };
}

/**
 * Premium tier ka access hai? Patreon "currently entitled" mein woh bhi rakhta hai jisne cancel kiya par jiska paid waqt
 * baaki hai. Payment decline = nahi.
 */
const isActive = (m: Member, s: PremiumSettings) => m.status !== "declined_patron" && m.tiers.some((t) => s.tierIds.includes(t.id));

/** saveMember ki query mein do jagah: ?10 = naya nishaan (null = pata nahi), ?7 = agli tareekh */
const CANCELLED = "(CASE WHEN ?10 IS NOT NULL THEN ?10 WHEN next_charge IS NOT ?7 THEN 0 ELSE cancelled END)";

/**
 * Cancel ke baad bhi Patreon "active_patron" aur wahi next_charge_date deta hai (client ka test, 2 Jan), cancel sirf event ya zero
 * amount se pata chalta hai. null = is jawab se pata nahi: purana nishaan rahe, jab tak agli tareekh na badle.
 */
function cancelMark(m: Member | null, active: boolean, event: string) {
  if (!m || !active) return 0;
  if (m.noCharge || event === "members:pledge:delete") return 1;
  return event === "members:pledge:create" || event === "members:pledge:update" ? 0 : null;
}

async function saveMember(env: PatreonEnv, s: PremiumSettings, userId: string, m: Member | null, event = "") {
  const now = Date.now();
  const active = m ? isActive(m, s) : false;
  const shown = m?.tiers.find((t) => s.tierIds.includes(t.id)) ?? m?.tiers[0];
  await env.DB.batch([
    env.DB.prepare(
      // Cancel: Premium theek us tareekh ko khatam, uske upar ke 7 din nahi
      `UPDATE patreon_links SET member_id = ?2, status = ?3, tier_ids = ?4, tier = ?5, active = ?6, next_charge = ?7, next_check = ?9,
              cancelled = ${CANCELLED}, valid_until = CASE WHEN ${CANCELLED} = 1 AND ?7 IS NOT NULL THEN ?7 ELSE ?8 END,
              checked_at = CURRENT_TIMESTAMP WHERE user_id = ?1`,
    ).bind(
      userId,
      m?.id ?? null,
      m?.status ?? "",
      JSON.stringify(m?.tiers.map((t) => t.id) ?? []),
      shown?.title ?? "",
      active ? 1 : 0,
      m?.nextCharge ? sqlTime(m.nextCharge) : null,
      sqlTime(Math.max(now, m?.nextCharge ?? 0) + GRACE),
      active ? sqlTime(now + DAY) : null,
      cancelMark(m, active, event),
    ),
    // Discord ka L4 Premium role (bot thodi der mein laga / hata deta hai)
    queueSync(env.DB, userId),
  ]);
  return active;
}

/**
 * Member "Connect Patreon" se wapas aaya. Uska token sirf yahin, ek baar: Patreon id + hamare page ki membership.
 * "taken" = yeh Patreon kisi aur website account se juda hai.
 */
export async function connectMember(env: PatreonEnv, userId: string, code: string): Promise<"premium" | "no-tier" | "taken"> {
  const t = await exchange(env, code);
  const doc = await api(t.access, "GET", "/identity?include=memberships&fields%5Buser%5D=full_name");
  const me = [doc.data].flat()[0];
  const memberIds = [me.relationships?.memberships?.data ?? []].flat().map((x) => x.id);
  const saved = await env.DB.prepare(
    `INSERT INTO patreon_links (user_id, patreon_user_id, name) SELECT ?1, ?2, ?3
     WHERE NOT EXISTS (SELECT 1 FROM patreon_links WHERE patreon_user_id = ?2 AND user_id <> ?1)
     ON CONFLICT (user_id) DO UPDATE SET patreon_user_id = ?2, name = ?3`,
  )
    .bind(userId, me.id, String(me.attributes?.full_name ?? "").slice(0, 100))
    .run();
  if (!saved.meta.changes) return "taken";

  const s = await readPremium(env.DB);
  let best: Member | null = null;
  const pick = async (token: string, ids: string[]) => {
    for (const id of ids.slice(0, 3)) {
      const m = await fetchMember(token, id);
      // Sirf isi bande ki membership (client ke token se sirf uske page ke members milte hain)
      if (m && m.userId === me.id && (!best || isActive(m, s))) best = m;
    }
  };
  if (memberIds.length) await pick(await creatorToken(env), memberIds);
  if (!best && s.page) {
    try {
      const token = await creatorToken(env);
      await pick(token, await findMemberIds(token, s.page.campaignId, me.id));
    } catch (e) {
      // Connect phir bhi ho gaya: join / payment ka webhook baad mein bata dega
      console.error("[patreon] member list", errorText(e));
    }
  }
  return (await saveMember(env, s, userId, best)) ? "premium" : "no-tier";
}

type LinkRow = { user_id: string; patreon_user_id: string; member_id: string | null };

/** Webhook: Patreon ne bheja hai (signature) → us member ka taaza haal khud padho. Message ka content hum maante nahi, sirf kiska hai */
export async function handleWebhook(env: PatreonEnv, body: string, signature: string | null, event = ""): Promise<number> {
  const auth = await readAuth(env.DB);
  if (!auth?.hookSecret || !signature) return 401;
  const want = Buffer.from(createHmac("md5", await unseal(env, auth.hookSecret)).update(body).digest("hex"));
  const got = Buffer.from(signature.trim().toLowerCase());
  if (want.length !== got.length || !timingSafeEqual(want, got)) return 401;

  let m: Resource | undefined;
  try {
    m = [(JSON.parse(body) as Doc).data].flat()[0];
  } catch {
    return 400;
  }
  const patreonUser = [m?.relationships?.user?.data ?? []].flat()[0]?.id ?? "";
  if (!m || m.type !== "member") return 200;
  const link = await env.DB.prepare("SELECT user_id, patreon_user_id, member_id FROM patreon_links WHERE member_id = ?1 OR patreon_user_id = ?2")
    .bind(m.id, patreonUser)
    .first<LinkRow>();
  const note = (result: HookLast["result"]) => patchAuth(env.DB, { hookLast: { at: Date.now(), event: event.slice(0, 40), result } });
  if (!link) {
    // Website se juda nahi: connect karega tab pata chalega
    await note("not-connected");
    return 200;
  }
  try {
    await note((await refreshMember(env, link, m.id, event)) ? "updated" : "other-member");
  } catch (e) {
    // Patreon ko dobara bhejne ki zarurat nahi, cron 10 min mein khud poochta hai
    console.error("[patreon] webhook", errorText(e));
    await env.DB.prepare("UPDATE patreon_links SET member_id = coalesce(member_id, ?2), next_check = CURRENT_TIMESTAMP WHERE user_id = ?1").bind(link.user_id, m.id).run();
    await note("retry");
  }
  return 200;
}

/** false = yeh membership is account ki nahi (ya purani wali hai), kuch nahi badla */
async function refreshMember(env: PatreonEnv, link: LinkRow, memberId: string, event = ""): Promise<boolean> {
  const [s, token] = [await readPremium(env.DB), await creatorToken(env)];
  const m = await fetchMember(token, memberId);
  if (m && m.userId !== link.patreon_user_id) return false;
  // Chhod ke dobara join kiya = nayi membership id. Purani wali ka der se aaya event nayi ko na mitaye
  if (link.member_id && link.member_id !== memberId && !(m && isActive(m, s))) return false;
  await saveMember(env, s, link.user_id, m, event);
  return true;
}

/**
 * Cron (har 10 min): jinki check ka waqt aa gaya (Premium wale din mein ek baar, ya webhook fail hua tha). Lautata hai
 * kitni bahar ki calls hui (Workers Free: ek run mein 50, Discord ke saath baantna hai).
 */
export async function recheckMembers(env: PatreonEnv, limit: number) {
  if (!patreonReady(env)) return 0;
  const { results } = await env.DB.prepare(
    // Pehle 1 ghanta aage: Patreon band ho toh har 10 min usi pe atke na rahein
    `UPDATE patreon_links SET next_check = datetime('now', '+1 hour')
     WHERE user_id IN (SELECT user_id FROM patreon_links WHERE next_check <= CURRENT_TIMESTAMP AND member_id IS NOT NULL ORDER BY next_check LIMIT ?1)
     RETURNING user_id, patreon_user_id, member_id`,
  )
    .bind(limit)
    .all<LinkRow>();
  let calls = 0;
  for (const link of results) {
    calls++;
    try {
      await refreshMember(env, link, link.member_id!);
    } catch (e) {
      console.error("[patreon] recheck", errorText(e));
      // Connection hi kharab hai: baaki members pe bhi yahi hoga
      if (e instanceof PatreonError && (e.status === 0 || e.status === 401)) {
        if (e.status === 401) await patchAuth(env.DB, { error: "Patreon refused the connection. Connect the page again." });
        break;
      }
    }
  }
  return results.length ? calls + 1 : 0;
}
