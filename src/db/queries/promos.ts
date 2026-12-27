import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { ActionError, type Actor } from "@/lib/guard";
import { isOwner } from "@/lib/permissions";
import {
  isSafeHref,
  PROMO_TEXT,
  promoVideoUrl,
  sitePlaces,
  TIMER_MAX,
  TIMER_MIN,
  VIDEO_MAX_SECONDS,
  type GatewaySponsor,
  type PromoKind,
  type SiteCardKind,
  type SitePlace,
  type SitePromo,
  type Unlock,
} from "@/lib/promo-rules";
import { SITE_TAGS, SITE_TTL } from "@/lib/site-cache";
import { addDays, statsDay } from "@/lib/stats-rules";
import { signFile, UNUSED } from "@/lib/upload-core";
import { FILE_PATH } from "@/lib/upload-rules";
import { getDb } from "../d1";
import { auditAfterChange } from "./audit";
import { imageUrl, invalid, text } from "./clean";
import { purge, readyFiles } from "./upload-common";

// Sponsors (Phase 6 step 3). Site cards (site_promos) aur gateway sponsors (gateway_sponsors) alag tables,
// dono sirf owner ke (admin-nav: "owner"). Site inhe cache se padhti hai (catalog tag: har admin action pe naya).

/* ---------------- Public (cached) ---------------- */

type SiteRow = Omit<SitePromo, "video" | "accent"> & { videoKey: string | null; accent: number };
export type GatewayRow = Omit<GatewaySponsor, "video"> & { videoKey: string | null };

const activeOn = "enabled = 1 AND (starts_on IS NULL OR starts_on <= ?1) AND (ends_on IS NULL OR ends_on >= ?1)";

/** Abhi chalu site cards, admin ke order mein. Muddat wale sponsor cache ki wajah se 6 ghante tak der se hat sakte hain */
export const getSitePromos = cache(
  unstable_cache(
    async (): Promise<SitePromo[]> => {
      const db = await getDb();
      const { results } = await db
        .prepare(
          `SELECT id, kind, places, label, title, text, cta, href, image, video_key AS videoKey, accent
           FROM site_promos WHERE ${activeOn} ORDER BY sort, id`,
        )
        .bind(statsDay())
        .all<SiteRow>();
      return results.map(({ videoKey, accent, ...p }) => ({ ...p, accent: accent === 1, video: videoKey ? promoVideoUrl("site", p.id, videoKey) : null }));
    },
    ["site-promos-v1"],
    { tags: SITE_TAGS, revalidate: SITE_TTL },
  ),
);

/** Abhi chalu gateway sponsors ki query. Download pass ise apne batch mein taaza padhta hai (downloads.ts), ek hi D1 chakkar mein */
export const gatewaySponsorsQuery = (db: D1Database) =>
  db
    .prepare(
      `SELECT id, label, title, text, cta, href, image, video_key AS videoKey, unlock, seconds, video_seconds AS videoSeconds, weight
       FROM gateway_sponsors WHERE ${activeOn} ORDER BY id`,
    )
    .bind(statsDay());

export const toGatewaySponsors = (rows: GatewayRow[]): GatewaySponsor[] =>
  rows.map(({ videoKey, ...s }) => ({
    ...s,
    // Video file na ho toh timer (CHECK yeh hone nahi deta, phir bhi)
    unlock: s.unlock === "video" && videoKey ? "video" : "timer",
    video: videoKey ? promoVideoUrl("gateway", s.id, videoKey) : null,
  }));

/** Wahi list cache se: download page (static) pe pehla sponsor dikhane ko. Asli sponsor pass ke saath aata hai */
export const getGatewaySponsors = cache(
  unstable_cache(async (): Promise<GatewaySponsor[]> => toGatewaySponsors((await gatewaySponsorsQuery(await getDb()).all<GatewayRow>()).results), ["gateway-sponsors-v1"], {
    tags: SITE_TAGS,
    revalidate: 3600,
  }),
);

/* ---------------- Views + clicks (/api/promo) ---------------- */

export type PromoEvent = { k: PromoKind; id: number; e: "view" | "click" };

/**
 * Browser ek baar mein kai events bhejta hai (ek page pe 3 cards = ek request). Sirf chalu sponsor ke gine jaate hain,
 * koi bhi id bhej ke table nahi bhar sakta.
 */
export async function recordPromoEvents(events: PromoEvent[]) {
  const sum = new Map<string, { k: PromoKind; id: number; views: number; clicks: number }>();
  for (const ev of events.slice(0, 12)) {
    const key = `${ev.k}:${ev.id}`;
    const row = sum.get(key) ?? { k: ev.k, id: ev.id, views: 0, clicks: 0 };
    if (ev.e === "view") row.views = Math.min(row.views + 1, 1);
    else row.clicks = Math.min(row.clicks + 1, 1);
    sum.set(key, row);
  }
  if (!sum.size) return;
  const db = await getDb();
  const day = statsDay();
  await db.batch(
    [...sum.values()].map((r) =>
      db
        .prepare(
          `INSERT INTO promo_stats (kind, promo_id, day, views, clicks)
           SELECT ?1, ?2, ?3, ?4, ?5
           WHERE EXISTS (SELECT 1 FROM ${r.k === "site" ? "site_promos" : "gateway_sponsors"} WHERE id = ?2 AND enabled = 1)
           ON CONFLICT (kind, promo_id, day) DO UPDATE SET views = views + excluded.views, clicks = clicks + excluded.clicks`,
        )
        .bind(r.k, r.id, day, r.views, r.clicks),
    ),
  );
}

/* ---------------- Admin ---------------- */

function ownerOnly(actor: Actor) {
  if (!isOwner(actor)) throw new ActionError("forbidden", "Only the owner can manage sponsors.");
}

export type PromoStats = { views7: number; clicks7: number; views: number; clicks: number };
const statsJoin = (kind: PromoKind, alias: string) =>
  `LEFT JOIN (SELECT promo_id, sum(views) AS views, sum(clicks) AS clicks,
                     sum(CASE WHEN day >= ?1 THEN views ELSE 0 END) AS views7, sum(CASE WHEN day >= ?1 THEN clicks ELSE 0 END) AS clicks7
              FROM promo_stats WHERE kind = '${kind}' GROUP BY promo_id) st ON st.promo_id = ${alias}.id`;
const statsCols = "coalesce(st.views7, 0) AS views7, coalesce(st.clicks7, 0) AS clicks7, coalesce(st.views, 0) AS views, coalesce(st.clicks, 0) AS clicks";

export type AdminSitePromo = {
  id: number;
  kind: SiteCardKind;
  places: SitePlace;
  label: string;
  title: string;
  text: string;
  cta: string;
  href: string;
  image: string | null;
  videoKey: string | null;
  accent: number;
  enabled: number;
  sort: number;
  startsOn: string | null;
  endsOn: string | null;
} & PromoStats;

export type AdminGatewaySponsor = {
  id: number;
  name: string;
  label: string;
  title: string;
  text: string;
  cta: string;
  href: string;
  image: string | null;
  videoKey: string | null;
  videoSeconds: number | null;
  unlock: Unlock;
  seconds: number | null;
  weight: number;
  enabled: number;
  startsOn: string | null;
  endsOn: string | null;
} & PromoStats;

const siteCols = `p.id, p.kind, p.places, p.label, p.title, p.text, p.cta, p.href, p.image, p.video_key AS videoKey, p.accent, p.enabled, p.sort,
  p.starts_on AS startsOn, p.ends_on AS endsOn`;
const gatewayCols = `g.id, g.name, g.label, g.title, g.text, g.cta, g.href, g.image, g.video_key AS videoKey, g.video_seconds AS videoSeconds, g.unlock,
  g.seconds, g.weight, g.enabled, g.starts_on AS startsOn, g.ends_on AS endsOn`;

/** Dono list ek saath, har ek ke 7 din + kul views / clicks */
export async function listPromos(actor: Actor) {
  ownerOnly(actor);
  const db = await getDb();
  const from = addDays(statsDay(), -6);
  const [site, gateway] = await db.batch([
    db.prepare(`SELECT ${siteCols}, ${statsCols} FROM site_promos p ${statsJoin("site", "p")} ORDER BY p.sort, p.id`).bind(from),
    db.prepare(`SELECT ${gatewayCols}, ${statsCols} FROM gateway_sponsors g ${statsJoin("gateway", "g")} ORDER BY g.enabled DESC, g.id`).bind(from),
  ]);
  return { site: site.results as AdminSitePromo[], gateway: gateway.results as AdminGatewaySponsor[], today: statsDay() };
}

/** Edit form ke liye ek. Video ka preview signed link se (band sponsor ka public link 404 deta hai) */
export async function getPromo(actor: Actor, k: PromoKind, id: number) {
  ownerOnly(actor);
  const db = await getDb();
  const from = addDays(statsDay(), -6);
  const row =
    k === "site"
      ? await db.prepare(`SELECT ${siteCols}, ${statsCols} FROM site_promos p ${statsJoin("site", "p")} WHERE p.id = ?2`).bind(from, id).first<AdminSitePromo>()
      : await db.prepare(`SELECT ${gatewayCols}, ${statsCols} FROM gateway_sponsors g ${statsJoin("gateway", "g")} WHERE g.id = ?2`).bind(from, id).first<AdminGatewaySponsor>();
  if (!row) return null;
  const { env } = await getCloudflareContext({ async: true });
  const videoPreview = row.videoKey ? `${FILE_PATH}?t=${encodeURIComponent(await signFile(env, { key: row.videoKey }))}` : null;
  return { row, videoPreview };
}

/* ----- Save ----- */

const day = (v: unknown, name: string) => {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) throw invalid(`Check the ${name}.`);
  return v;
};

/** Dono ke common fields */
function common(raw: Record<string, unknown>) {
  const href = text(raw.href, "The link", PROMO_TEXT.href);
  if (!isSafeHref(href)) throw invalid("The link must start with https://, mailto: or / (a page on l4packs.com).");
  const startsOn = day(raw.startsOn, "start date");
  const endsOn = day(raw.endsOn, "end date");
  if (startsOn && endsOn && startsOn > endsOn) throw invalid("The end date is before the start date.");
  return {
    label: text(raw.label, "The small label", PROMO_TEXT.label),
    title: text(raw.title, "The title", PROMO_TEXT.title),
    text: text(raw.text, "The text", PROMO_TEXT.text, false),
    cta: text(raw.cta, "The button text", PROMO_TEXT.cta),
    href,
    image: imageUrl(raw.image),
    enabled: raw.enabled === false ? 0 : 1,
    startsOn,
    endsOn,
  };
}

/**
 * Video: `videoUpload` = naya upload (id), `keepVideo` = purana hi rehne do. Dono na hon = video hata do.
 * Purani file kahin aur na lagi ho toh R2 se bhi hat jaati hai.
 */
async function chosenVideo(db: D1Database, actor: Actor, raw: Record<string, unknown>, before: string | null) {
  if (typeof raw.videoUpload === "string" && raw.videoUpload) {
    const [file] = await readyFiles(db, actor, "sponsor-video", [raw.videoUpload]);
    return file.key;
  }
  return raw.keepVideo === true ? before : null;
}

const dropOld = (db: D1Database, before: string | null, after: string | null) =>
  before && before !== after ? [db.prepare(`UPDATE uploads AS u SET status = 'deleting' WHERE file_key = ?1 AND ${UNUSED}`).bind(before)] : [];

export async function saveSitePromo(actor: Actor, raw: Record<string, unknown>) {
  ownerOnly(actor);
  const kind = raw.kind === "sponsor" ? "sponsor" : raw.kind === "banner" ? "banner" : null;
  if (!kind) throw invalid("Choose a card type.");
  const places = sitePlaces.some(([p]) => p === raw.places) ? (raw.places as SitePlace) : null;
  if (!places) throw invalid("Choose where it shows.");
  const c = common(raw);
  const id = raw.id === undefined || raw.id === null ? null : Number(raw.id);
  const db = await getDb();
  const before = id ? await db.prepare("SELECT video_key AS videoKey FROM site_promos WHERE id = ?1").bind(id).first<{ videoKey: string | null }>() : null;
  if (id && !before) throw invalid("This card doesn't exist anymore.");
  const video = await chosenVideo(db, actor, raw, before?.videoKey ?? null);
  if (kind === "sponsor" && !c.image && !video) throw invalid("A sponsor card needs an image or a video.");
  const accent = kind === "banner" && raw.accent === true ? 1 : 0;
  const values = [kind, places, c.label, c.title, c.text, c.cta, c.href, c.image, video, accent, c.enabled, c.startsOn, c.endsOn];

  const write = id
    ? db
        .prepare(
          `UPDATE site_promos SET kind = ?2, places = ?3, label = ?4, title = ?5, text = ?6, cta = ?7, href = ?8, image = ?9, video_key = ?10,
                  accent = ?11, enabled = ?12, starts_on = ?13, ends_on = ?14, updated_at = CURRENT_TIMESTAMP WHERE id = ?1`,
        )
        .bind(id, ...values)
    : db
        .prepare(
          `INSERT INTO site_promos (kind, places, label, title, text, cta, href, image, video_key, accent, enabled, starts_on, ends_on, sort)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, (SELECT coalesce(max(sort), 0) + 1 FROM site_promos))`,
        )
        .bind(...values);
  const [saved] = await db.batch([
    write,
    auditAfterChange(db, actor, {
      action: id ? "sponsor.update" : "sponsor.create",
      targetType: "sponsor",
      targetId: id ? `site-${id}` : "site-new",
      targetLabel: c.title,
      details: { kind: "site", enabled: c.enabled === 1 },
    }),
    ...dropOld(db, before?.videoKey ?? null, video),
  ]);
  if (before?.videoKey && before.videoKey !== video) await purge();
  return id ?? Number(saved.meta.last_row_id);
}

export async function saveGatewaySponsor(actor: Actor, raw: Record<string, unknown>) {
  ownerOnly(actor);
  const c = common(raw);
  const name = text(raw.name, "The sponsor name", PROMO_TEXT.name);
  const unlock: Unlock = raw.unlock === "video" ? "video" : "timer";
  const weight = Number(raw.weight ?? 1);
  if (!Number.isInteger(weight) || weight < 1 || weight > 100) throw invalid("Check how often it shows (1 to 100).");
  const ownTime = raw.seconds === null || raw.seconds === undefined || raw.seconds === "" ? null : Number(raw.seconds);
  if (ownTime !== null && (!Number.isInteger(ownTime) || ownTime < TIMER_MIN || ownTime > TIMER_MAX)) throw invalid(`The countdown must be ${TIMER_MIN} to ${TIMER_MAX} seconds.`);
  const id = raw.id === undefined || raw.id === null ? null : Number(raw.id);
  const db = await getDb();
  const before = id
    ? await db.prepare("SELECT video_key AS videoKey, video_seconds AS videoSeconds FROM gateway_sponsors WHERE id = ?1").bind(id).first<{ videoKey: string | null; videoSeconds: number | null }>()
    : null;
  if (id && !before) throw invalid("This sponsor doesn't exist anymore.");
  const video = await chosenVideo(db, actor, raw, before?.videoKey ?? null);
  // Lambai browser ne padhi (owner ka hi form hai). Purana video rakha toh purani lambai
  let videoSeconds: number | null = null;
  if (video) {
    const s = video === before?.videoKey && (raw.videoSeconds === undefined || raw.videoSeconds === null) ? before.videoSeconds : Number(raw.videoSeconds);
    if (s !== null && (!Number.isFinite(s) || s <= 0)) throw invalid("We couldn't read how long the video is. Try another file (MP4 works best).");
    videoSeconds = s === null ? null : Math.ceil(s);
  }
  if (unlock === "video") {
    if (!video) throw invalid("Add a video, or use a timer instead.");
    if (!videoSeconds) throw invalid("We couldn't read how long the video is. Try another file (MP4 works best).");
    if (videoSeconds > VIDEO_MAX_SECONDS) throw invalid(`The video is too long for the download page (max ${VIDEO_MAX_SECONDS} seconds). Use a shorter cut or a timer.`);
  }
  const values = [name, c.label, c.title, c.text, c.cta, c.href, c.image, video, videoSeconds, unlock, unlock === "timer" ? ownTime : null, weight, c.enabled, c.startsOn, c.endsOn];

  const write = id
    ? db
        .prepare(
          `UPDATE gateway_sponsors SET name = ?2, label = ?3, title = ?4, text = ?5, cta = ?6, href = ?7, image = ?8, video_key = ?9, video_seconds = ?10,
                  unlock = ?11, seconds = ?12, weight = ?13, enabled = ?14, starts_on = ?15, ends_on = ?16, updated_at = CURRENT_TIMESTAMP WHERE id = ?1`,
        )
        .bind(id, ...values)
    : db
        .prepare(
          `INSERT INTO gateway_sponsors (name, label, title, text, cta, href, image, video_key, video_seconds, unlock, seconds, weight, enabled, starts_on, ends_on)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)`,
        )
        .bind(...values);
  const [saved] = await db.batch([
    write,
    auditAfterChange(db, actor, {
      action: id ? "sponsor.update" : "sponsor.create",
      targetType: "sponsor",
      targetId: id ? `gateway-${id}` : "gateway-new",
      targetLabel: name,
      details: { kind: "gateway", enabled: c.enabled === 1, unlock },
    }),
    ...dropOld(db, before?.videoKey ?? null, video),
  ]);
  if (before?.videoKey && before.videoKey !== video) await purge();
  return id ?? Number(saved.meta.last_row_id);
}

/* ----- On / off, order, delete ----- */

const tables = { site: "site_promos", gateway: "gateway_sponsors" } as const;
const labelCol = { site: "title", gateway: "name" } as const;

async function findPromo(actor: Actor, k: unknown, id: unknown) {
  ownerOnly(actor);
  if (k !== "site" && k !== "gateway") throw invalid("That can't be saved.");
  const n = Number(id);
  const db = await getDb();
  const row = Number.isInteger(n) && n > 0 ? await db.prepare(`SELECT id, ${labelCol[k]} AS label, enabled, video_key AS videoKey FROM ${tables[k]} WHERE id = ?1`).bind(n).first<{ id: number; label: string; enabled: number; videoKey: string | null }>() : null;
  if (!row) throw invalid("This sponsor doesn't exist anymore.");
  return { db, k: k as PromoKind, row };
}

export async function setPromoEnabled(actor: Actor, k: unknown, id: unknown, on: boolean) {
  const { db, k: kind, row } = await findPromo(actor, k, id);
  await db.batch([
    db.prepare(`UPDATE ${tables[kind]} SET enabled = ?2, updated_at = CURRENT_TIMESTAMP WHERE id = ?1 AND enabled <> ?2`).bind(row.id, on ? 1 : 0),
    auditAfterChange(db, actor, { action: "sponsor.toggle", targetType: "sponsor", targetId: `${kind}-${row.id}`, targetLabel: row.label, details: { kind, enabled: on } }),
  ]);
}

/** Site card ko ek jagah upar / neeche (paas wale se sort badal ke) */
export async function movePromo(actor: Actor, id: unknown, dir: "up" | "down") {
  const { db, row } = await findPromo(actor, "site", id);
  const { results } = await db.prepare("SELECT id, sort FROM site_promos ORDER BY sort, id").all<{ id: number; sort: number }>();
  const i = results.findIndex((r) => r.id === row.id);
  const j = dir === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= results.length) return;
  // Pehle sabko 1, 2, 3… (purane barabar sort bhi theek), phir do ki jagah badlo
  const order = results.map((r) => r.id);
  [order[i], order[j]] = [order[j], order[i]];
  await db.batch(order.map((pid, n) => db.prepare("UPDATE site_promos SET sort = ?2 WHERE id = ?1").bind(pid, n + 1)));
}

export async function deletePromo(actor: Actor, k: unknown, id: unknown) {
  const { db, k: kind, row } = await findPromo(actor, k, id);
  await db.batch([
    db.prepare(`DELETE FROM ${tables[kind]} WHERE id = ?1`).bind(row.id),
    auditAfterChange(db, actor, { action: "sponsor.delete", targetType: "sponsor", targetId: `${kind}-${row.id}`, targetLabel: row.label, details: { kind } }),
    db.prepare("DELETE FROM promo_stats WHERE kind = ?1 AND promo_id = ?2").bind(kind, row.id),
    ...dropOld(db, row.videoKey, null),
  ]);
  if (row.videoKey) await purge();
}
