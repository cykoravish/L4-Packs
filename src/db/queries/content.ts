import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { ContentSort, ContentView } from "@/lib/content-rules";
import { ActionError, type Actor } from "@/lib/guard";
import { MEDIA_FILES } from "@/lib/media";
import { can, isOwner } from "@/lib/permissions";
import { REVIEW_PAGE, type UploadRow, type UploadType } from "@/lib/review-rules";
import { formatAgo, formatSize } from "@/lib/utils";
import { getDb } from "../d1";
import { parseDbTime } from "../types";
import { invalid } from "./clean";
import { auditUploads, cleanRefs, count, findTwins, nameSql, sqlTable, toRow, uploadRows, type Row } from "./review";
import { changeStamp, purge } from "./upload-common";

// All content (client spec §9): jo publish ho chuka hai. Chhupana / dikhana "Manage content" wala staff bhi kar sakta
// hai; delete, trash aur wapas laana sirf owner (spec §4). Edit: packs.ts / kit.ts, approval: review.ts

function mustManage(actor: Actor) {
  if (!can(actor, "content.manage")) throw new ActionError("forbidden", "You don't have permission to manage content.");
}
function mustOwner(actor: Actor) {
  if (!isOwner(actor)) throw new ActionError("forbidden", "Only the owner can do this.");
}
const gone = () => invalid("This was changed in the meantime. Reload the page to see it.");

/* ---------------- List ---------------- */

export type ContentRow = UploadRow & { /** Trash mein kab gaya */ deleted: string | null };
type ContentFilter = { view: ContentView; type: UploadType | null; category: string | null; sort: ContentSort; q: string; page: number };

// Trash hamesha "abhi delete hua" upar. Sort yahan se hi aata hai, URL ka text SQL mein nahi jaata
const orders: Record<ContentSort, string> = {
  new: "u.createdAt DESC, u.type, u.id DESC",
  old: "u.createdAt, u.type, u.id",
  size: "u.size DESC NULLS LAST, u.id DESC",
  name: "u.title COLLATE NOCASE, u.id",
};

export async function listContent({ view, type, category, sort, q, page }: ContentFilter) {
  const db = await getDb();
  const trash = view === "trash";
  const status = view === "live" ? "published" : "hidden";
  const { results } = await db
    .prepare(
      `SELECT u.*, us.name AS by, count(*) OVER () AS total
       FROM (${uploadRows.pack(trash)} AND (?1 IS NULL OR p.status = ?1) AND (?2 IS NULL OR ?2 = 'pack')
             UNION ALL
             ${uploadRows.kit(trash)} AND (?1 IS NULL OR r.status = ?1) AND (?2 IS NULL OR r.kind = ?2)) AS u
       LEFT JOIN users us ON us.id = u.byId
       WHERE (?3 IS NULL OR u.category = ?3)
         AND (?4 = '' OR instr(lower(u.title), lower(?4)) > 0 OR instr(lower(u.place), lower(?4)) > 0 OR instr(lower(us.name), lower(?4)) > 0)
       ORDER BY ${trash && sort === "new" ? "u.deletedAt DESC, u.id DESC" : orders[sort]} LIMIT ?5 OFFSET ?6`,
    )
    .bind(trash ? null : status, type, category, q, REVIEW_PAGE, (page - 1) * REVIEW_PAGE)
    .all<Row>();
  const items = await Promise.all(
    results.map(async (r): Promise<ContentRow> => ({ ...(await toRow(r, 0)), deleted: r.deletedAt && formatAgo(Date.now() - parseDbTime(r.deletedAt).getTime()) })),
  );
  return { items, total: results[0]?.total ?? 0 };
}

/** Tabs aur type chips ki ginti */
export async function countContent() {
  const db = await getDb();
  const columns = "CASE WHEN deleted_at IS NOT NULL THEN 'trash' WHEN status = 'published' THEN 'live' ELSE 'hidden' END AS view, size_bytes AS size, host";
  const where = "uploaded_by IS NOT NULL AND (deleted_at IS NOT NULL OR status IN ('published', 'hidden'))";
  const { results } = await db
    .prepare(
      `SELECT view, type, count(*) AS n, sum(CASE WHEN host = 'r2' THEN size END) AS size
       FROM (SELECT 'pack' AS type, ${columns} FROM packs WHERE ${where} UNION ALL SELECT kind, ${columns} FROM resources WHERE ${where}) GROUP BY view, type`,
    )
    .all<{ view: ContentView; type: UploadType; n: number; size: number | null }>();
  const add = (key: "n" | "size", view: ContentView, type: UploadType | null) =>
    results.reduce((sum, r) => sum + (r.view === view && (!type || r.type === type) ? (r[key] ?? 0) : 0), 0);
  return {
    count: (view: ContentView, type: UploadType | null = null) => add("n", view, type),
    /** Trash ki files kitni jagah le rahi hain (sirf hamare storage wali) */
    trashSize: add("size", "trash", null),
  };
}

/* ---------------- Chhupao / dikhao ---------------- */

type Found = { id: number; type: UploadType; title: string; status: string; duplicateOk: number; link: string | null };
const tables = ["pack", "kit"] as const;

/** Chune hue, `where` ke hisaab se. Demo rows (uploaded_by NULL) kabhi nahi. */
async function pick(db: D1Database, raw: unknown, where: string) {
  const refs = cleanRefs(raw);
  const ids = (t: (typeof tables)[number]) => JSON.stringify(refs.filter((r) => r.table === t).map((r) => r.id));
  const [pack, kit] = await db.batch<Found>(
    tables.map((t) =>
      db
        .prepare(
          `SELECT id, ${t === "pack" ? "'pack'" : "kind"} AS type, ${nameSql[t]} AS title, status, duplicate_ok AS duplicateOk, external_url AS link
           FROM ${sqlTable[t]} WHERE id IN (SELECT value FROM json_each(?1)) AND uploaded_by IS NOT NULL AND ${where} ORDER BY id`,
        )
        .bind(ids(t)),
    ),
  );
  return { pack: pack.results, kit: kit.results, asked: refs.length };
}
const idsOf = (rows: { id: number }[]) => JSON.stringify(rows.map((r) => r.id));
const ID_IN = "id IN (SELECT value FROM json_each(?1))";

export async function hideContent(actor: Actor, raw: string[]): Promise<string> {
  mustManage(actor);
  const db = await getDb();
  const found = await pick(db, raw, "deleted_at IS NULL AND status = 'published'");
  const list = tables.filter((t) => found[t].length);
  if (!list.length) throw gone();
  const results = await db.batch(
    list.flatMap((t) => [
      db.prepare(`UPDATE ${sqlTable[t]} SET status = 'hidden', updated_at = ?2 WHERE ${ID_IN} AND status = 'published' AND deleted_at IS NULL`).bind(idsOf(found[t]), changeStamp()),
      auditUploads(db, actor, "content.hide", t, found[t]),
    ]),
  );
  return `${count(changes(results), "upload")} hidden`;
}
/** Har doosri query asli badlav hai, uske baad wali audit */
const changes = (results: D1Result[]) => results.reduce((n, r, i) => n + (i % 2 === 0 ? (r.meta.changes ?? 0) : 0), 0);

/** Wapas site pe. Is beech wahi cheez publish ho gayi ho toh owner ko dobara haan karni padti hai (`allow`). */
export async function showContent(actor: Actor, raw: string[], allow: boolean): Promise<string> {
  mustManage(actor);
  if (allow) mustOwner(actor);
  const db = await getDb();
  const found = await pick(db, raw, "deleted_at IS NULL AND status = 'hidden'");
  const twins = await findTwins(db, tables.flatMap((table) => found[table].map((r) => ({ table, id: r.id }))));
  let blocked = 0;
  const lists = tables.flatMap((t) => {
    const rows = found[t].flatMap((r) => {
      const twin = (twins.get(`${t}-${r.id}`) ?? []).some((x) => x.status === "published");
      if (twin && !allow && !r.duplicateOk) {
        blocked++;
        return [];
      }
      return [{ ...r, twin }];
    });
    return rows.length ? [{ t, rows }] : [];
  });
  if (found.asked === 1 && blocked)
    throw new ActionError("duplicate", isOwner(actor) ? "The same upload is already on the site." : "The same upload is already on the site. Ask the owner if both should be there.");
  if (!lists.length && !blocked) throw gone();
  const results = lists.length
    ? await db.batch(
        lists.flatMap(({ t, rows }) => [
          db
            .prepare(`UPDATE ${sqlTable[t]} SET status = 'published', updated_at = ?2, duplicate_ok = CASE WHEN id IN (SELECT value FROM json_each(?3)) THEN 1 ELSE duplicate_ok END WHERE ${ID_IN} AND status = 'hidden' AND deleted_at IS NULL`)
            .bind(idsOf(rows), changeStamp(), idsOf(rows.filter((r) => r.twin))),
          auditUploads(db, actor, "content.show", t, rows, { duplicate: rows.some((r) => r.twin) }),
        ]),
      )
    : [];
  const done = changes(results);
  return [done > 0 && `${count(done, "upload")} back on the site`, blocked && `${blocked} left hidden because the same upload is already on the site`].filter(Boolean).join(", ");
}

/* ---------------- Trash ---------------- */

/**
 * Trash se wapas, usi haal mein jismein gaya tha (approval wale phir approval mein). Is beech wahi pack / file publish
 * ho gayi ho toh chhupa hua wapas aata hai, taaki site pe do na dikhein. Tutorial ka video dobara ho hi nahi sakta.
 */
export async function restoreContent(actor: Actor, raw: string[]): Promise<string> {
  mustOwner(actor);
  const db = await getDb();
  const found = await pick(db, raw, "deleted_at IS NOT NULL");
  if (!found.pack.length && !found.kit.length) throw gone();
  const [twins, { results: taken }] = await Promise.all([
    findTwins(db, tables.flatMap((table) => found[table].map((r) => ({ table, id: r.id })))),
    db
      .prepare("SELECT external_url AS link FROM resources WHERE kind = 'tutorial' AND deleted_at IS NULL AND status <> 'rejected' AND external_url IN (SELECT value FROM json_each(?1))")
      .bind(JSON.stringify(found.kit.filter((r) => r.type === "tutorial").map((r) => r.link)))
      .all<{ link: string }>(),
  ]);
  const links = new Set(taken.map((r) => r.link));
  let kept = 0, asHidden = 0;
  const lists = tables.flatMap((t) => {
    const rows = found[t].flatMap((r) => {
      if (r.type === "tutorial" && r.status !== "rejected") {
        if (links.has(r.link!)) {
          kept++;
          return [];
        }
        links.add(r.link!);
      }
      const hide = r.status === "published" && !r.duplicateOk && (twins.get(`${t}-${r.id}`) ?? []).some((x) => x.status === "published");
      if (hide) asHidden++;
      return [{ ...r, hide }];
    });
    return rows.length ? [{ t, rows }] : [];
  });
  if (!lists.length) throw invalid(kept === 1 ? "This video is already on L4, so it stays in the trash." : "These videos are already on L4, so they stay in the trash.");
  const results = await db.batch(
    lists.flatMap(({ t, rows }) => [
      db
        .prepare(`UPDATE ${sqlTable[t]} SET deleted_at = NULL, updated_at = ?2, status = CASE WHEN id IN (SELECT value FROM json_each(?3)) THEN 'hidden' ELSE status END WHERE ${ID_IN} AND deleted_at IS NOT NULL`)
        .bind(idsOf(rows), changeStamp(), idsOf(rows.filter((r) => r.hide))),
      auditUploads(db, actor, "content.restore", t, rows),
    ]),
  );
  return [
    `${count(changes(results), "upload")} restored`,
    asHidden && `${asHidden} of them hidden, because the same upload is already on the site`,
    kept && `${count(kept, "video")} left in the trash because ${kept === 1 ? "it is" : "they are"} already on L4`,
  ]
    .filter(Boolean)
    .join(", ");
}

/**
 * Hamesha ke liye: rows, clips, files aur unki images. Files ko "deleting" karna aur row hatana ek hi transaction
 * mein, taaki file kabhi bina pata ke na reh jaaye. `raw` null = poora trash.
 */
export async function purgeContent(actor: Actor, raw: string[] | null): Promise<string> {
  mustOwner(actor);
  const db = await getDb();
  const found = raw
    ? await pick(db, raw, "deleted_at IS NOT NULL")
    : await (async () => {
        const [pack, kit] = await db.batch<Found>(
          tables.map((t) =>
            db.prepare(
              `SELECT id, ${t === "pack" ? "'pack'" : "kind"} AS type, ${nameSql[t]} AS title, status, duplicate_ok AS duplicateOk, external_url AS link
               FROM ${sqlTable[t]} WHERE uploaded_by IS NOT NULL AND deleted_at IS NOT NULL ORDER BY id`,
            ),
          ),
        );
        return { pack: pack.results, kit: kit.results };
      })();
  const list = tables.filter((t) => found[t].length);
  if (!list.length) throw raw ? gone() : invalid("The trash is already empty.");

  // Images pehle padh lo, rows jaane ke baad pata nahi chalega
  const { results: info } = await db
    .prepare(
      `SELECT thumb_url AS src, 0 AS size FROM pack_clips WHERE pack_id IN (SELECT p.id FROM packs p WHERE p.deleted_at IS NOT NULL AND p.id IN (SELECT value FROM json_each(?1)))
       UNION ALL SELECT thumb_url, CASE host WHEN 'r2' THEN size_bytes ELSE 0 END FROM packs WHERE deleted_at IS NOT NULL AND id IN (SELECT value FROM json_each(?1))
       UNION ALL SELECT image_url, CASE host WHEN 'r2' THEN size_bytes ELSE 0 END FROM resources WHERE deleted_at IS NOT NULL AND id IN (SELECT value FROM json_each(?2))
       UNION ALL SELECT new_character_image, 0 FROM packs WHERE deleted_at IS NOT NULL AND id IN (SELECT value FROM json_each(?1))
       UNION ALL SELECT new_character_image, 0 FROM resources WHERE deleted_at IS NOT NULL AND id IN (SELECT value FROM json_each(?2))`,
    )
    .bind(idsOf(found.pack), idsOf(found.kit))
    .all<{ src: string | null; size: number }>();
  const { results: previews } = await db
    .prepare(
      `SELECT preview_url AS src FROM packs WHERE preview_url IS NOT NULL AND deleted_at IS NOT NULL AND id IN (SELECT value FROM json_each(?1))
       UNION ALL SELECT c.preview_url FROM pack_clips c JOIN packs p ON p.id = c.pack_id WHERE c.preview_url IS NOT NULL AND p.deleted_at IS NOT NULL AND p.id IN (SELECT value FROM json_each(?1))
       UNION ALL SELECT e.new_character_image FROM pack_characters e JOIN packs p ON p.id = e.pack_id WHERE e.new_character_image IS NOT NULL AND p.deleted_at IS NOT NULL AND p.id IN (SELECT value FROM json_each(?1))`,
    )
    .bind(idsOf(found.pack))
    .all<{ src: string }>();
  const size = info.reduce((n, r) => n + (r.size ?? 0), 0);

  const statements: D1PreparedStatement[] = [];
  const deletes: number[] = [];
  for (const t of list) {
    const ids = idsOf(found[t]);
    const own = `SELECT x.file_key FROM ${sqlTable[t]} x WHERE x.deleted_at IS NOT NULL AND x.id IN (SELECT value FROM json_each(?1))`;
    const clips = "UNION ALL SELECT c.file_key FROM pack_clips c JOIN packs x ON x.id = c.pack_id WHERE x.deleted_at IS NOT NULL AND x.id IN (SELECT value FROM json_each(?1))";
    statements.push(db.prepare(`UPDATE uploads SET status = 'deleting' WHERE file_key IN (${own} ${t === "pack" ? clips : ""})`).bind(ids));
    // Yeh number dobara kisi naye upload ko na mile: purane downloads isi number pe likhe hain (0036)
    statements.push(
      db
        .prepare(`INSERT INTO last_ids (item_kind, id) SELECT ?2, max(id) FROM ${sqlTable[t]} WHERE ${ID_IN} HAVING max(id) IS NOT NULL ON CONFLICT (item_kind) DO UPDATE SET id = max(id, excluded.id)`)
        .bind(ids, t === "pack" ? "pack" : "resource"),
    );
    deletes.push(statements.length);
    statements.push(
      db.prepare(`DELETE FROM ${sqlTable[t]} WHERE ${ID_IN} AND deleted_at IS NOT NULL RETURNING id`).bind(ids),
      auditUploads(db, actor, "content.purge", t, found[t], size > 0 && list.length === 1 ? { size: formatSize(size) } : {}),
    );
  }
  const results = await db.batch(statements);
  // RETURNING ki rows gino: meta.changes mein saath delete hue clips aur downloads bhi aate hain
  const done = deletes.reduce((n, i) => n + results[i].results.length, 0);
  if (!done) throw gone();
  await purge();
  await deleteImages(db, [...info.flatMap((r) => (r.src ? [r.src] : [])), ...previews.map((r) => r.src)]);
  return `${count(done, "upload")} deleted for good${size > 0 ? `, ${formatSize(size)} freed` : ""}`;
}

/** Jahan-jahan image lagi ho sakti hai. Image wala naya column bane toh yahan jodna, warna lagi hui image delete ho jaayegi. */
const IMAGE_COLUMNS = [
  ["packs", "thumb_url"],
  ["packs", "new_character_image"],
  ["pack_characters", "new_character_image"],
  ["pack_clips", "thumb_url"],
  ["packs", "preview_url"],
  ["pack_clips", "preview_url"],
  ["resources", "image_url"],
  ["resources", "new_character_image"],
  ["characters", "image_url"],
  ["sources", "poster_url"],
  ["sources", "backdrop_url"],
  ["people", "image_url"],
  ["site_promos", "image"],
  ["gateway_sponsors", "image"],
] as const;

/** Thumbnails bhi, agar kahin aur nahi lage. Fail ho toh sirf chhoti images bachti hain, isliye error nahi dikhate. */
async function deleteImages(db: D1Database, all: string[]) {
  const mine = [...new Set(all)].filter((s) => /^\/media\/(img\/[\w-]+|clip\/[\w-]+\.webp|preview\/[\w-]+\.(mp4|webm))$/.test(s));
  if (!mine.length) return;
  // Har jagah ki alag NOT IN: D1 ek query mein 5 se zyada UNION nahi leta
  const unused = IMAGE_COLUMNS.map(([table, column]) => `j.value NOT IN (SELECT ${column} FROM ${table} WHERE ${column} IS NOT NULL)`).join(" AND ");
  try {
    const { results } = await db
      .prepare(
        `SELECT j.value AS src FROM json_each(?1) AS j WHERE ${unused}`,
      )
      .bind(JSON.stringify(mine))
      .all<{ src: string }>();
    const keys = results.flatMap(({ src }) => {
      const key = src.slice("/media/".length);
      return !key.startsWith("img/") ? [key] : MEDIA_FILES.map((f) => `${key}/${f}`);
    });
    const { env } = await getCloudflareContext({ async: true });
    // R2 ek baar mein 1000 keys leta hai
    for (let i = 0; i < keys.length; i += 1000) await env.MEDIA.delete(keys.slice(i, i + 1000));
  } catch (e) {
    console.error("[content] images", e);
  }
}
