import "server-only";
import { kindName, type PackKind, type PackStatus, type Processing, type ScenepackType } from "@/lib/pack-rules";
import type { Role, UserStatus } from "@/lib/permissions";
import { kits } from "@/lib/kit-rules";
import type { UploadType } from "@/lib/review-rules";
import { addDays, IP_LIMIT, statsDay, type StatPoint, type StatTotals } from "@/lib/stats-rules";
import { getDb } from "../d1";

// Creator analytics (client, 17 Dec). Ginti din ke totals se (pack_downloads, pack_views, resource_*): har page pe
// lakhon download rows padhna D1 ki free reads kha jaata. download_events sirf "valid" tay karne aur aage creator
// payment ke hisaab ke liye hai.

/* ---------------- Likhna (Phase 4 / 5 inhe bulayenge) ---------------- */

export type StatItem = { kind: "pack" | "resource"; id: number };

/**
 * Ek download gino: event row (valid ya kyun nahi, rules lib/stats-rules.ts) + din ka total, ek hi batch mein.
 * Download (Phase 5) isse tab bulata hai jab file sach mein di ja rahi ho. Ek request = ek download, chahe
 * poora pack ho, chune clips ka ZIP ya ek clip (client). `ipHash`: IP ka HMAC, asli IP nahi.
 * `passId`: wahi pass dobara aaye (download ruka, phir click) toh kuch nahi likhta. `free`: free limit mein gina jaaye.
 */
/**
 * `limit`: free download tabhi likho jab is period mein (`from` ke baad) `max` se kam free downloads hon. Check aur likhna
 * ek hi SQL mein, isliye do tab ek saath dabayein toh bhi limit paar nahi hoti. Jawab: row likhi gayi ya nahi.
 */
export async function recordDownload(
  item: StatItem,
  userId: string,
  ipHash: string,
  opts: { clips?: number | null; clipList?: string | null; passId?: string | null; free?: boolean; limit?: { max: number; from: string } | null } = {},
): Promise<boolean> {
  const clips = opts.clips ?? null;
  const db = await getDb();
  const table = item.kind === "pack" ? "pack_downloads (pack_id" : "resource_downloads (resource_id";
  const [inserted] = await db.batch([
    db
      .prepare(
        `INSERT INTO download_events (item_kind, item_id, creator_id, user_id, clips, ip_hash, valid, reason, flagged, day, pass_id, free, clip_list)
         SELECT ?1, ?2, x.creator, ?3, ?4, ?5, x.reason IS NULL, x.reason, x.reason IS 'ip-limit', ?6, ?8, ?9, ?10 FROM (
           SELECT i.uploaded_by AS creator, CASE
             WHEN u.status IS NULL OR u.status <> 'active' THEN 'not-active'
             WHEN i.uploaded_by = ?3 THEN 'own'
             WHEN EXISTS (SELECT 1 FROM download_events e WHERE e.item_kind = ?1 AND e.item_id = ?2 AND e.user_id = ?3 AND (e.valid = 1 OR e.flagged = 1)) THEN 'repeat'
             -- ip-limit = flag (client, 18 Dec): owner review karta hai, tab tak valid nahi (lib/stats-rules.ts)
             WHEN (SELECT count(*) FROM download_events e WHERE e.item_kind = ?1 AND e.item_id = ?2 AND e.ip_hash = ?5 AND (e.valid = 1 OR e.flagged = 1)
                     AND e.created_at > datetime('now', '-1 day')) >= ?7 THEN 'ip-limit'
           END AS reason
           FROM (SELECT uploaded_by FROM packs WHERE ?1 = 'pack' AND id = ?2
                 UNION ALL SELECT uploaded_by FROM resources WHERE ?1 = 'resource' AND id = ?2) AS i
           LEFT JOIN users u ON u.id = ?3) AS x
         -- WHERE zaroori bhi hai: INSERT … SELECT ke saath ON CONFLICT ho toh SQLite ko WHERE chahiye
         WHERE ?11 IS NULL OR (SELECT count(*) FROM download_events f WHERE f.user_id = ?3 AND f.free = 1 AND f.created_at >= ?12) < ?11
         ON CONFLICT (pass_id) WHERE pass_id IS NOT NULL DO NOTHING`,
      )
      .bind(item.kind, item.id, userId, clips, ipHash, statsDay(), IP_LIMIT, opts.passId ?? null, opts.free ? 1 : 0, opts.clipList ?? null, opts.limit?.max ?? null, opts.limit?.from ?? null),
    // Upar wali row hi (last_insert_rowid: batch ek hi connection pe chalta hai). Item na mila ya pass pehle gina ja chuka:
    // upar kuch nahi likha (changes() = 0), toh yahan bhi nahi (warna last_insert_rowid purani row ki hoti).
    db.prepare(
      `INSERT INTO ${table}, day, downloads, valid)
       SELECT item_id, day, 1, valid FROM download_events WHERE id = last_insert_rowid() AND item_kind = ?1 AND changes() = 1
       ON CONFLICT DO UPDATE SET downloads = downloads + 1, valid = valid + excluded.valid`,
    ).bind(item.kind),
  ]);
  return (inserted.meta.changes ?? 0) > 0;
}

/** Ek view gino. Bots aur ek hi browser ke baar-baar khol ne ko bulane wala (Phase 4) chhaante. */
export async function recordView(item: StatItem) {
  const db = await getDb();
  const [table, column, from] = item.kind === "pack" ? ["pack_views", "pack_id", "packs"] : ["resource_views", "resource_id", "resources"];
  await db
    .prepare(
      `INSERT INTO ${table} (${column}, day, views) SELECT id, ?2, 1 FROM ${from} WHERE id = ?1 AND status = 'published' AND deleted_at IS NULL
       ON CONFLICT DO UPDATE SET views = views + 1`,
    )
    .bind(item.id, statsDay())
    .run();
}

/* ---------------- Padhna (page pehle requireAdmin() karta hai) ---------------- */

type Counts = { total: number; published: number; pending: number; rejected: number; hidden: number };

export type CreatorRow = Counts & StatTotals & { id: string; name: string; image: string | null; role: Role; status: UserStatus };

/** Owner ka Creators page: har wo banda jo creator hai ya jisne kuch upload kiya (owner + staff bhi) */
export async function listCreatorStats(): Promise<CreatorRow[]> {
  const db = await getDb();
  const { results } = await db
    .prepare(
      `WITH up AS (
         SELECT uploaded_by AS uid, status FROM packs WHERE uploaded_by IS NOT NULL AND deleted_at IS NULL
         UNION ALL SELECT uploaded_by, status FROM resources WHERE uploaded_by IS NOT NULL AND deleted_at IS NULL
       ), counts AS (
         SELECT uid, count(*) AS total, count(*) FILTER (WHERE status = 'published') AS published, count(*) FILTER (WHERE status = 'pending') AS pending,
                count(*) FILTER (WHERE status = 'rejected') AS rejected, count(*) FILTER (WHERE status = 'hidden') AS hidden
         FROM up GROUP BY uid
       ), dl AS (
         SELECT p.uploaded_by AS uid, d.downloads, d.valid FROM pack_downloads d JOIN packs p ON p.id = d.pack_id WHERE p.uploaded_by IS NOT NULL
         UNION ALL SELECT r.uploaded_by, d.downloads, d.valid FROM resource_downloads d JOIN resources r ON r.id = d.resource_id WHERE r.uploaded_by IS NOT NULL
       ), vw AS (
         SELECT p.uploaded_by AS uid, v.views FROM pack_views v JOIN packs p ON p.id = v.pack_id WHERE p.uploaded_by IS NOT NULL
         UNION ALL SELECT r.uploaded_by, v.views FROM resource_views v JOIN resources r ON r.id = v.resource_id WHERE r.uploaded_by IS NOT NULL
       )
       SELECT u.id, u.name, u.image, u.role, u.status,
              coalesce(c.total, 0) AS total, coalesce(c.published, 0) AS published, coalesce(c.pending, 0) AS pending,
              coalesce(c.rejected, 0) AS rejected, coalesce(c.hidden, 0) AS hidden,
              coalesce((SELECT sum(views) FROM vw WHERE vw.uid = u.id), 0) AS views,
              coalesce((SELECT sum(downloads) FROM dl WHERE dl.uid = u.id), 0) AS downloads,
              coalesce((SELECT sum(valid) FROM dl WHERE dl.uid = u.id), 0) AS valid
       FROM users u LEFT JOIN counts c ON c.uid = u.id
       WHERE u.role = 'creator' OR c.uid IS NOT NULL
       ORDER BY valid DESC, downloads DESC, published DESC, u.name COLLATE NOCASE
       LIMIT 500`,
    )
    .all<CreatorRow>();
  return results.map((r) => ({ ...r, role: isRole(r.role) ? r.role : "user" }));
}

export type CreatorStats = {
  uploads: Counts;
  lifetime: StatTotals;
  today: StatTotals;
  month: StatTotals;
  /** Pichle 30 din, aaj tak */
  daily: StatPoint[];
  /** Pichle 12 mahine, is mahine tak */
  monthly: StatPoint[];
};

const isRole = (r: unknown): r is Role => r === "owner" || r === "staff" || r === "creator" || r === "user";
const zero = (): StatTotals => ({ views: 0, downloads: 0, valid: 0 });
const add = (a: StatTotals, b: StatTotals) => ({ views: a.views + b.views, downloads: a.downloads + b.downloads, valid: a.valid + b.valid });
const dayLabel = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const monthLabel = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });

/** Ek creator ke saare numbers. Din ke totals ek hi query mein aate hain (saalon mein bhi kuch sau rows), baaki JS mein. */
export const getCreatorStats = (userId: string) => getStats(userId);
/** Poori site ke numbers (Analytics page, owner): wahi hisaab, bas kisi ek creator tak seemit nahi */
export const getSiteStats = () => getStats(null);

/** `userId` null = poori site. Filter sirf humara apna SQL tukda hai, value hamesha bind hoti hai. */
const byUploader = (userId: string | null, alias: string) => (userId ? `${alias}.uploaded_by = ?1` : "1");
const bindIf = (stmt: D1PreparedStatement, userId: string | null) => (userId ? stmt.bind(userId) : stmt);

async function getStats(userId: string | null): Promise<CreatorStats> {
  const db = await getDb();
  const [counts, days] = await db.batch([
    bindIf(
      db.prepare(
        `SELECT count(*) AS total, count(*) FILTER (WHERE status = 'published') AS published, count(*) FILTER (WHERE status = 'pending') AS pending,
                count(*) FILTER (WHERE status = 'rejected') AS rejected, count(*) FILTER (WHERE status = 'hidden') AS hidden
         FROM (SELECT status FROM packs p WHERE ${byUploader(userId, "p")} AND deleted_at IS NULL
               UNION ALL SELECT status FROM resources r WHERE ${byUploader(userId, "r")} AND deleted_at IS NULL)`,
      ),
      userId,
    ),
    // Trash wale bhi gine jaate hain: unke downloads ho chuke hain
    bindIf(
      db.prepare(
        `SELECT day, sum(views) AS views, sum(downloads) AS downloads, sum(valid) AS valid FROM (
           SELECT d.day, 0 AS views, d.downloads, d.valid FROM pack_downloads d JOIN packs p ON p.id = d.pack_id WHERE ${byUploader(userId, "p")}
           UNION ALL SELECT d.day, 0, d.downloads, d.valid FROM resource_downloads d JOIN resources r ON r.id = d.resource_id WHERE ${byUploader(userId, "r")}
           UNION ALL SELECT v.day, v.views, 0, 0 FROM pack_views v JOIN packs p ON p.id = v.pack_id WHERE ${byUploader(userId, "p")}
           UNION ALL SELECT v.day, v.views, 0, 0 FROM resource_views v JOIN resources r ON r.id = v.resource_id WHERE ${byUploader(userId, "r")})
         GROUP BY day`,
      ),
      userId,
    ),
  ]);
  const byDay = new Map((days.results as (StatTotals & { day: string })[]).map((d) => [d.day, d]));
  const today = statsDay();
  const thisMonth = today.slice(0, 7);

  const daily = Array.from({ length: 30 }, (_, i) => {
    const key = addDays(today, i - 29);
    return { key, label: dayLabel(key), ...zero(), ...pick(byDay.get(key)) };
  });
  const months = new Map<string, StatTotals>();
  let lifetime = zero();
  for (const [day, d] of byDay) {
    lifetime = add(lifetime, pick(d));
    months.set(day.slice(0, 7), add(months.get(day.slice(0, 7)) ?? zero(), pick(d)));
  }
  const [y, m] = thisMonth.split("-").map(Number);
  const monthly = Array.from({ length: 12 }, (_, i) => {
    const key = new Date(Date.UTC(y, m - 12 + i, 1)).toISOString().slice(0, 7);
    return { key, label: monthLabel(key), ...zero(), ...months.get(key) };
  });

  return {
    uploads: (counts.results[0] as Counts | undefined) ?? { total: 0, published: 0, pending: 0, rejected: 0, hidden: 0 },
    lifetime,
    today: { ...zero(), ...pick(byDay.get(today)) },
    month: months.get(thisMonth) ?? zero(),
    daily,
    monthly,
  };
}
const pick = (d: StatTotals | undefined): StatTotals => (d ? { views: d.views, downloads: d.downloads, valid: d.valid } : zero());

export const STATS_PAGE = 25;
export type ItemStats = StatTotals & {
  ref: string;
  type: UploadType;
  title: string;
  /** "Naruto · Normal scenepack" */
  text: string;
  image: string | null;
  status: PackStatus;
  /** Pichle 7 din ke downloads */
  week: number;
};

type ItemRow = Omit<ItemStats, "ref" | "text"> & { id: number; place: string | null; kind: PackKind | null; spType: ScenepackType | null; custom: string | null; processing: Processing | null; total: number };

export type ItemSort = "valid" | "week" | "all";
const itemOrder: Record<ItemSort, string> = {
  valid: "valid DESC, downloads DESC, views DESC, id DESC",
  week: "week DESC, downloads DESC, views DESC, id DESC",
  all: "downloads DESC, views DESC, id DESC",
};

/**
 * Har upload ki performance. `userId` null = poori site (Analytics: popular packs). `type` = sirf packs ya ek kit.
 * Creator ke page pe sort "valid" (unka paisa), Analytics pe "week" ya "all".
 */
export async function listItemStats(userId: string | null, page: number, opts: { type?: UploadType | null; sort?: ItemSort } = {}) {
  const db = await getDb();
  const since = addDays(statsDay(), -6);
  const type = opts.type ?? null;
  const { results } = await db
    .prepare(
      `SELECT *, count(*) OVER () AS total FROM (
         SELECT 'pack' AS type, p.id, coalesce(c.name, p.new_character, '') AS title, s.title AS place, p.thumb_url AS image, p.status,
                p.type AS kind, p.scenepack_type AS spType, p.scenepack_custom AS custom, p.processing,
                coalesce((SELECT sum(views) FROM pack_views WHERE pack_id = p.id), 0) AS views,
                coalesce((SELECT sum(downloads) FROM pack_downloads WHERE pack_id = p.id), 0) AS downloads,
                coalesce((SELECT sum(valid) FROM pack_downloads WHERE pack_id = p.id), 0) AS valid,
                coalesce((SELECT sum(downloads) FROM pack_downloads WHERE pack_id = p.id AND day >= ?2), 0) AS week
         FROM packs p JOIN sources s ON s.id = p.source_id LEFT JOIN characters c ON c.id = p.character_id
         WHERE (?1 IS NULL OR p.uploaded_by = ?1) AND p.deleted_at IS NULL AND (?5 IS NULL OR ?5 = 'pack')
         UNION ALL
         SELECT r.kind, r.id, r.title, s.title, r.image_url, r.status, NULL, NULL, NULL, NULL,
                coalesce((SELECT sum(views) FROM resource_views WHERE resource_id = r.id), 0),
                coalesce((SELECT sum(downloads) FROM resource_downloads WHERE resource_id = r.id), 0),
                coalesce((SELECT sum(valid) FROM resource_downloads WHERE resource_id = r.id), 0),
                coalesce((SELECT sum(downloads) FROM resource_downloads WHERE resource_id = r.id AND day >= ?2), 0)
         FROM resources r LEFT JOIN sources s ON s.id = r.source_id
         WHERE (?1 IS NULL OR r.uploaded_by = ?1) AND r.deleted_at IS NULL AND (?5 IS NULL OR ?5 = r.kind))
       ORDER BY ${itemOrder[opts.sort ?? "valid"]}
       LIMIT ?3 OFFSET ?4`,
    )
    .bind(userId, since, STATS_PAGE, (page - 1) * STATS_PAGE, type)
    .all<ItemRow>();

  const items: ItemStats[] = results.map((r) => ({
    ref: `${r.type === "pack" ? "pack" : "kit"}-${r.id}`,
    type: r.type,
    title: r.title || "No character",
    text: [r.place, r.type === "pack" ? kindName({ type: r.kind!, scenepackType: r.spType, customType: r.custom, processing: r.processing }) : kits[r.type].one]
      .filter(Boolean)
      .join(" · "),
    image: r.image,
    status: r.status,
    views: r.views,
    downloads: r.downloads,
    valid: r.valid,
    week: r.week,
  }));
  return { items, total: results[0]?.total ?? 0 };
}

/** Creator page ke upar naam + photo */
export async function getCreatorHead(userId: string) {
  const db = await getDb();
  const row = await db.prepare("SELECT id, name, image, role, status FROM users WHERE id = ?1").bind(userId).first<{ id: string; name: string; image: string | null; role: string; status: UserStatus }>();
  return row && { ...row, role: isRole(row.role) ? row.role : ("user" as Role) };
}

/* ---------------- Poori site (Analytics page, owner) ---------------- */

export type TopTitle = { slug: string; title: string; image: string | null; category: string; packs: number; views: number; downloads: number; week: number };

/** Sabse zyada download hone wale titles (sirf packs ke downloads), is hafte pehle */
export async function listTopTitles(limit = 8): Promise<TopTitle[]> {
  const db = await getDb();
  const { results } = await db
    .prepare(
      `SELECT s.slug, s.title, s.poster_url AS image, c.label AS category,
              (SELECT count(*) FROM packs p WHERE p.source_id = s.id AND p.status = 'published' AND p.deleted_at IS NULL) AS packs,
              coalesce((SELECT sum(v.views) FROM pack_views v JOIN packs p ON p.id = v.pack_id WHERE p.source_id = s.id), 0) AS views,
              t.downloads, t.week
       FROM (SELECT p.source_id, sum(d.downloads) AS downloads, coalesce(sum(d.downloads) FILTER (WHERE d.day >= ?1), 0) AS week
             FROM pack_downloads d JOIN packs p ON p.id = d.pack_id GROUP BY p.source_id) AS t
       JOIN sources s ON s.id = t.source_id JOIN categories c ON c.id = s.category_id
       ORDER BY t.week DESC, t.downloads DESC, s.title COLLATE NOCASE
       LIMIT ?2`,
    )
    .bind(addDays(statsDay(), -6), limit)
    .all<TopTitle>();
  return results;
}

export type TypeTotals = { type: UploadType; items: number; views: number; downloads: number; week: number };

/** Har type (packs, music, SFX, …) ke kitne items live hain aur kitne download hue */
export async function listTypeTotals(): Promise<TypeTotals[]> {
  const db = await getDb();
  const since = addDays(statsDay(), -6);
  const [packs, kit] = await db.batch([
    db
      .prepare(
        `SELECT 'pack' AS type,
                (SELECT count(*) FROM packs WHERE status = 'published' AND deleted_at IS NULL) AS items,
                coalesce((SELECT sum(views) FROM pack_views), 0) AS views,
                coalesce((SELECT sum(downloads) FROM pack_downloads), 0) AS downloads,
                coalesce((SELECT sum(downloads) FROM pack_downloads WHERE day >= ?1), 0) AS week`,
      )
      .bind(since),
    db
      .prepare(
        `SELECT r.kind AS type, count(*) FILTER (WHERE r.status = 'published' AND r.deleted_at IS NULL) AS items,
                coalesce(sum((SELECT sum(views) FROM resource_views WHERE resource_id = r.id)), 0) AS views,
                coalesce(sum((SELECT sum(downloads) FROM resource_downloads WHERE resource_id = r.id)), 0) AS downloads,
                coalesce(sum((SELECT sum(downloads) FROM resource_downloads WHERE resource_id = r.id AND day >= ?1)), 0) AS week
         FROM resources r GROUP BY r.kind`,
      )
      .bind(since),
  ]);
  const rows = [...packs.results, ...kit.results] as TypeTotals[];
  const order: UploadType[] = ["pack", "music", "sfx", "voice-line", "picture", "overlay", "tutorial"];
  return order.map((type) => rows.find((r) => r.type === type) ?? { type, items: 0, views: 0, downloads: 0, week: 0 });
}
