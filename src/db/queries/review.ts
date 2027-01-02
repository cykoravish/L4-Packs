import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { ActionError, type Actor } from "@/lib/guard";
import { kitCount, tutorialLevels, youtubeId, type KitEditInput, type KitKind, type TutorialLevel } from "@/lib/kit-rules";
import {
  formatLength,
  kindName,
  processings,
  type ClipFormat,
  type PackEdit,
  type PackKind,
  type PackStatus,
  type Processing,
  type Quality,
  type ScenepackType,
  type UploadSource,
  originText,
  type OriginPlatform,
} from "@/lib/pack-rules";
import { isOwner } from "@/lib/permissions";
import { parseRef, REASON_MAX, REVIEW_PAGE, type Pick, type Twin, type UploadRef, type UploadRow, type UploadType } from "@/lib/review-rules";
import { FILE_PATH } from "@/lib/upload-rules";
import { signFile } from "@/lib/upload-core";
import { formatAgo, formatSize, slugify } from "@/lib/utils";
import { getDb } from "../d1";
import { parseDbTime } from "../types";
import { auditAfterChange } from "./audit";
import { invalid, isUnique, text } from "./clean";
import { canEdit, changed, changeStamp } from "./upload-common";

// Approval queue (owner) aur My uploads: packs aur kit ek saath. Naya upload / edit: packs.ts, kit.ts

/* ---------------- List ---------------- */

type Facts = {
  // Pack
  kind?: PackKind;
  spType?: ScenepackType | null;
  custom?: string | null;
  processing?: Processing | null;
  format?: ClipFormat | null;
  quality?: Quality;
  fps?: number | null;
  season?: string | null;
  audio?: string | null;
  clips?: number;
  title?: string | null;
  host?: string;
  // Kit
  artist?: string | null;
  group?: string | null;
  topic?: string | null;
  transparent?: number;
  level?: TutorialLevel | null;
  width?: number | null;
  height?: number | null;
  character?: string | null;
};
export type Row = Omit<UploadRow, "ref" | "facts" | "audio" | "by" | "when" | "twins" | "newTitle"> & {
  newTitle: number | null;
  newImage: string | null;
  id: number;
  size: number | null;
  seconds: number | null;
  fileKey: string | null;
  by: string | null;
  createdAt: string;
  category: string | null;
  deletedAt: string | null;
  facts: string;
  total: number;
};

/** Pack ke baaki characters, har naam se pehle char(31) (na hon toh khaali). toRow() isse "A, B & C" banata hai */
const EXTRA_NAMES = "coalesce((SELECT group_concat(char(31) || n, '') FROM (SELECT coalesce(x.name, e.new_character) AS n FROM pack_characters e LEFT JOIN characters x ON x.id = e.character_id WHERE e.pack_id = p.id ORDER BY e.position)), '')";
/** Abhi tak list mein na pade naam, main + baaki: "Thor, Loki" */
const NEW_NAMES = "(SELECT group_concat(n, ', ') FROM (SELECT p.new_character AS n WHERE p.new_character IS NOT NULL UNION ALL SELECT e.new_character FROM pack_characters e WHERE e.pack_id = p.id AND e.new_character IS NOT NULL))";
// Dono ke columns isi kram mein (UNION). uploaded_by NULL = demo rows, woh kabhi nahi dikhte
const packsFrom = (trash: boolean) => `SELECT 'pack' AS type, p.id, coalesce(c.name, p.new_character, '') || ${EXTRA_NAMES} AS title, s.title AS place, coalesce(p.thumb_url, s.backdrop_url, s.poster_url) AS image, p.size_bytes AS size,
    p.duration_seconds AS seconds, p.file_key AS fileKey, p.status, p.reject_reason AS reason, p.duplicate_note AS duplicateNote, ${NEW_NAMES} AS newName, p.new_character_image AS newImage, s.pending AS newTitle,
    p.uploaded_by AS byId, p.created_at AS createdAt, p.updated_at AS version, s.category_id AS category, p.deleted_at AS deletedAt,
    json_object('kind', p.type, 'spType', p.scenepack_type, 'custom', p.scenepack_custom, 'processing', p.processing, 'format', p.format, 'quality', p.quality,
      'fps', p.fps, 'season', p.season_label, 'audio', p.audio, 'clips', p.clips, 'host', p.host, 'title', p.title) AS facts
  FROM packs p JOIN sources s ON s.id = p.source_id LEFT JOIN characters c ON c.id = p.character_id
  WHERE p.uploaded_by IS NOT NULL AND p.deleted_at IS ${trash ? "NOT NULL" : "NULL"}`;
const kitFrom = (trash: boolean) => `SELECT r.kind AS type, r.id, r.title, coalesce(s.title, g.label, '') AS place, r.image_url AS image, r.size_bytes AS size,
    r.duration_seconds AS seconds, r.file_key AS fileKey, r.status, r.reject_reason AS reason, r.duplicate_note AS duplicateNote, r.new_character AS newName, r.new_character_image AS newImage, s.pending AS newTitle,
    r.uploaded_by AS byId, r.created_at AS createdAt, r.updated_at AS version, s.category_id AS category, r.deleted_at AS deletedAt,
    json_object('artist', r.artist, 'group', g.label, 'topic', tp.label, 'transparent', r.transparent, 'level', r.level, 'width', r.width, 'height', r.height,
      'character', coalesce(c.name, r.new_character), 'host', r.host) AS facts
  FROM resources r LEFT JOIN sources s ON s.id = r.source_id LEFT JOIN characters c ON c.id = r.character_id
    LEFT JOIN kit_groups g ON g.kind = r.kind AND g.id = r.group_id LEFT JOIN kit_groups tp ON tp.kind = 'topic' AND tp.id = r.topic_id
  WHERE r.uploaded_by IS NOT NULL AND r.deleted_at IS ${trash ? "NOT NULL" : "NULL"}`;
/** `trash`: sirf trash wale, warna sirf baaki (queries/content.ts bhi yahi use karta hai) */
export const uploadRows = { pack: packsFrom, kit: kitFrom };
const PACKS = packsFrom(false);
const KIT = kitFrom(false);

/** "Fight scenes scenepack, 4K, 60 fps, S1 EP2, 3.8 GB, 8:27" */
function factLine(r: Row) {
  const f = JSON.parse(r.facts) as Facts;
  const length = r.seconds && (r.seconds < 10 ? `${r.seconds.toFixed(1)} s` : formatLength(r.seconds));
  const size = r.size && formatSize(r.size);
  const parts =
    r.type === "pack"
      ? [
          kindName({ type: f.kind!, scenepackType: f.spType ?? null, customType: f.custom ?? null, processing: f.processing ?? null }),
          f.quality,
          f.fps && `${f.fps} fps`,
          f.season,
          f.audio && (f.audio === "sub" ? "Sub" : "Dub"),
          f.clips && `${f.clips} ${f.format === "separate" ? "separate " : ""}${f.kind === "intro" ? "intros" : "clips"}`,
          size,
          length,
        ]
      : r.type === "tutorial"
        ? [f.artist && `by ${f.artist}`, f.level && tutorialLevels[f.level], length]
        : [f.artist, f.character, (r.type === "picture" || r.type === "overlay") && f.group, f.width && `${f.width} × ${f.height}`, length, size];
  return parts.filter(Boolean).join(", ");
}

/** Packs ke baaki characters ke naye naam (approve hone pe asli characters) */
async function newExtras(db: D1Database, packs: { id: number; sourceId: number | null }[]) {
  if (!packs.length) return "[]";
  const { results } = await db
    .prepare(
      `SELECT p.source_id AS sourceId, e.new_character AS name, max(e.new_character_image) AS image FROM pack_characters e JOIN packs p ON p.id = e.pack_id
       WHERE e.new_character IS NOT NULL AND e.pack_id IN (SELECT value FROM json_each(?1)) GROUP BY p.source_id, lower(e.new_character) ORDER BY e.pack_id, e.position`,
    )
    .bind(JSON.stringify(packs.map((p) => p.id)))
    .all<{ sourceId: number; name: string; image: string | null }>();
  return JSON.stringify(results.map((n) => ({ ...n, slug: slugify(n.name) || `c-${crypto.randomUUID().slice(0, 8)}` })));
}

const isAudio = (t: UploadType) => t === "music" || t === "sfx" || t === "voice-line";
export const tableOf = (t: UploadType): UploadRef["table"] => (t === "pack" ? "pack" : "kit");
const fileUrl = async (t: { key: string } | { pack: number }) => `${FILE_PATH}?t=${await signFile((await getCloudflareContext({ async: true })).env, t)}`;

/** Admin mein saare naam poore: "A, B & C" (public pe castName() lambi list chhoti karta hai) */
const allNames = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} & ${names.at(-1)}` : names[0]);
export async function toRow(r: Row, twins: number): Promise<UploadRow> {
  return {
    ref: `${tableOf(r.type)}-${r.id}`,
    type: r.type,
    title: allNames(r.title.split("\u001f")) || "No character",
    place: r.place,
    facts: factLine(r),
    image: r.image,
    audio: isAudio(r.type) && r.fileKey ? await fileUrl({ key: r.fileKey }) : null,
    status: r.status,
    reason: r.reason,
    duplicateNote: r.duplicateNote,
    newName: r.newName,
    newTitle: r.newTitle === 1,
    by: r.by ?? "Deleted account",
    byId: r.byId,
    when: formatAgo(Date.now() - parseDbTime(r.createdAt).getTime()),
    version: r.version,
    twins,
  };
}

type ListFilter = { status: PackStatus | null; type?: UploadType | null; userId?: string | null; q?: string; page: number; oldestFirst?: boolean; twins?: boolean };

export async function listUploads({ status, type = null, userId = null, q = "", page, oldestFirst = false, twins = false }: ListFilter) {
  const db = await getDb();
  const order = oldestFirst ? "ASC" : "DESC";
  const { results } = await db
    .prepare(
      `SELECT u.*, us.name AS by, count(*) OVER () AS total
       FROM (${PACKS} AND (?1 IS NULL OR p.status = ?1) AND (?2 IS NULL OR ?2 = 'pack') AND (?3 IS NULL OR p.uploaded_by = ?3)
             UNION ALL
             ${KIT} AND (?1 IS NULL OR r.status = ?1) AND (?2 IS NULL OR r.kind = ?2) AND (?3 IS NULL OR r.uploaded_by = ?3)) AS u
       LEFT JOIN users us ON us.id = u.byId
       WHERE ?4 = '' OR instr(lower(u.title), lower(?4)) > 0 OR instr(lower(u.place), lower(?4)) > 0 OR instr(lower(us.name), lower(?4)) > 0
       ORDER BY u.createdAt ${order}, u.type, u.id ${order} LIMIT ?5 OFFSET ?6`,
    )
    .bind(status, type, userId, q, REVIEW_PAGE, (page - 1) * REVIEW_PAGE)
    .all<Row>();
  const same = twins ? await findTwins(db, results.map((r) => ({ table: tableOf(r.type), id: r.id }))) : new Map<string, Twin[]>();
  const items = await Promise.all(results.map((r) => toRow(r, same.get(`${tableOf(r.type)}-${r.id}`)?.length ?? 0)));
  return { items, total: results[0]?.total ?? 0 };
}

/** Filter chips ki ginti. `userId`: sirf apne */
export async function countUploads(userId: string | null = null) {
  const db = await getDb();
  const { results } = await db
    .prepare(
      `SELECT type, status, count(*) AS n FROM (
         SELECT 'pack' AS type, status FROM packs WHERE uploaded_by IS NOT NULL AND deleted_at IS NULL AND (?1 IS NULL OR uploaded_by = ?1)
         UNION ALL SELECT kind, status FROM resources WHERE uploaded_by IS NOT NULL AND deleted_at IS NULL AND (?1 IS NULL OR uploaded_by = ?1))
       GROUP BY type, status`,
    )
    .bind(userId)
    .all<{ type: UploadType; status: PackStatus; n: number }>();
  return (status: PackStatus | null, type: UploadType | null = null) =>
    results.reduce((n, r) => n + ((!status || r.status === status) && (!type || r.type === type) ? r.n : 0), 0);
}

/* ---------------- Duplicates ---------------- */

const LIVE_STATUS = "('pending', 'published', 'hidden')";
type TwinRow = { mine: number; id: number; title: string; text: string; status: PackStatus; image: string | null; sameFile: number; createdAt: string; credit: string };

/** Wahi rules jo upload karte waqt lagte hain (packs.ts, kit.ts), par DB mein pade uploads ke liye */
export async function findTwins(db: D1Database, refs: UploadRef[]): Promise<Map<string, Twin[]>> {
  const ids = (t: UploadRef["table"]) => JSON.stringify(refs.filter((r) => r.table === t).map((r) => r.id));
  const [packs, kit] = await db.batch<TwinRow>([
    db
      .prepare(
        `SELECT m.id AS mine, p.id, coalesce(pc.name, p.new_character, '') AS title, p.quality || coalesce(', ' || p.season_label, '') AS text, p.status, p.thumb_url AS image,
                0 AS sameFile, p.created_at AS createdAt, p.credit
         FROM json_each(?1) AS j CROSS JOIN packs m ON m.id = j.value LEFT JOIN characters mc ON mc.id = m.character_id
         CROSS JOIN packs p ON p.source_id = m.source_id AND p.id <> m.id LEFT JOIN characters pc ON pc.id = p.character_id
         WHERE p.uploaded_by IS NOT NULL AND p.deleted_at IS NULL AND p.status IN ${LIVE_STATUS}
           AND lower(coalesce(pc.name, p.new_character)) = lower(coalesce(mc.name, m.new_character))
           AND ((p.scenepack_type = m.scenepack_type AND lower(coalesce(p.scenepack_custom, '')) = lower(coalesce(m.scenepack_custom, '')) AND p.season_key = m.season_key)
                OR p.external_url = m.external_url)
         ORDER BY p.id DESC`,
      )
      .bind(ids("pack")),
    db
      .prepare(
        `WITH mine AS (SELECT m.*, lower(coalesce(c.name, m.new_character)) AS who FROM json_each(?1) AS j CROSS JOIN resources m ON m.id = j.value LEFT JOIN characters c ON c.id = m.character_id)
         SELECT m.id AS mine, r.id, r.title, coalesce(r.artist, '') AS text, r.status, r.image_url AS image, 1 AS sameFile, r.created_at AS createdAt, r.credit
         FROM mine m CROSS JOIN uploads mu ON mu.file_key = m.file_key CROSS JOIN uploads f ON f.crc32 = mu.crc32 AND f.size_bytes = mu.size_bytes AND f.id <> mu.id
         CROSS JOIN resources r ON r.file_key = f.file_key
         WHERE r.uploaded_by IS NOT NULL AND r.deleted_at IS NULL AND r.status IN ${LIVE_STATUS}
         UNION ALL
         SELECT m.id AS mine, r.id, r.title, coalesce(r.artist, '') AS text, r.status, r.image_url AS image, 0 AS sameFile, r.created_at AS createdAt, r.credit
         FROM mine m CROSS JOIN resources r ON r.kind = m.kind AND r.title = m.title COLLATE NOCASE AND r.id <> m.id LEFT JOIN characters c ON c.id = r.character_id
         WHERE r.uploaded_by IS NOT NULL AND r.deleted_at IS NULL AND r.status IN ${LIVE_STATUS} AND CASE m.kind
           WHEN 'music' THEN lower(coalesce(r.artist, '')) = lower(coalesce(m.artist, ''))
           WHEN 'sfx' THEN r.group_id = m.group_id
           WHEN 'voice-line' THEN r.source_id = m.source_id AND lower(coalesce(c.name, r.new_character)) = m.who
           ELSE 0 END`,
      )
      .bind(ids("kit")),
  ]);
  const out = new Map<string, Twin[]>();
  for (const [table, rows] of [["pack", packs.results], ["kit", kit.results]] as const)
    for (const t of rows) {
      const list = out.get(`${table}-${t.mine}`) ?? [];
      const ref = `${table}-${t.id}`;
      if (list.some((x) => x.ref === ref)) continue; // wahi file aur wahi naam: ek hi baar
      const when = formatAgo(Date.now() - parseDbTime(t.createdAt).getTime());
      list.push({ ref, title: t.title, text: [t.text, `by ${t.credit}`, when].filter(Boolean).join(", "), status: t.status, image: t.image, sameFile: t.sameFile === 1 });
      out.set(`${table}-${t.mine}`, list);
    }
  return out;
}

/* ---------------- Ek upload ---------------- */

export type UploadDetail = NonNullable<Awaited<ReturnType<typeof getUpload>>>;

/** Approval ka detail page: file, saari details, duplicates */
export async function getUpload(ref: string, trash = false) {
  const r = parseRef(ref);
  if (!r) return null;
  const db = await getDb();
  const pack = r.table === "pack";
  const row = await db
    .prepare(`SELECT u.*, us.name AS by, us.image AS byImage, us.role AS byRole, 0 AS total FROM (${pack ? packsFrom(trash) : kitFrom(trash)} AND ${pack ? "p" : "r"}.id = ?1) AS u LEFT JOIN users us ON us.id = u.byId`)
    .bind(r.id)
    .first<Row & { byImage: string | null; byRole: string | null }>();
  if (!row) return null;
  const [extra, clips, twins] = await Promise.all([
    db
      .prepare(
        pack
          ? `SELECT p.credit, p.description, p.external_url AS link, p.preview_url AS preview, s.published AS open, s.slug, p.youtube_id AS youtube, p.youtube_title AS ytTitle, p.youtube_channel AS ytChannel, p.origin_platform AS oPlatform, p.origin_creator AS oCreator, p.origin_link AS oLink FROM packs p JOIN sources s ON s.id = p.source_id WHERE p.id = ?1`
          : `SELECT r.credit, '' AS description, r.external_url AS link, NULL AS preview, coalesce(s.published, 1) AS open, s.slug, NULL AS youtube, NULL AS ytTitle, NULL AS ytChannel, NULL AS oPlatform, NULL AS oCreator, NULL AS oLink FROM resources r LEFT JOIN sources s ON s.id = r.source_id WHERE r.id = ?1`,
      )
      .bind(r.id)
      .first<{ credit: string; description: string; link: string | null; preview: string | null; open: number; slug: string | null; youtube: string | null; ytTitle: string | null; ytChannel: string | null; oPlatform: OriginPlatform | null; oCreator: string | null; oLink: string | null }>(),
    pack
      ? db
          .prepare("SELECT number, name, size_bytes AS size, duration_seconds AS seconds, thumb_url AS thumb FROM pack_clips WHERE pack_id = ?1 ORDER BY number")
          .bind(r.id)
          .all<{ number: number; name: string; size: number; seconds: number | null; thumb: string | null }>()
      : null,
    findTwins(db, [r]),
  ]);
  const f = JSON.parse(row.facts) as Facts;
  const list = twins.get(ref) ?? [];
  const base = await toRow(row, list.length);
  const details: [string, string | null | undefined][] = pack
    ? [
        ["Title", row.place],
        ["Character", row.title],
        ["Pack title", f.title],
        ["Kind", kindName({ type: f.kind!, scenepackType: f.spType ?? null, customType: f.custom ?? null, processing: f.processing ?? null })],
        ["Processing", f.processing && processings[f.processing]],
        ["Season / episode", f.season],
        ["Audio", f.audio && (f.audio === "sub" ? "Sub" : "Dub")],
        ["Resolution", f.quality],
        ["Fps", f.fps ? String(f.fps) : null],
        [f.kind === "intro" ? "Intros" : "Clips", f.clips ? `${f.clips}${f.format === "separate" ? ", separate files" : ", one video"}` : null],
      ]
    : [
        ["Artist", row.type === "tutorial" ? null : f.artist],
        ["Channel", row.type === "tutorial" ? f.artist : null],
        [row.type === "music" ? "Genre" : row.type === "sfx" ? "Folder" : row.type === "picture" || row.type === "overlay" ? "Category" : "App", f.group],
        // Bina title ki picture ka place = uski category (kitFrom), woh "Title" nahi
        ["Title", row.type === "voice-line" || (row.type === "picture" && row.place !== f.group) ? row.place : null],
        ["Character", f.character],
        ["Topic", f.topic],
        ["Transparent", row.type === "overlay" ? (f.transparent ? "Yes" : "No") : null],
        ["Level", f.level && tutorialLevels[f.level]],
        ["Picture size", f.width ? `${f.width} × ${f.height}` : null],
      ];
  details.push(
    ["Length", row.seconds ? (row.seconds < 10 ? `${row.seconds.toFixed(1)} s` : formatLength(row.seconds)) : null],
    ["Size", row.size ? formatSize(row.size) : null],
    ["Stored on", f.host === "mega" ? "Mega" : f.host === "drive" ? "Google Drive" : f.host === "youtube" ? "YouTube" : "L4"],
    ["Credit", row.type === "tutorial" ? null : extra!.credit],
    ["YouTube video", extra!.ytTitle],
    ["YouTube channel", extra!.ytChannel],
    ["Original creator", extra!.oPlatform && originText({ platform: extra!.oPlatform, creator: extra!.oCreator!, link: extra!.oLink })],
    ["Original link", extra!.oLink],
    ["Description", extra!.description],
  );
  return {
    ...base,
    deletedAgo: row.deletedAt && formatAgo(Date.now() - parseDbTime(row.deletedAt).getTime()),
    uploader: { id: row.byId!, name: base.by, image: row.byImage, role: row.byRole },
    details: details.filter((d): d is [string, string] => !!d[1]),
    twinList: list,
    /** Title abhi site pe chhupa hua hai: approve hone pe bhi nahi dikhega (naya title alag baat: woh saath mein live hota hai) */
    titleHidden: extra!.open === 0 && !base.newTitle,
    titleSlug: extra!.slug,
    newImage: row.newImage,
    link: extra!.link,
    preview: extra!.preview,
    /** Pack is YouTube video se bana: owner yahin se asli video khol ke dekhe */
    youtube: extra!.youtube,
    /** Kisi aur ka content: owner asli post khol ke dekh sake */
    origin: extra!.oPlatform && { platform: extra!.oPlatform, creator: extra!.oCreator!, link: extra!.oLink },
    video: row.type === "tutorial" && extra!.link ? youtubeId(extra!.link) : null,
    file: row.fileKey ? await fileUrl({ key: row.fileKey }) : null,
    format: row.fileKey?.split(".").pop()?.toLowerCase() ?? "",
    clipsUrl: clips?.results.length ? await fileUrl({ pack: r.id }) : null,
    clips: clips?.results ?? [],
  };
}

/* ---------------- Approve / reject / delete ---------------- */

function mustOwner(actor: Actor) {
  if (!isOwner(actor)) throw new ActionError("forbidden", "Only the owner can review uploads.");
}

type Table = UploadRef["table"];
export const sqlTable: Record<Table, string> = { pack: "packs", kit: "resources" };
type Candidate = { id: number; version: string; type: UploadType; title: string; sourceId: number | null; newName: string | null; newImage: string | null; duplicateOk: number };

export function cleanRefs(raw: unknown): UploadRef[] {
  if (!Array.isArray(raw) || !raw.length || raw.length > REVIEW_PAGE) throw invalid("Nothing is selected.");
  return raw.map((r) => {
    const ref = parseRef(r);
    if (!ref) throw invalid("Invalid request.");
    return ref;
  });
}

/** Chune hue uploads jo abhi bhi wahi hain jo owner ne dekhe the */
async function candidates(db: D1Database, raw: Pick[]) {
  const refs = cleanRefs(Array.isArray(raw) ? raw.map((p) => p?.ref) : null);
  const seen = new Map(raw.map((p) => [p.ref, p.version]));
  const ids = (t: Table) => JSON.stringify(refs.filter((r) => r.table === t).map((r) => r.id));
  const open = "uploaded_by IS NOT NULL AND deleted_at IS NULL AND status IN ('pending', 'rejected')";
  const [packs, kit] = await db.batch<Candidate>([
    db
      .prepare(
        `SELECT id, updated_at AS version, 'pack' AS type, coalesce((SELECT name FROM characters c WHERE c.id = character_id), new_character, '') || ', ' || (SELECT title FROM sources s WHERE s.id = source_id) AS title,
                source_id AS sourceId, new_character AS newName, new_character_image AS newImage, duplicate_ok AS duplicateOk
         FROM packs WHERE ${open} AND id IN (SELECT value FROM json_each(?1)) ORDER BY id`,
      )
      .bind(ids("pack")),
    db
      .prepare(
        `SELECT id, updated_at AS version, kind AS type, title, source_id AS sourceId, new_character AS newName, new_character_image AS newImage, duplicate_ok AS duplicateOk
         FROM resources WHERE ${open} AND id IN (SELECT value FROM json_each(?1)) ORDER BY id`,
      )
      .bind(ids("kit")),
  ]);
  const fresh = (t: Table, rows: Candidate[]) => rows.filter((r) => seen.get(`${t}-${r.id}`) === r.version);
  return { pack: fresh("pack", packs.results), kit: fresh("kit", kit.results), asked: refs.length };
}

/** "a pack", "12 sounds", "3 kit files" */
function what(rows: { type: UploadType }[]) {
  const [{ type }] = rows;
  if (type === "pack") return rows.length === 1 ? "a pack" : `${rows.length} packs`;
  return rows.every((r) => r.type === type) ? kitCount(type as KitKind, rows.length) : `${rows.length} kit files`;
}
export const auditUploads = (db: D1Database, actor: Actor, action: string, table: Table, rows: { id: number; type: UploadType; title: string }[], details: Record<string, unknown> = {}) =>
  auditAfterChange(db, actor, {
    action,
    targetType: table === "pack" ? "pack" : "resource",
    targetId: rows.length === 1 ? String(rows[0].id) : rows[0].type,
    targetLabel: rows.length > 1 ? `${rows[0].title} and ${rows.length - 1} more` : rows[0].title,
    details: { what: what(rows), ...details },
  });

export const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/**
 * Approve = publish. Creator ka likha naya character yahin asli characters mein judta hai, aur uska naya title bhi live
 * hota hai (warna approve kiya hua upload kahin dikhta hi nahi). Duplicate ho toh ruk jaata
 * hai jab tak owner `allow` na kare; kai ek saath hon toh sirf woh reh jaate hain, baaki ho jaate hain.
 */
export async function approveUploads(actor: Actor, raw: Pick[], allow: boolean): Promise<string> {
  mustOwner(actor);
  const db = await getDb();
  const found = await candidates(db, raw);
  const single = found.asked === 1;
  if (single && !found.pack.length && !found.kit.length) throw changed();

  const twins = await findTwins(db, [...found.pack.map((r) => ({ table: "pack" as const, id: r.id })), ...found.kit.map((r) => ({ table: "kit" as const, id: r.id }))]);
  // Ek saath chune do uploads bhi aapas mein duplicate ho sakte hain: pehla jaata hai, doosra rukta hai
  const passed = new Set<string>();
  const isTwin = (ref: string) => (twins.get(ref) ?? []).some((t) => t.status !== "pending" || passed.has(t.ref));
  let blocked = 0, done = 0;
  const statements: D1PreparedStatement[] = [];
  const stamp = changeStamp();
  const updates: number[] = [];
  for (const table of ["pack", "kit"] as const) {
    const slugs = new Map<string, string>(); // ek hi naya naam do uploads mein = ek hi character
    const rows = found[table].flatMap((r) => {
      const ref = `${table}-${r.id}`;
      const twin = isTwin(ref);
      if (twin && !allow && !r.duplicateOk) {
        blocked++;
        return [];
      }
      passed.add(ref);
      const key = `${r.sourceId}|${r.newName?.toLowerCase()}`;
      if (r.newName && !slugs.has(key)) slugs.set(key, slugify(r.newName) || `c-${crypto.randomUUID().slice(0, 8)}`);
      return [{ ...r, twin: twin ? 1 : 0, slug: r.newName ? slugs.get(key)! : null }];
    });
    if (!rows.length) continue;
    const list = JSON.stringify(rows.map(({ id, version, twin, slug, sourceId, newName, newImage }) => ({ id, version, twin, slug, sourceId, newName, newImage })));
    const t = sqlTable[table];
    statements.push(
      // Wahi naam beech mein kisi aur ne jod diya ho toh naya nahi banta, UPDATE use dhoondh leta hai
      db
        .prepare(
          `INSERT INTO characters (source_id, slug, name, image_url, sort_order)
           SELECT n.source, n.slug, n.name, n.image, (SELECT coalesce(max(sort_order), -1) + 1 FROM characters WHERE source_id = n.source) + n.key
           FROM (SELECT key, json_extract(value, '$.sourceId') AS source, json_extract(value, '$.slug') AS slug, json_extract(value, '$.newName') AS name, json_extract(value, '$.newImage') AS image FROM json_each(?1)) AS n
           WHERE n.name IS NOT NULL AND NOT EXISTS (SELECT 1 FROM characters c WHERE c.source_id = n.source AND lower(c.name) = lower(n.name))
           ON CONFLICT (source_id, slug) DO NOTHING`,
        )
        .bind(list),
      // Wahi naya naam kai uploads mein, photo sirf kisi ek ke saath: character ko woh mil jaaye. Pehle se lagi photo nahi badalti
      db
        .prepare(
          `UPDATE characters SET image_url = n.image
           FROM (SELECT json_extract(value, '$.sourceId') AS source, json_extract(value, '$.newName') AS name, json_extract(value, '$.newImage') AS image FROM json_each(?1)) AS n
           WHERE characters.image_url IS NULL AND n.image IS NOT NULL AND characters.source_id = n.source AND lower(characters.name) = lower(n.name)`,
        )
        .bind(list),
      db
        .prepare(
          `UPDATE ${t} SET status = 'published', reject_reason = NULL, duplicate_ok = max(duplicate_ok, n.twin), published_at = coalesce(published_at, CURRENT_TIMESTAMP), updated_at = ?2,
             character_id = CASE WHEN new_character IS NULL THEN character_id ELSE (
               SELECT c.id FROM characters c WHERE c.source_id = ${t}.source_id AND (lower(c.name) = lower(${t}.new_character) OR c.slug = n.slug)
               ORDER BY lower(c.name) = lower(${t}.new_character) DESC LIMIT 1) END,
             new_character = NULL, new_character_image = NULL
           FROM (SELECT json_extract(value, '$.id') AS uid, json_extract(value, '$.version') AS version, json_extract(value, '$.twin') AS twin, json_extract(value, '$.slug') AS slug FROM json_each(?1)) AS n
           WHERE ${t}.id = n.uid AND ${t}.updated_at = n.version AND ${t}.deleted_at IS NULL AND ${t}.status IN ('pending', 'rejected')`,
        )
        .bind(list, stamp),
    );
    updates.push(statements.length - 1);
    statements.push(auditUploads(db, actor, "upload.approve", table, rows, { duplicate: rows.some((r) => r.twin) }));
    if (table === "pack") {
      const names = await newExtras(db, rows);
      const now = "SELECT id FROM packs WHERE updated_at = ?2 AND status = 'published'";
      if (names !== "[]")
        statements.push(
          db
            .prepare(
              `INSERT INTO characters (source_id, slug, name, image_url, sort_order)
               SELECT n.source, n.slug, n.name, n.image, (SELECT coalesce(max(sort_order), -1) + 1 FROM characters WHERE source_id = n.source) + n.key
               FROM (SELECT key, json_extract(value, '$.sourceId') AS source, json_extract(value, '$.slug') AS slug, json_extract(value, '$.name') AS name, json_extract(value, '$.image') AS image FROM json_each(?1)) AS n
               WHERE EXISTS (SELECT 1 FROM pack_characters e JOIN packs p ON p.id = e.pack_id WHERE p.id IN (${now}) AND p.source_id = n.source AND lower(e.new_character) = lower(n.name))
                 AND NOT EXISTS (SELECT 1 FROM characters c WHERE c.source_id = n.source AND lower(c.name) = lower(n.name))
               ON CONFLICT (source_id, slug) DO NOTHING`,
            )
            .bind(names, stamp),
          db
            .prepare(
              `UPDATE OR IGNORE pack_characters SET new_character = NULL, new_character_image = NULL, character_id = (
                 SELECT c.id FROM characters c JOIN packs p ON p.source_id = c.source_id
                 WHERE p.id = pack_characters.pack_id AND (lower(c.name) = lower(pack_characters.new_character)
                   OR c.slug = (SELECT json_extract(value, '$.slug') FROM json_each(?1) WHERE json_extract(value, '$.sourceId') = p.source_id AND lower(json_extract(value, '$.name')) = lower(pack_characters.new_character)))
                 ORDER BY lower(c.name) = lower(pack_characters.new_character) DESC LIMIT 1)
               WHERE new_character IS NOT NULL AND pack_id IN (${now})`,
            )
            .bind(names, stamp),
          // Wahi character pehle se pack mein nikla: do baar nahi
          db.prepare(`DELETE FROM pack_characters WHERE pack_id IN (SELECT id FROM packs WHERE updated_at = ?1 AND status = 'published') AND (new_character IS NOT NULL OR character_id = (SELECT character_id FROM packs WHERE id = pack_id))`).bind(stamp),
        );
    }
    const { results: titles } = await db
      .prepare("SELECT slug, title FROM sources WHERE pending = 1 AND id IN (SELECT json_extract(value, '$.sourceId') FROM json_each(?1))")
      .bind(list)
      .all<{ slug: string; title: string }>();
    for (const s of titles)
      statements.push(
        db
          .prepare(
            `UPDATE sources SET pending = 0, published = 1, updated_at = CURRENT_TIMESTAMP
             WHERE slug = ?1 AND pending = 1 AND poster_url IS NOT NULL AND EXISTS (SELECT 1 FROM ${t} x WHERE x.source_id = sources.id AND x.status = 'published' AND x.updated_at = ?2)`,
          )
          .bind(s.slug, stamp),
        auditAfterChange(db, actor, { action: "source.approve", targetType: "source", targetId: s.slug, targetLabel: s.title, details: { upload: true } }),
      );
  }
  if (statements.length) {
    try {
      const results = await db.batch(statements);
      done = updates.reduce((n, i) => n + (results[i].meta.changes ?? 0), 0);
    } catch (e) {
      if (isUnique(e, "resources.external_url")) throw invalid("One of these videos is already on L4. Open it and delete the extra one.");
      throw e;
    }
  }
  if (single && blocked) throw new ActionError("duplicate", "This looks like a duplicate. Open it to compare, then decide.");
  if (single && !done) throw changed();
  const skipped = found.asked - done - blocked;
  return [
    `${count(done, "upload")} approved`,
    blocked && `${blocked} left because ${blocked === 1 ? "it looks like a duplicate" : "they look like duplicates"}`,
    skipped > 0 && `${skipped} changed in the meantime`,
  ]
    .filter(Boolean)
    .join(", ");
}

export async function rejectUploads(actor: Actor, raw: Pick[], rawReason: unknown): Promise<string> {
  mustOwner(actor);
  const reason = text(rawReason, "The reason", REASON_MAX);
  const db = await getDb();
  const found = await candidates(db, raw);
  const stamp = changeStamp();
  const tables = (["pack", "kit"] as const).filter((t) => found[t].length);
  if (!tables.length) throw changed();
  const results = await db.batch(
    tables.flatMap((table) => [
      db
        .prepare(
          `UPDATE ${sqlTable[table]} SET status = 'rejected', reject_reason = ?2, updated_at = ?3
           WHERE status IN ('pending', 'rejected') AND deleted_at IS NULL
             AND EXISTS (SELECT 1 FROM json_each(?1) AS j WHERE json_extract(j.value, '$.id') = ${sqlTable[table]}.id AND json_extract(j.value, '$.version') = ${sqlTable[table]}.updated_at)`,
        )
        .bind(JSON.stringify(found[table].map(({ id, version }) => ({ id, version }))), reason, stamp),
      auditUploads(db, actor, "upload.reject", table, found[table], { reason }),
    ]),
  );
  const done = results.reduce((n, r, i) => n + (i % 2 === 0 ? (r.meta.changes ?? 0) : 0), 0);
  if (!done) throw changed();
  return `${count(done, "upload")} rejected${done < found.asked ? `, ${found.asked - done} changed in the meantime` : ""}`;
}

/** Row ka naam audit aur messages ke liye: "Satoru Gojo, Jujutsu Kaisen" */
export const nameSql = {
  pack: "coalesce((SELECT name FROM characters c WHERE c.id = character_id), new_character, '') || ', ' || (SELECT title FROM sources s WHERE s.id = source_id)",
  kit: "title",
};

/** Trash mein (files rehti hain). Owner: kuch bhi; uploader: sirf apne, aur sirf approve hone se pehle. */
export async function deleteUploads(actor: Actor, rawRefs: string[]): Promise<string> {
  const refs = cleanRefs(rawRefs);
  const db = await getDb();
  const mine = isOwner(actor) ? null : actor.id;
  const allowed = `deleted_at IS NULL${mine ? " AND status IN ('pending', 'rejected')" : ""}`;
  let done = 0;
  for (const table of ["pack", "kit"] as const) {
    const ids = refs.filter((r) => r.table === table).map((r) => r.id);
    if (!ids.length) continue;
    const pack = table === "pack";
    const { results: rows } = await db
      .prepare(
        `SELECT id, ${pack ? "'pack'" : "kind"} AS type, ${nameSql[table]} AS title
         FROM ${sqlTable[table]} WHERE id IN (SELECT value FROM json_each(?1)) AND uploaded_by IS NOT NULL AND (?2 IS NULL OR uploaded_by = ?2) AND ${allowed}`,
      )
      .bind(JSON.stringify(ids), mine)
      .all<{ id: number; type: UploadType; title: string }>();
    if (!rows.length) continue;
    const [r] = await db.batch([
      db
        .prepare(`UPDATE ${sqlTable[table]} SET deleted_at = CURRENT_TIMESTAMP, updated_at = ?2 WHERE id IN (SELECT value FROM json_each(?1)) AND ${allowed}`)
        .bind(JSON.stringify(rows.map((x) => x.id)), changeStamp()),
      auditUploads(db, actor, "upload.delete", table, rows),
    ]);
    done += r.meta.changes ?? 0;
  }
  if (!done) throw changed();
  return `${count(done, "upload")} ${mine ? "deleted" : "moved to the trash"}`;
}

/* ---------------- Edit form ki values ---------------- */

export type KitEdit = Omit<KitEditInput, "sourceId" | "characterId" | "newCharacter" | "newCharacterImage"> & {
  ref: string;
  kind: KitKind;
  status: PackStatus;
  reason: string | null;
  source: UploadSource | null;
  character: { id: number | null; name: string; image: string | null } | null;
};
type EditRow = { byId: string | null; status: PackStatus; version: string; reason: string | null; duplicateNote: string | null; duplicateOk: number; characterId: number | null; characterName: string | null; characterImage: string | null; newName: string | null; newImage: string | null; source: string | null };
const SOURCE_JSON = `json_object('id', s.id, 'title', s.title, 'year', s.year, 'poster', s.poster_url, 'categoryId', s.category_id, 'category', ct.plural, 'people', ct.people, 'published', s.published, 'pending', s.pending)`;
const EDIT_COLUMNS = `x.uploaded_by AS byId, x.status, x.updated_at AS version, x.reject_reason AS reason, x.duplicate_note AS duplicateNote, x.duplicate_ok AS duplicateOk,
  x.character_id AS characterId, c.name AS characterName, c.image_url AS characterImage, x.new_character AS newName, x.new_character_image AS newImage, CASE WHEN s.id IS NOT NULL THEN ${SOURCE_JSON} END AS source`;
const EDIT_JOINS = `LEFT JOIN sources s ON s.id = x.source_id LEFT JOIN categories ct ON ct.id = s.category_id LEFT JOIN characters c ON c.id = x.character_id WHERE x.id = ?1 AND x.deleted_at IS NULL`;

const toSource = (json: string | null): UploadSource | null => {
  if (!json) return null;
  const s = JSON.parse(json);
  return { ...s, people: s.people === 1, published: s.published === 1, pending: s.pending === 1 };
};
const toCharacter = (r: EditRow) =>
  r.newName !== null ? { id: null, name: r.newName, image: r.newImage } : r.characterId !== null ? { id: r.characterId, name: r.characterName!, image: r.characterImage } : null;

/** null = hai hi nahi, ya is bande ko badalne ka haq nahi */
export async function getPackEdit(actor: Actor, id: number, quick = false): Promise<(PackEdit & { reason: string | null }) | null> {
  const db = await getDb();
  const r = await db
    .prepare(
      `SELECT ${EDIT_COLUMNS}, x.type, x.scenepack_type AS scenepackType, x.scenepack_custom AS customType, x.processing, x.format, x.season_label AS season, x.audio, x.quality, x.fps,
              x.clips, x.title, x.description, x.credit, x.thumb_url AS thumb, x.preview_url AS preview, x.duration_seconds AS seconds, x.external_url AS link, x.size_bytes AS size, x.host,
              CASE WHEN x.youtube_id IS NOT NULL THEN json_object('id', x.youtube_id, 'title', x.youtube_title, 'channel', x.youtube_channel, 'channelUrl', x.youtube_channel_url) END AS youtube,
              CASE WHEN x.origin_platform IS NOT NULL THEN json_object('platform', x.origin_platform, 'creator', x.origin_creator, 'link', x.origin_link) END AS origin,
              (SELECT json_group_array(json_object('id', e.character_id, 'name', coalesce(k.name, e.new_character), 'image', coalesce(k.image_url, e.new_character_image)))
               FROM (SELECT * FROM pack_characters WHERE pack_id = x.id ORDER BY position) AS e LEFT JOIN characters k ON k.id = e.character_id) AS extras
       FROM packs x ${EDIT_JOINS}`,
    )
    .bind(id)
    .first<
      EditRow & { type: PackKind; scenepackType: ScenepackType | null; customType: string | null; processing: Processing | null; format: ClipFormat | null; season: string | null; audio: "sub" | "dub" | null } & {
        quality: Quality; fps: number | null; clips: number; title: string | null; description: string; credit: string; thumb: string | null; preview: string | null; seconds: number | null; link: string | null; size: number | null; host: string; extras: string; youtube: string | null; origin: string | null;
      }
    >();
  if (!r || !r.byId || !canEdit(actor, r, quick)) return null;
  return {
    ref: `pack-${id}`,
    id,
    version: r.version,
    status: r.status,
    reason: r.reason,
    type: r.type,
    title: r.title ?? "",
    scenepackType: r.scenepackType,
    customType: r.customType ?? "",
    processing: r.processing,
    format: r.format,
    method: r.host === "r2" ? "upload" : "link",
    source: toSource(r.source)!,
    character: toCharacter(r),
    extras: JSON.parse(r.extras),
    youtube: r.youtube ? JSON.parse(r.youtube) : null,
    origin: r.origin ? JSON.parse(r.origin) : null,
    season: r.season ?? "",
    audio: r.audio,
    quality: r.quality,
    fps: r.fps,
    clipCount: r.clips,
    description: r.description,
    credit: r.credit,
    thumb: r.thumb ?? "",
    preview: r.preview,
    seconds: r.seconds,
    link: r.link ?? "",
    linkGb: r.host === "r2" ? 0 : (r.size ?? 0) / 1e9,
    size: r.size ?? 0,
    allowDuplicate: r.duplicateOk === 1,
    duplicateNote: r.duplicateNote ?? "",
  };
}

export async function getKitEdit(actor: Actor, id: number): Promise<KitEdit | null> {
  const db = await getDb();
  const r = await db
    .prepare(
      `SELECT ${EDIT_COLUMNS}, x.kind, x.title, x.artist, x.group_id AS groupId, x.topic_id AS topicId, x.transparent, x.level, x.duration_seconds AS seconds, x.image_url AS image, x.credit
       FROM resources x ${EDIT_JOINS}`,
    )
    .bind(id)
    .first<EditRow & { kind: KitKind; title: string; artist: string | null; groupId: string | null; topicId: string | null; transparent: number; level: TutorialLevel | null; seconds: number | null; image: string | null; credit: string }>();
  if (!r || !r.byId || !canEdit(actor, r)) return null;
  const { ref, version, status, reason } = { ref: `kit-${id}`, version: r.version, status: r.status, reason: r.reason };
  return {
    ...{ ref, id, version, status, reason },
    kind: r.kind,
    title: r.title,
    artist: r.artist ?? "",
    groupId: r.groupId,
    topicId: r.topicId,
    transparent: r.transparent === 1,
    level: r.level,
    seconds: r.seconds,
    image: r.image,
    credit: r.credit,
    source: toSource(r.source),
    character: toCharacter(r),
    allowDuplicate: r.duplicateOk === 1,
    duplicateNote: r.duplicateNote ?? "",
  };
}
