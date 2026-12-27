import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { ActionError, type Actor } from "@/lib/guard";
import { isOwner } from "@/lib/permissions";
import { DL_PATH, defaultDownloadSettings, fileSafe, kitTypes, LINK_MINUTES, packNumbers, parseDownloadSettings, PASS_HOURS, perPeriod, periodWindow, unpackNumbers, type DownloadSettings } from "@/lib/download-rules";
import { isFileKit, type FileKit } from "@/lib/kit-rules";
import { hasPremium, PREMIUM_SQL } from "@/lib/premium-rules";
import { signDownload, type DownloadTicket } from "@/lib/download-core";
import { pickWeighted, sponsorWait, type GatewaySponsor } from "@/lib/promo-rules";
import { readToken, signToken } from "@/lib/upload-core";
import { getDb } from "../d1";
import { auditAfterChange } from "./audit";
import { gatewaySponsorsQuery, toGatewaySponsors, type GatewayRow } from "./promos";
import { addDays, statsDay } from "@/lib/stats-rules";
import { recordDownload } from "./stats";

/* ---------------- Settings (owner) ---------------- */

/**
 * Cache ke bina, hamesha taaza: admin page + asli download check. Public pages site.ts ka cached
 * getDownloadSettings() padhte hain (catalog tag ke saath; yahan se site.ts import karna circular ho jaata).
 */
export async function getDownloadSettingsFresh(): Promise<DownloadSettings> {
  return toSettings(await settingsQuery(await getDb()).first<SettingsRow>());
}

type SettingsRow = { value: string };
const settingsQuery = (db: D1Database) => db.prepare("SELECT value FROM settings WHERE key = 'downloads'");
const toSettings = (row: SettingsRow | null | undefined): DownloadSettings =>
  // Baad mein naya field jude toh purani saved value ke saath uska default chale
  (row && parseDownloadSettings({ ...defaultDownloadSettings, ...JSON.parse(row.value) })) || defaultDownloadSettings;

export async function saveDownloadSettings(actor: Actor, raw: unknown) {
  if (!isOwner(actor)) throw new ActionError("forbidden", "Only the owner can change this.");
  const next = parseDownloadSettings(raw);
  if (!next) throw new ActionError("invalid", "Check the values and try again.");
  const db = await getDb();
  await db.batch([
    db
      .prepare(
        `INSERT INTO settings (key, value) VALUES ('downloads', ?1)
         ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP WHERE value <> excluded.value`,
      )
      .bind(JSON.stringify(next)),
    auditAfterChange(db, actor, {
      action: "settings.downloads",
      targetType: "settings",
      targetId: "downloads",
      targetLabel: "Download settings",
      details: {
        gateway: next.gatewayEnabled ? `on (${next.countdownSeconds}s)` : "off",
        free: `${next.freeLimit} free downloads ${perPeriod[next.freePeriod]}`,
        kit: kitTypes.map(([k, label]) => `${label}: ${[next.kit[k].counted && "counted", next.kit[k].gateway && "gateway"].filter(Boolean).join(" + ") || "free"}`).join(", "),
      },
    }),
  ]);
}

/* ---------------- Premium (provider-neutral) ---------------- */

/** Premium hai? Patreon ka tier ya owner ka diya hua (lib/premium-rules.ts). Doosra payment provider aaye toh sirf wahan judega. */
export const isPremium = async (userId: string) => hasPremium(await getDb(), userId);

/* ---------------- Meter (kitne free downloads bache) ---------------- */

export type Meter = {
  premium: boolean;
  /** Owner (client, 19 Dec): koi limit nahi, gateway nahi */
  owner: boolean;
  /** premium ya owner: na limit, na gateway */
  unlimited: boolean;
  blocked: boolean;
  used: number;
  limit: number;
  period: DownloadSettings["freePeriod"];
  /** Agla refill (ISO) */
  resetAt: string;
};

type MemberRow = { premium: number; blocked: number } & Record<DownloadSettings["freePeriod"], number>;

/**
 * Premium, block aur kitne free downloads hue (sirf `free = 1`: pack, free member). Teeno period ek saath gine jaate hain:
 * kaunsa chalu hai woh settings batati hai, aur woh isi batch mein aa rahi hai.
 */
const memberQuery = (db: D1Database, userId: string) => {
  const used = (from: string) => `(SELECT count(*) FROM download_events WHERE user_id = ?1 AND free = 1 AND created_at >= ${from})`;
  return db
    .prepare(
      `SELECT ${PREMIUM_SQL("?1")} AS premium, EXISTS (SELECT 1 FROM download_blocks WHERE user_id = ?1) AS blocked,
              ${used("?2")} AS day, ${used("?3")} AS week, ${used("?4")} AS month`,
    )
    .bind(userId, periodWindow("day").from, periodWindow("week").from, periodWindow("month").from);
};

function toMeter(actor: Actor, s: DownloadSettings, row: MemberRow | undefined): Meter {
  // Query hamesha ek row deti hai. Na aaye toh galti, "0 use hue" maan ke limit kholna nahi
  if (!row) throw new Error("member row missing");
  const owner = isOwner(actor);
  const premium = Boolean(row.premium);
  return {
    premium,
    owner,
    unlimited: premium || owner,
    blocked: Boolean(row.blocked),
    used: row[s.freePeriod],
    limit: s.freeLimit,
    period: s.freePeriod,
    resetAt: periodWindow(s.freePeriod).reset.toISOString(),
  };
}

export async function getMeter(actor: Actor): Promise<Meter> {
  const db = await getDb();
  const [settings, member] = await db.batch([settingsQuery(db), memberQuery(db, actor.id)]);
  return toMeter(actor, toSettings((settings.results as SettingsRow[])[0]), (member.results as MemberRow[])[0]);
}

/**
 * Ek download ke faisle ka saara data ek hi D1 batch mein: item, settings, meter, sponsors, pass pehle gina gaya ya nahi.
 * Pehle yeh 5-6 queries ek ke baad ek chalti thin. Database Singapore mein hai, har query ek poora chakkar: Download dabane
 * pe aadha second se upar sirf inhi mein jaata tha (client, 26 Dec: "slight delay"). Nayi read yahin jodo, alag await nahi.
 */
async function load<T>(actor: Actor, item: (db: D1Database) => D1PreparedStatement, passId: string | null = null) {
  const db = await getDb();
  const [i, s, m, g, a] = await db.batch([item(db), settingsQuery(db), memberQuery(db, actor.id), gatewaySponsorsQuery(db), passSeen(db, passId)]);
  const settings = toSettings((s.results as SettingsRow[])[0]);
  return {
    item: (i.results as T[])[0] ?? null,
    settings,
    meter: toMeter(actor, settings, (m.results as MemberRow[])[0]),
    sponsors: toGatewaySponsors(g.results as GatewayRow[]),
    /** Yeh pass pehle gina ja chuka: dobara click = wahi download */
    already: a.results.length > 0,
  };
}

const passSeen = (db: D1Database, passId: string | null) => db.prepare("SELECT 1 AS x FROM download_events WHERE pass_id = ?1").bind(passId);

const canStill = (m: Meter) => m.unlimited || m.used < m.limit;

/* ---------------- Pack download: pass → link ---------------- */

type PackRow = {
  id: number;
  host: "r2" | "mega" | "drive";
  file_key: string | null;
  external_url: string | null;
  type: string;
  format: string | null;
  quality: string;
  season_label: string | null;
  character: string | null;
  source: string;
  library: number;
  /** Ek hi clip chuni ho: uski file (warna null) */
  clip_key: string | null;
};

/** `clip`: sirf ek clip chahiye toh uska number, file bhi isi query mein mil jaati hai */
const packQuery = (id: number, clip: number | null) => (db: D1Database) =>
  db
    .prepare(
      `SELECT p.id, p.host, p.file_key, p.external_url, p.type, p.format, p.quality, p.season_label,
              coalesce(c.name, p.new_character) AS character, s.title AS source,
              EXISTS (SELECT 1 FROM pack_clips k WHERE k.pack_id = p.id) AS library,
              (SELECT k.file_key FROM pack_clips k WHERE k.pack_id = p.id AND k.number = ?2) AS clip_key
       FROM packs p JOIN sources s ON s.id = p.source_id LEFT JOIN characters c ON c.id = p.character_id
       WHERE p.id = ?1 AND p.status = 'published' AND p.deleted_at IS NULL`,
    )
    .bind(id, clip);

/** "Gojo - Jujutsu Kaisen S2 [4K] - L4Packs" */
const packFileName = (p: PackRow, extra = "") =>
  fileSafe(`${[p.character, p.source].filter(Boolean).join(" - ")}${p.season_label ? ` ${p.season_label}` : ""} [${p.quality}]${extra} - L4Packs`);

/**
 * Gateway: admin ne on kiya ho aur koi chalu sponsor ho (warna countdown hi nahi). Kai sponsor hon toh har pass pe ek,
 * weight ke hisaab se. Intezaar usi sponsor ka: video = video ki lambai, timer = uska apna ya settings ka (client, 19 Dec).
 */
function chooseGateway(s: DownloadSettings, sponsors: GatewaySponsor[]): { sponsor: GatewaySponsor | null; wait: number } {
  if (!s.gatewayEnabled) return { sponsor: null, wait: 0 };
  const sponsor = pickWeighted(sponsors, Math.random());
  return sponsor ? { sponsor, wait: sponsorWait(sponsor, s.countdownSeconds) } : { sponsor: null, wait: 0 };
}

/** `r`: kit file (resources) ka pass, `p` tab resource id hai */
type Pass = { u: string; p: number; c: string | null; at: number; w: number; id: string; r?: 1 };

export type PassResult =
  | { ok: true; pass: string; wait: number; sponsor: GatewaySponsor | null; meter: Meter }
  | { ok: false; code: "not-found" | "blocked" | "limit" | "suspended"; message: string; meter?: Meter };

/**
 * Download page khulte hi (login ke saath): kya mil sakta hai, aur gateway ka "start" time server pe likha pass.
 * Countdown browser sirf dikhata hai: link tabhi milta hai jab yahan likhe time se `wait` second guzar jaayein.
 */
export async function startPass(actor: Actor, packId: number, rawClips: unknown): Promise<PassResult> {
  if (!Number.isSafeInteger(packId)) return { ok: false, code: "not-found", message: "This pack is not available any more." };
  const { item: pack, settings, meter, sponsors } = await load<PackRow>(actor, packQuery(packId, null));
  if (!pack) return { ok: false, code: "not-found", message: "This pack is not available any more." };
  let clips: string | null = null;
  if (pack.library && typeof rawClips === "string" && rawClips) {
    const ns = unpackNumbers(rawClips);
    if (!ns?.length) return { ok: false, code: "not-found", message: "Those clips are not in this pack." };
    clips = packNumbers(ns);
  }
  if (meter.blocked) return { ok: false, code: "blocked", message: "Downloads are turned off for your account. Contact us if you think this is a mistake.", meter };
  if (!canStill(meter)) return { ok: false, code: "limit", message: "You have used all your free downloads for now.", meter };

  const { env } = await getCloudflareContext({ async: true });
  const { sponsor, wait } = meter.unlimited ? { sponsor: null, wait: 0 } : chooseGateway(settings, sponsors);
  const pass: Pass = { u: actor.id, p: pack.id, c: clips, at: Date.now(), w: wait, id: crypto.randomUUID() };
  return { ok: true, pass: await signToken(env, "pass", { pass }, PASS_HOURS * 3_600_000), wait, sponsor, meter };
}

export type RedeemResult =
  | { ok: true; url: string; external: boolean; meter: Meter }
  | { ok: false; code: "expired" | "wait" | "not-found" | "blocked" | "limit"; message: string; meter?: Meter }
  /** Kit file pe gateway on hai: browser download page (`page`) kholta hai */
  | { ok: false; code: "gateway"; message: string; page: string; meter?: Meter };

/**
 * Countdown ke baad "Download now": pass check, ginti (ek pass = ek download, dobara click = wahi download, dobara gina
 * nahi jaata), phir 30 min ka signed link (R2) ya Mega / Drive ka asli link (pehli baar yahin dikhta hai).
 */
export async function redeemPass(actor: Actor, token: unknown, ipHash: string): Promise<RedeemResult> {
  const { env } = await getCloudflareContext({ async: true });
  const t = await readToken<{ pass: Pass; exp: number }>(env, typeof token === "string" ? token : null, "pass");
  const pass = t?.pass;
  if (!pass || pass.u !== actor.id) return { ok: false, code: "expired", message: "This download page has expired. Reload the page and try again." };
  // 1.5 s chhoot: browser ka timer aur server ki ghadi bilkul ek nahi hote
  if (Date.now() < pass.at + pass.w * 1000 - 1500) return { ok: false, code: "wait", message: "Wait for the countdown to finish." };

  if (pass.r) return redeemKit(actor, pass, ipHash);

  const picked = pass.c ? unpackNumbers(pass.c) : null;
  const { item: pack, settings, meter, already } = await load<PackRow>(actor, packQuery(pass.p, picked?.length === 1 ? picked[0] : null), pass.id);
  if (!pack) return { ok: false, code: "not-found", message: "This pack is not available any more." };
  if (meter.blocked) return { ok: false, code: "blocked", message: "Downloads are turned off for your account.", meter };
  // Ginti se pehle: clip hat chuki ho toh file nahi milegi, uska download bhi na gine
  if (pack.library && picked?.length === 1 && !pack.clip_key) return { ok: false, code: "not-found", message: "That clip is not in this pack any more.", meter };
  if (!already) {
    // Pass milne aur click ke beech doosre tab se limit bhar gayi ho
    if (!canStill(meter)) return { ok: false, code: "limit", message: "You have used all your free downloads for now.", meter };
    const clipCount = picked?.length ?? null;
    const free = !meter.unlimited;
    const limit = free ? { max: meter.limit, from: periodWindow(settings.freePeriod).from } : null;
    const added = await recordDownload({ kind: "pack", id: pack.id }, actor.id, ipHash, { clips: clipCount, clipList: pass.c, passId: pass.id, free, limit });
    if (added) {
      if (free) meter.used += 1;
    } else if (!(await passSeen(await getDb(), pass.id).first())) {
      // Doosre tab ne isi pal aakhri free download le liya (wahi pass dobara dabaya ho toh row mil jaati, link de do)
      return { ok: false, code: "limit", message: "You have used all your free downloads for now.", meter: { ...meter, used: Math.max(meter.used, meter.limit) } };
    }
  }

  if (pack.host !== "r2") return { ok: true, url: pack.external_url!, external: true, meter };
  let ticket: DownloadTicket | null = null;
  if (pack.library) {
    if (picked?.length === 1) {
      // Ek clip: seedha woh file (ZIP nahi)
      ticket = { f: "file", key: pack.clip_key!, name: packFileName(pack, ` clip ${String(picked[0]).padStart(2, "0")}`) };
    } else ticket = { f: "zip", pack: pack.id, n: pass.c, name: packFileName(pack, pass.c ? " (selected clips)" : "") };
  } else if (pack.file_key) ticket = { f: "file", key: pack.file_key, name: packFileName(pack) };
  if (!ticket) return { ok: false, code: "not-found", message: "This pack has no file yet.", meter };
  return { ok: true, url: `${DL_PATH}?t=${encodeURIComponent(await signDownload(env, ticket, LINK_MINUTES))}`, external: false, meter };
}

/* ---------------- Creator kit file (music, SFX, voice line, picture) ---------------- */

type KitRow = { id: number; title: string | null; kind: FileKit; host: string; file_key: string | null; external_url: string | null };

/** Kit file + faisle ka data. null = file hai hi nahi */
async function loadKit(actor: Actor, id: unknown, passId: string | null = null) {
  if (!Number.isSafeInteger(id) || (id as number) <= 0) return null;
  const { item, ...rest } = await load<KitRow>(actor, kitQuery(id as number), passId);
  return item && isFileKit(item.kind) ? { row: item, ...rest } : null;
}

const kitQuery = (id: number) => (db: D1Database) =>
  db
    .prepare(
      `SELECT id, title, kind, host, file_key, external_url FROM resources
       WHERE id = ?1 AND status = 'published' AND deleted_at IS NULL AND kind <> 'tutorial'`,
    )
    .bind(id);

const kitGone = { ok: false, code: "not-found", message: "This file is not available any more." } as const;
const kitPage = (id: number) => `/download/kit-${id}`;

/** Is kit type ke rules, owner / Premium ke liye dono band. `gateway`: chalu sponsor bhi chahiye (packs jaisa) */
function kitRule(settings: DownloadSettings, kind: FileKit, meter: Meter, sponsors: GatewaySponsor[]) {
  const rule = settings.kit[kind];
  const gateway = rule.gateway && !meter.unlimited && settings.gatewayEnabled && sponsors.length > 0;
  return { counted: rule.counted && !meter.unlimited, gateway };
}

/** Ginti (limit ke saath agar gini jaati hai) + link. false = isi pal limit bhar gayi. */
async function giveKit(actor: Actor, row: KitRow, meter: Meter, counted: boolean, settings: DownloadSettings, ipHash: string, passId: string | null): Promise<RedeemResult> {
  const limit = counted ? { max: meter.limit, from: periodWindow(settings.freePeriod).from } : null;
  const added = await recordDownload({ kind: "resource", id: row.id }, actor.id, ipHash, { passId, free: counted, limit });
  if (added && counted) meter.used += 1;
  if (!added && counted) {
    const again = passId && (await passSeen(await getDb(), passId).first());
    if (!again) return { ok: false, code: "limit", message: "You have used all your free downloads for now.", meter: { ...meter, used: Math.max(meter.used, meter.limit) } };
  }
  if (row.host !== "r2" || !row.file_key) return { ok: true, url: row.external_url!, external: true, meter };
  const { env } = await getCloudflareContext({ async: true });
  const name = fileSafe(`${row.title || row.kind} - L4Packs`);
  return { ok: true, url: `${DL_PATH}?t=${encodeURIComponent(await signDownload(env, { f: "file", key: row.file_key, name }, LINK_MINUTES))}`, external: false, meter };
}

/**
 * Kit ka Download button: login zaroori + ginti (creator analytics). Baaki us type ke admin rules se (client, 19 Dec):
 * default free + unlimited, seedha file. "Counts" on = free limit mein; "gateway" on = download page pe bhejo.
 */
export async function kitDownload(actor: Actor, id: unknown, ipHash: string): Promise<RedeemResult> {
  const found = await loadKit(actor, id);
  if (!found) return kitGone;
  const { row, settings, meter, sponsors } = found;
  if (meter.blocked) return { ok: false, code: "blocked", message: "Downloads are turned off for your account.", meter };
  const rule = kitRule(settings, row.kind, meter, sponsors);
  if (rule.gateway) return { ok: false, code: "gateway", message: "Opening the download page…", page: kitPage(row.id), meter };
  if (rule.counted && !canStill(meter)) return { ok: false, code: "limit", message: "You have used all your free downloads for now.", meter };
  // Pass ke bina: har click ek download (packs ki tarah download page wala "dobara click = wahi" yahan nahi)
  return giveKit(actor, row, meter, rule.counted, settings, ipHash, null);
}

/** Kit ka download page (gateway on ho tab): pass, packs jaisa */
export async function startKitPass(actor: Actor, id: unknown): Promise<PassResult> {
  const found = await loadKit(actor, id);
  if (!found) return kitGone;
  const { row, settings, meter, sponsors } = found;
  if (meter.blocked) return { ok: false, code: "blocked", message: "Downloads are turned off for your account. Contact us if you think this is a mistake.", meter };
  const rule = kitRule(settings, row.kind, meter, sponsors);
  if (rule.counted && !canStill(meter)) return { ok: false, code: "limit", message: "You have used all your free downloads for now.", meter };
  const { env } = await getCloudflareContext({ async: true });
  const { sponsor, wait } = rule.gateway ? chooseGateway(settings, sponsors) : { sponsor: null, wait: 0 };
  const pass: Pass = { u: actor.id, p: row.id, c: null, at: Date.now(), w: wait, id: crypto.randomUUID(), r: 1 };
  return { ok: true, pass: await signToken(env, "pass", { pass }, PASS_HOURS * 3_600_000), wait, sponsor, meter };
}

async function redeemKit(actor: Actor, pass: Pass, ipHash: string): Promise<RedeemResult> {
  const found = await loadKit(actor, pass.p, pass.id);
  if (!found) return kitGone;
  const { row, settings, meter, sponsors, already } = found;
  if (meter.blocked) return { ok: false, code: "blocked", message: "Downloads are turned off for your account.", meter };
  const { counted } = kitRule(settings, row.kind, meter, sponsors);
  if (!already && counted && !canStill(meter)) return { ok: false, code: "limit", message: "You have used all your free downloads for now.", meter };
  // Pehle hi gina ja chuka (wahi pass dobara): giveKit ka insert kuch nahi likhta, link phir milta hai
  return giveKit(actor, row, meter, counted, settings, ipHash, pass.id);
}

/* ---------------- Member ki history + saved packs (account pages) ---------------- */

export type HistoryRow = {
  id: number;
  kind: "pack" | "resource";
  itemId: number;
  clipList: string | null;
  at: string;
  /** Kit file ka naam + type (pack ka naam catalog se aata hai) */
  kitTitle: string | null;
  kitKind: string | null;
};

/** Pichle 30 din ke downloads, naye pehle */
export async function listHistory(userId: string): Promise<HistoryRow[]> {
  const db = await getDb();
  const { results } = await db
    .prepare(
      `SELECT e.id, e.item_kind AS kind, e.item_id AS itemId, e.clip_list AS clipList, e.created_at AS at,
              r.title AS kitTitle, r.kind AS kitKind
       FROM download_events e LEFT JOIN resources r ON e.item_kind = 'resource' AND r.id = e.item_id
       WHERE e.user_id = ?1 AND e.created_at >= datetime('now', '-30 days')
       ORDER BY e.created_at DESC, e.id DESC LIMIT 300`,
    )
    .bind(userId)
    .all<HistoryRow>();
  return results;
}

export async function listSaved(userId: string): Promise<number[]> {
  const db = await getDb();
  const { results } = await db.prepare("SELECT pack_id AS id FROM saved_packs WHERE user_id = ?1 ORDER BY created_at DESC LIMIT 500").bind(userId).all<{ id: number }>();
  return results.map((r) => r.id);
}

/** Dil dabaya: save / hatao. Sirf published pack save hota hai. */
export async function setSaved(userId: string, packId: unknown, saved: boolean) {
  if (!Number.isInteger(packId) || (packId as number) <= 0) throw new ActionError("invalid", "Invalid pack.");
  const db = await getDb();
  if (!saved) {
    await db.prepare("DELETE FROM saved_packs WHERE user_id = ?1 AND pack_id = ?2").bind(userId, packId).run();
    return;
  }
  const r = await db
    .prepare(
      `INSERT INTO saved_packs (user_id, pack_id) SELECT ?1, id FROM packs WHERE id = ?2 AND status = 'published' AND deleted_at IS NULL
       ON CONFLICT DO NOTHING`,
    )
    .bind(userId, packId)
    .run();
  if (!r.meta.changes) {
    const exists = await db.prepare("SELECT 1 AS x FROM saved_packs WHERE user_id = ?1 AND pack_id = ?2").bind(userId, packId).first();
    if (!exists) throw new ActionError("invalid", "This pack is not available any more.");
  }
}

/* ---------------- Owner: overview + restrictions (/admin/downloads) ---------------- */

export type DownloadTotals = { today: number; week: number; all: number; packs: number; kit: number; members: number };

export async function downloadTotals(): Promise<DownloadTotals> {
  const db = await getDb();
  const today = statsDay();
  const row = await db
    .prepare(
      `SELECT count(*) FILTER (WHERE day = ?1) AS today, count(*) FILTER (WHERE day >= ?2) AS week, count(*) AS "all",
              count(*) FILTER (WHERE item_kind = 'pack') AS packs, count(*) FILTER (WHERE item_kind = 'resource') AS kit,
              count(DISTINCT user_id) AS members
       FROM download_events`,
    )
    .bind(today, addDays(today, -6))
    .first<DownloadTotals>();
  return row ?? { today: 0, week: 0, all: 0, packs: 0, kit: 0, members: 0 };
}

export type AdminDownload = {
  id: number;
  kind: "pack" | "resource";
  itemId: number;
  item: string;
  userId: string | null;
  user: string | null;
  image: string | null;
  clips: number | null;
  valid: number;
  reason: string | null;
  flagged: number;
  free: number;
  at: string;
  total: number;
};

export const DOWNLOADS_PAGE = 50;
export const downloadFilters = { all: null, packs: "pack", kit: "resource", "not-counted": "not-counted" } as const;
export type DownloadFilter = keyof typeof downloadFilters;

/** Naye pehle. `q` = member ya item ka naam (instr: D1 mein LIKE ki 50 byte had). `user` = ek hi member. */
export async function listDownloads(opts: { q: string; filter: DownloadFilter; page: number; user?: string | null }): Promise<{ items: AdminDownload[]; total: number }> {
  const db = await getDb();
  const f = downloadFilters[opts.filter];
  const { results } = await db
    .prepare(
      `WITH x AS (
         SELECT e.id, e.item_kind AS kind, e.item_id AS itemId, e.user_id AS userId, e.clips, e.valid, e.reason, e.flagged, e.free, e.created_at AS at,
                u.name AS user, u.image,
                CASE WHEN e.item_kind = 'pack'
                  THEN (SELECT coalesce(c.name, p.new_character, 'Pack') || ' · ' || s.title FROM packs p JOIN sources s ON s.id = p.source_id
                        LEFT JOIN characters c ON c.id = p.character_id WHERE p.id = e.item_id)
                  ELSE (SELECT coalesce(r.title, r.kind) FROM resources r WHERE r.id = e.item_id) END AS item
         FROM download_events e LEFT JOIN users u ON u.id = e.user_id
         WHERE (?1 IS NULL OR (?1 = 'not-counted' AND e.valid = 0) OR e.item_kind = ?1)
           AND (?2 IS NULL OR e.user_id = ?2)
       )
       SELECT *, count(*) OVER () AS total FROM x
       WHERE ?3 = '' OR instr(lower(coalesce(user, '')), ?3) > 0 OR instr(lower(coalesce(item, '')), ?3) > 0
       ORDER BY at DESC, id DESC LIMIT ?4 OFFSET ?5`,
    )
    .bind(f, opts.user ?? null, opts.q.toLowerCase(), DOWNLOADS_PAGE, (opts.page - 1) * DOWNLOADS_PAGE)
    .all<Omit<AdminDownload, "item"> & { item: string | null }>();
  return { items: results.map((r) => ({ ...r, item: r.item ?? "Deleted item" })), total: results[0]?.total ?? 0 };
}

export type BlockedMember = { id: string; name: string; image: string | null; reason: string; by: string | null; at: string };

export async function listBlocked(): Promise<BlockedMember[]> {
  const db = await getDb();
  const { results } = await db
    .prepare(
      `SELECT b.user_id AS id, u.name, u.image, b.reason, a.name AS by, b.created_at AS at
       FROM download_blocks b JOIN users u ON u.id = b.user_id LEFT JOIN users a ON a.id = b.blocked_by
       ORDER BY b.created_at DESC LIMIT 200`,
    )
    .all<BlockedMember>();
  return results;
}

/** Owner kisi ki downloads rokta / kholta hai. Owner apne aap ko nahi rok sakta. */
export async function setDownloadBlock(actor: Actor, userId: unknown, blocked: boolean, rawReason: unknown) {
  if (!isOwner(actor)) throw new ActionError("forbidden", "Only the owner can change this.");
  if (typeof userId !== "string" || !userId) throw new ActionError("invalid", "Invalid member.");
  if (blocked && userId === actor.id) throw new ActionError("invalid", "You can't block your own downloads.");
  const reason = typeof rawReason === "string" ? rawReason.trim().slice(0, 300) : "";
  if (blocked && !reason) throw new ActionError("invalid", "Write a short reason. It helps when you look back later.");
  const db = await getDb();
  const user = await db.prepare("SELECT name FROM users WHERE id = ?1").bind(userId).first<{ name: string }>();
  if (!user) throw new ActionError("invalid", "This member doesn't exist any more.");
  await db.batch([
    blocked
      ? db.prepare("INSERT INTO download_blocks (user_id, reason, blocked_by) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING").bind(userId, reason, actor.id)
      : db.prepare("DELETE FROM download_blocks WHERE user_id = ?1").bind(userId),
    auditAfterChange(db, actor, {
      action: blocked ? "download.block" : "download.unblock",
      targetType: "user",
      targetId: userId,
      targetLabel: user.name,
      details: blocked ? { reason } : {},
    }),
  ]);
}

/** Overview ke liye: packs + kit ke saare views (din ke totals se, sasta) */
export async function viewTotals(): Promise<{ all: number; today: number }> {
  const db = await getDb();
  const row = await db
    .prepare(
      `SELECT coalesce(sum(views), 0) AS "all", coalesce(sum(views) FILTER (WHERE day = ?1), 0) AS today FROM (
         SELECT day, views FROM pack_views UNION ALL SELECT day, views FROM resource_views)`,
    )
    .bind(statsDay())
    .first<{ all: number; today: number }>();
  return row ?? { all: 0, today: 0 };
}
