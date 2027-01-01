import "server-only";
import type { Actor } from "@/lib/guard";
import { isClipThumb, isPreview } from "@/lib/media";
import { youtubeId } from "@/lib/kit-rules";
import {
  belowMinimum,
  canBeFromYoutube,
  castName,
  fpsOptions,
  isOneOf,
  kindName,
  linkHost,
  MAX_CLIPS,
  MAX_LINK_GB,
  minimumClips,
  shortIntros,
  ORIGIN_MAX,
  originLink,
  originProblem,
  PACK_TITLE_MAX,
  processings,
  qualities,
  scenepackTypes,
  seasonKey,
  type DuplicatePack,
  type PackStatus,
  type DuplicateQuery,
  type Origin,
  type PackInput,
  type YoutubeCredit,
} from "@/lib/pack-rules";
import { can, isOwner } from "@/lib/permissions";
import { UNUSED } from "@/lib/upload-core";
import { formatAgo } from "@/lib/utils";
import { getDb } from "../d1";
import { parseDbTime } from "../types";
import { auditAfterChange } from "./audit";
import { imageUrl, invalid, isUnique, text } from "./clean";
import { addCharacter, changed, changeStamp, chosenCharacter, chosenExtras, forbidden, mustEdit, publishesDirect, purge, readyFiles, saveExtras, seconds, uploadSource, whole } from "./upload-common";
import { readYoutube } from "./youtube";

// Pack upload form: duplicate check aur save. Title / character / files wala hissa: upload-common.ts

/* ---------------- Duplicate check ---------------- */

/**
 * Client ka rule (14 Dec): source + character + scenepack type + season / episode same = duplicate. Quality alag ho
 * tab bhi. Clip packs pe yeh rule nahi, par wahi Mega / Drive link dobara daalna dono ke liye duplicate hai.
 * uploaded_by NULL = demo packs, woh asli uploads ko na rokein.
 * ?1 source, ?2 character id, ?3 character naam, ?4 scenepack type (clip pack = NULL), ?5 custom naam, ?6 season key, ?7 link,
 * ?8 khud ki id (edit karte waqt pack apna hi duplicate na lage)
 */
const DUPLICATE = `p.id <> ?8 AND p.uploaded_by IS NOT NULL AND p.deleted_at IS NULL AND p.status IN ('pending', 'published', 'hidden') AND p.source_id = ?1
  AND (p.character_id = ?2 OR lower(p.new_character) = lower(?3) OR p.character_id IN (SELECT id FROM characters WHERE source_id = ?1 AND lower(name) = lower(?3)))
  AND ((p.scenepack_type = ?4 AND lower(coalesce(p.scenepack_custom, '')) = lower(?5) AND p.season_key = ?6) OR p.external_url = ?7)`;

type Match = { sourceId: number; characterId: number | null; name: string; scenepackType: string | null; customType: string; seasonKey: string; link: string | null };
const matchParams = (m: Match) => [m.sourceId, m.characterId, m.name, m.scenepackType, m.customType, m.seasonKey, m.link] as const;

async function duplicates(db: D1Database, m: Match, self = 0): Promise<DuplicatePack[]> {
  const { results } = await db
    .prepare(
      `SELECT p.id, p.status, p.quality, p.fps, p.season_label AS season, p.size_bytes AS size, p.thumb_url AS thumb, p.credit, p.created_at AS createdAt
       FROM packs p WHERE ${DUPLICATE} ORDER BY p.id DESC LIMIT 5`,
    )
    .bind(...matchParams(m), self)
    .all<Omit<DuplicatePack, "when"> & { createdAt: string }>();
  return results.map(({ createdAt, ...p }) => ({ ...p, when: formatAgo(Date.now() - parseDbTime(createdAt).getTime()) }));
}

/** Form bharte waqt hi batane ke liye, badi file upload karne se pehle */
export async function findDuplicates(actor: Actor, raw: DuplicateQuery): Promise<DuplicatePack[]> {
  const db = await getDb();
  const s = await uploadSource(db, actor, "pack", raw?.sourceId);
  const scenepack = raw.type === "scenepack";
  const match: Match = {
    sourceId: s.id,
    characterId: Number(raw.characterId) || null,
    name: String(raw.newCharacter ?? "").trim().slice(0, 80),
    scenepackType: scenepack ? String(raw.scenepackType) : null,
    customType: scenepack && raw.scenepackType === "custom" ? text(raw.customType, "The type name", 32, false) : "",
    seasonKey: seasonKey(String(raw.season ?? "").slice(0, 24)),
    link: String(raw.link ?? "").trim() || null,
  };
  return duplicates(db, match, Number(raw.packId) || 0);
}

/* ---------------- Save ---------------- */

/** Edit ke waqt pack ki abhi wali files: form "wahi file rehne do" bole toh size / length yahin se */
type Current = { id: number; host: string; type: string; format: string | null; fileKey: string | null; size: number; seconds: number | null; clips: number; link: string | null; youtube: string | null };

/**
 * Form ki har value jaanch ke saaf. Naya pack aur edit dono isi se, taaki rules ek hi jagah rahein.
 * Size aur crc32 hamesha server ke record se, browser ki baat pe nahi.
 */
async function cleanPack(db: D1Database, actor: Actor, raw: PackInput, current: Current | null) {
  const owner = isOwner(actor);
  const s = await uploadSource(db, actor, "pack", raw?.sourceId);

  // ---- Kaunsa pack
  const scenepack = raw.type === "scenepack";
  const clippack = raw.type === "clippack";
  if (!scenepack && !clippack && raw.type !== "intro") throw invalid("Choose what you are uploading.");
  const scenepackType = scenepack ? raw.scenepackType : null;
  if (scenepack && !isOneOf(scenepackTypes, scenepackType)) throw invalid("Choose the scenepack type.");
  const customType = scenepackType === "custom" ? text(raw.customType, "The type name", 32) : null;
  const processing = scenepack ? null : raw.processing;
  if (!scenepack && !isOneOf(processings, processing)) throw invalid("Choose the processing.");
  // Intro: null = ek hi intro, warna clip pack ki tarah kai (client, 31 Dec)
  const format = scenepack ? null : (raw.format ?? null);
  if (!(format === "combined" || format === "separate" || (format === null && !clippack))) throw invalid(`Choose how the ${clippack ? "clips" : "intros"} are delivered.`);
  const separate = format === "separate";

  // ---- Details
  if (!qualities.includes(raw.quality)) throw invalid("Choose the resolution.");
  if (!fpsOptions(processing).includes(raw.fps)) throw invalid("Choose the fps.");
  const audio = s.categoryId === "anime" ? raw.audio : null;
  if (audio !== null && audio !== "sub" && audio !== "dub") throw invalid("Check the audio.");
  const season = text(raw.season, "The season", 24, false);
  const description = text(raw.description, "The description", 400, false);
  const credit = owner ? text(raw.credit, "The credit", 40) : actor.credit;
  const title = text(raw.title, "The pack title", PACK_TITLE_MAX, false) || null;
  // Thumbnail zaroori nahi (client, 27 Dec): na ho toh title ka backdrop dikhta hai
  const thumb = raw.thumb ? imageUrl(raw.thumb) : null;

  if (raw.preview && !isPreview(raw.preview)) throw invalid("The preview video couldn't be used.");
  const preview = raw.preview || null;

  const character = await chosenCharacter(db, s.id, raw.characterId, raw.newCharacter, raw.newCharacterImage);
  const extras = await chosenExtras(db, s.id, character, raw.extras);

  // ---- Files ya link
  let host: "r2" | "mega" | "drive" = "r2";
  let link: string | null = null;
  let size: number;
  let length: number | null;
  // Link ke separate clips hum nahi gin sakte, isliye ginti wahan bhi likhni padti hai
  let clips = !format || (separate && raw.method !== "link") ? 0 : whole(raw.clipCount, clippack ? "clip count" : "number of intros", 1, 9999);
  let fileKey: string | null = null;
  let clipRows: { uploadId: string; seconds: number | null; thumb: string | null; preview: string | null }[] = [];
  const noun = clippack ? "clip" : "intro";
  if (raw.method === "link") {
    link = text(raw.link, "The link", 500);
    const h = linkHost(link);
    if (!h) throw invalid("Use a Mega or Google Drive link.");
    host = h;
    size = Math.round(Number(raw.linkGb) * 1e9);
    if (!(size > 0 && size <= MAX_LINK_GB * 1e9)) throw invalid("Check the size: is it MB or GB?");
    // Alag-alag clips ki kul length aksar pata nahi hoti
    length = separate && raw.seconds === null ? null : seconds(raw.seconds, "length");
  } else if (current && raw.edit?.keepFiles) {
    if (current.host !== "r2" || separate !== (current.format === "separate") || (!separate && !current.fileKey)) throw invalid("Add the new files.");
    ({ size, fileKey } = current);
    length = current.seconds;
    if (separate) clips = current.clips;
  } else if (separate) {
    if (!Array.isArray(raw.clips) || !raw.clips.length) throw invalid(`Add the ${noun} files.`);
    if (raw.clips.length > MAX_CLIPS) throw invalid(`A pack can have up to ${MAX_CLIPS} ${noun}s.`);
    clipRows = raw.clips.map((c) => {
      if (typeof c?.thumb === "string" && !isClipThumb(c.thumb)) throw invalid("A clip image couldn't be used.");
      if (typeof c?.preview === "string" && !isPreview(c.preview)) throw invalid("A clip preview couldn't be used.");
      return { uploadId: String(c?.uploadId), thumb: c.thumb || null, preview: c.preview || null, seconds: c.seconds === null ? null : seconds(c.seconds, "clip lengths") };
    });
    if (new Set(clipRows.map((c) => c.uploadId)).size !== clipRows.length) throw invalid(`The same ${noun} is in the list twice.`);
    const files = await readyFiles(db, actor, "clip", clipRows.map((c) => c.uploadId));
    size = files.reduce((n, f) => n + f.size, 0);
    clips = clipRows.length;
    // Wahi clip alag naam se 10 baar: ginti ek hi
    const different = new Set(files.map((f) => `${f.crc32}:${f.size}`)).size;
    const least = minimumClips(raw.type);
    if (!current && different < clips && different < least) throw invalid(`Add at least ${least} different ${noun}s. Some of these files are the same.`);
    const tooShort = clippack ? null : shortIntros(clipRows.map((c, i) => ({ name: `Intro ${i + 1}`, seconds: c.seconds })));
    if (tooShort) throw invalid(tooShort);
    // Ek bhi clip ki length na pata ho toh kul length galat hoti, isliye khaali
    length = clipRows.every((c) => c.seconds !== null) ? clipRows.reduce((n, c) => n + c.seconds!, 0) : null;
  } else {
    const [file] = await readyFiles(db, actor, "pack-video", [String(raw.uploadId)]);
    fileKey = file.key;
    size = file.size;
    length = seconds(raw.seconds, "length");
  }

  // ---- YouTube ka credit: naam aur channel khud YouTube se poochho, browser ki baat pe nahi
  let youtube: YoutubeCredit | null = null;
  if (raw.youtube) {
    if (!canBeFromYoutube({ type: raw.type, format }) || raw.method !== "upload") throw invalid("A YouTube video can only be used for a ScenePack or a combined Clip Pack.");
    const old = current?.youtube ? (JSON.parse(current.youtube) as YoutubeCredit) : null;
    // Wahi video: likha hua credit rehne do (video baad mein delete ho gayi ho toh bhi pack badla ja sake)
    if (old && old.id === youtubeId(String(raw.youtube.link))) youtube = old;
    else {
      if (raw.youtube.rights !== true) throw invalid("Confirm that you are allowed to use this video.");
      youtube = await readYoutube(raw.youtube.link);
    }
  }

  // ---- Kisi aur ka content (client, 30 Dec): asli creator ka credit. YouTube Clipper mein channel hi credit hai
  let origin: Origin | null = null;
  if (raw.origin && !youtube) {
    const problem = originProblem({ ...raw.origin, creator: String(raw.origin.creator ?? ""), link: String(raw.origin.link ?? "") });
    if (problem) throw invalid(`${problem}.`);
    const platform = raw.origin.platform!;
    origin = { platform, creator: text(raw.origin.creator, "The original creator", ORIGIN_MAX), link: originLink(platform, text(raw.origin.link, "The link to the original", 500, false)) };
  }

  // ---- Client ke minimums. Purane packs waise hi rehte hain: edit mein sirf tab jab files / numbers badle hon
  // YouTube wala pack aam pack ban gaya: uska minimum alag hai, wahi file bhi dobara dekho (warna 20 second wala ScenePack aam upload ban jaata)
  const same = current !== null && current.type === raw.type && !(current.youtube && !youtube) && (raw.edit?.keepFiles || (link !== null && link === current.link && length === current.seconds && clips === current.clips));
  const short = same ? null : belowMinimum({ type: raw.type, format, seconds: length, clips, youtube: youtube !== null });
  if (short) throw invalid(short);
  // Length / ginti hum khud nahi dekh sakte: seedha publish wale creator ka bhi owner dekhega (client §31)
  const unverified = link !== null || (!separate && raw.typedLength === true) || (!clippack && clipRows.some((c) => c.seconds === null));

  // ---- Duplicate
  const match: Match = {
    sourceId: s.id,
    characterId: character.id,
    name: character.name,
    scenepackType,
    customType: customType ?? "",
    seasonKey: seasonKey(season),
    link,
  };
  const note = text(raw.duplicateNote, "The reason", 300, false);
  const exception = owner ? raw.allowDuplicate === true : note.length > 0;
  const isDuplicate = (await duplicates(db, match, current?.id)).length > 0;
  if (isDuplicate && !exception) throw already();

  return {
    ...{ owner, title, unverified, youtube, origin, s, character, extras, preview, match, separate, clipRows, isDuplicate, note, processing, format, season, audio, length, clips, size, credit, description, host, fileKey, thumb },
    label: `${castName([character, ...extras].map((c) => c.name))}, ${s.title}`,
    kind: kindName({ type: raw.type, scenepackType, customType, processing }),
  };
}
const youtubeParams = (y: YoutubeCredit | null) => [y?.id ?? null, y?.title ?? null, y?.channel ?? null, y?.channelUrl ?? null] as const;
const originParams = (o: Origin | null) => [o?.platform ?? null, o?.creator ?? null, o?.link ?? null] as const;
const already = () => invalid("This pack is already on L4. Check the box about the duplicate.");

/** Separate clips ki rows. Size aur crc32 uploads se; kram = clip number. `stamp`: edit mein, sirf jab pack sach mein badla ho */
const insertClips = (db: D1Database, packId: number, rows: { uploadId: string }[], stamp: string | null) =>
  db
    .prepare(
      `INSERT INTO pack_clips (pack_id, number, name, file_key, size_bytes, crc32, duration_seconds, thumb_url, preview_url)
       SELECT ?1, j.key + 1, u.name, u.file_key, u.size_bytes, u.crc32, json_extract(j.value, '$.seconds'), json_extract(j.value, '$.thumb'), json_extract(j.value, '$.preview')
       FROM json_each(?2) AS j JOIN uploads u ON u.id = json_extract(j.value, '$.uploadId')
       WHERE u.status = 'ready' AND EXISTS (SELECT 1 FROM packs WHERE id = ?1 AND (?3 IS NULL OR updated_at = ?3))`,
    )
    .bind(packId, JSON.stringify(rows), stamp);

/**
 * Naya pack. Owner aur "Publish without approval" wale creators ka seedha publish, baaki "pending". Bharosemand creator ka bhi
 * owner ke paas jaata hai jab: title naya ho (owner ne approve nahi kiya), duplicate ho, ya length / ginti hum check na kar sakein.
 */
export async function createPack(actor: Actor, raw: PackInput): Promise<{ id: number; status: "published" | "pending" }> {
  if (raw?.bulk && !can(actor, "upload.bulk")) throw forbidden("You don't have permission to upload in bulk. Add one pack at a time.");
  const db = await getDb();
  const p = await cleanPack(db, actor, raw, null);
  const { owner, s, character, clipRows, isDuplicate } = p;
  const status = owner || (!isDuplicate && !p.unverified && s.published === 1 && (await publishesDirect(db, actor))) ? "published" : "pending";
  const insert = async () => {
    // last_ids: hamesha ke liye delete ho chuke pack ka number naye ko nahi milta (0036)
    const last = await db.prepare("SELECT max(coalesce((SELECT max(id) FROM packs), 0), coalesce((SELECT id FROM last_ids WHERE item_kind = 'pack'), 0)) AS id").first<{ id: number }>();
    const id = (last?.id ?? 0) + 1;
    const results = await db.batch([
      addCharacter(db, s.id, character, status === "published"),
      // Duplicate + file ki aakhri jaanch usi INSERT ke andar: do log ek saath save karein tab bhi ek hi jaaye
      db
        .prepare(
          `INSERT INTO packs (id, source_id, character_id, new_character, new_character_image, type, scenepack_type, scenepack_custom, processing, format, quality, fps,
                              season_label, season_key, audio, duration_seconds, clips, size_bytes, credit, description, host, file_key, external_url,
                              thumb_url, status, duplicate_ok, duplicate_note, uploaded_by, published_at, title, preview_url,
                              youtube_id, youtube_title, youtube_channel, youtube_channel_url, origin_platform, origin_creator, origin_link)
           SELECT ?8, ?1, coalesce(?2, CASE WHEN ?9 = 'published' THEN (SELECT id FROM characters WHERE source_id = ?1 AND slug = ?10) END),
                  CASE WHEN ?2 IS NULL AND ?9 <> 'published' THEN ?3 END, CASE WHEN ?2 IS NULL AND ?9 <> 'published' THEN ?30 END,
                  ?11, ?4, nullif(?5, ''), ?12, ?13, ?14, ?15, nullif(?16, ''), ?6, ?17, ?18, ?19, ?20, ?21, ?22, ?23, ?24, ?7,
                  ?25, ?9, ?26, ?27, ?28, CASE WHEN ?9 = 'published' THEN CURRENT_TIMESTAMP END, ?31, ?32, ?33, ?34, ?35, ?36, ?37, ?38, ?39
           WHERE (?29 = 1 OR NOT EXISTS (SELECT 1 FROM packs p WHERE ${DUPLICATE}))
             AND (?24 IS NULL OR EXISTS (SELECT 1 FROM uploads WHERE file_key = ?24 AND status = 'ready'))`,
        )
        .bind(
          ...matchParams(p.match),
          id, status, character.slug, raw.type, p.processing, p.format, raw.quality, raw.fps, p.season, p.audio,
          p.length === null ? null : Math.max(1, Math.round(p.length)), p.clips, p.size, p.credit, p.description, p.host, p.fileKey, p.thumb,
          owner && isDuplicate ? 1 : 0, !owner && isDuplicate ? p.note : null, actor.id, isDuplicate ? 1 : 0, character.image, p.title, p.preview,
          ...youtubeParams(p.youtube),
          ...originParams(p.origin),
        ),
      auditAfterChange(db, actor, {
        action: "pack.create",
        targetType: "pack",
        targetId: String(id),
        targetLabel: p.label,
        details: { status, kind: p.kind, duplicate: isDuplicate, ...(p.youtube && { youtube: p.youtube.id }), ...(p.origin && { origin: p.origin.platform }) },
      }),
      ...(clipRows.length ? [insertClips(db, id, clipRows, null)] : []),
      ...saveExtras(db, id, s.id, p.extras, status === "published", null),
    ]);
    if (!results[1].meta.changes) throw already();
    if (clipRows.length && results[3].meta.changes !== clipRows.length) {
      // Beech mein kisi ne doosre tab se clip hata di: adhoora pack nahi rakhna
      await db.prepare("DELETE FROM packs WHERE id = ?1").bind(id).run();
      throw invalid("A clip was removed while saving. Check the list and try again.");
    }
    return id;
  };

  for (let tries = 0; ; tries++) {
    try {
      return { id: await insert(), status };
    } catch (e) {
      if (isUnique(e, "packs.id") && tries < 4) continue; // usi pal kisi aur ka pack save hua: agla number lo
      if (isUnique(e, "packs.file_key") || isUnique(e, "pack_clips.file_key")) throw invalid("These files are already saved in a pack.");
      throw e;
    }
  }
}

/**
 * Maujooda pack badlo. Creator sirf apna, aur sirf jab tak approve nahi hua; save karte hi wapas approval mein.
 * Owner koi bhi, status waisa hi rehta hai. Files: ya wahi, ya poori nayi (purani tab delete ho jaati hain).
 * `quick` (sirf server se, db/queries/quick-edit.ts): files wahi, isliye uploader apna live pack bhi.
 */
export async function updatePack(actor: Actor, raw: PackInput, quick = false): Promise<{ id: number; status: PackStatus }> {
  const db = await getDb();
  const id = Number(raw?.edit?.id) || 0;
  const cur = await db
    .prepare(
      `SELECT id, host, type, format, external_url AS link, file_key AS fileKey, size_bytes AS size, duration_seconds AS seconds, clips, status, uploaded_by AS byId, updated_at AS version,
              CASE WHEN youtube_id IS NOT NULL THEN json_object('id', youtube_id, 'title', youtube_title, 'channel', youtube_channel, 'channelUrl', youtube_channel_url) END AS youtube
       FROM packs WHERE id = ?1 AND deleted_at IS NULL`,
    )
    .bind(id)
    .first<Current & { status: PackStatus; byId: string | null; version: string }>();
  mustEdit(actor, cur, raw.edit?.version, quick);
  const p = await cleanPack(db, actor, raw, cur);
  // Waiting / rejected tha aur creator seedha publish kar sakta hai: theek karke save = live
  // Live pack ki length / link owner dekh chuka hai, aur quick mein woh badle nahi
  const checked = !p.unverified || (quick && cur.status === "published");
  const direct = !p.owner && !p.isDuplicate && checked && p.s.published === 1 && (await publishesDirect(db, actor));
  const status = p.owner ? cur.status : direct ? "published" : "pending";
  const live = status === "published" || status === "hidden";
  const stamp = changeStamp();
  const newFiles = p.clipRows.length > 0;
  const { results: old } = await db.prepare("SELECT file_key AS key FROM pack_clips WHERE pack_id = ?1").bind(id).all<{ key: string }>();
  const before = [...old.map((c) => c.key), ...(cur.fileKey ? [cur.fileKey] : [])];
  const replaced = !raw.edit!.keepFiles || raw.method === "link";

  let results: D1Result[];
  try {
    results = await db.batch([
      addCharacter(db, p.s.id, p.character, live),
      db
        .prepare(
          `UPDATE packs SET source_id = ?1,
             character_id = coalesce(?2, CASE WHEN ?9 = 1 THEN (SELECT id FROM characters WHERE source_id = ?1 AND slug = ?10) END),
             new_character = CASE WHEN ?2 IS NULL AND ?9 = 0 THEN ?3 END, new_character_image = CASE WHEN ?2 IS NULL AND ?9 = 0 THEN ?34 END,
             type = ?11, scenepack_type = ?4, scenepack_custom = nullif(?5, ''), processing = ?12, format = ?13, quality = ?14, fps = ?15,
             season_label = nullif(?16, ''), season_key = ?6, audio = ?17, duration_seconds = ?18, clips = ?19, size_bytes = ?20, credit = ?21,
             description = ?22, host = ?23, file_key = ?24, external_url = ?7, thumb_url = ?25, status = ?26, published_at = CASE WHEN ?26 = 'published' THEN coalesce(published_at, CURRENT_TIMESTAMP) ELSE published_at END, duplicate_ok = ?27, duplicate_note = ?28,
             updated_at = ?29, title = ?35, preview_url = ?36,
             youtube_id = ?37, youtube_title = ?38, youtube_channel = ?39, youtube_channel_url = ?40,
             origin_platform = ?41, origin_creator = ?42, origin_link = ?43
           WHERE id = ?8 AND updated_at = ?30 AND status = ?31 AND deleted_at IS NULL
             AND (?32 = 1 OR NOT EXISTS (SELECT 1 FROM packs p WHERE ${DUPLICATE}))
             AND (?24 IS NULL OR EXISTS (SELECT 1 FROM uploads WHERE file_key = ?24 AND status = 'ready'))
             AND (SELECT count(*) FROM uploads WHERE status = 'ready' AND id IN (SELECT json_extract(value, '$.uploadId') FROM json_each(?33))) = json_array_length(?33)`,
        )
        .bind(
          ...matchParams(p.match),
          id, live ? 1 : 0, p.character.slug, raw.type, p.processing, p.format, raw.quality, raw.fps, p.season, p.audio,
          p.length === null ? null : Math.max(1, Math.round(p.length)), p.clips, p.size, p.credit, p.description, p.host, p.fileKey, p.thumb, status,
          p.owner && p.isDuplicate ? 1 : 0, !p.owner && p.isDuplicate ? p.note : null, stamp, cur.version, cur.status, p.isDuplicate ? 1 : 0, JSON.stringify(p.clipRows), p.character.image, p.title, p.preview,
          ...youtubeParams(p.youtube),
          ...originParams(p.origin),
        ),
      auditAfterChange(db, actor, { action: "upload.edit", targetType: "pack", targetId: String(id), targetLabel: p.label, details: { again: cur.status === "rejected" && !p.owner, files: replaced && !quick } }),
      // Neeche ke sab kaam tabhi jab upar wala badlav hua ho (updated_at = hamara stamp)
      ...(replaced || !p.separate ? [db.prepare("DELETE FROM pack_clips WHERE pack_id = ?1 AND EXISTS (SELECT 1 FROM packs WHERE id = ?1 AND updated_at = ?2)").bind(id, stamp)] : []),
      ...(newFiles ? [insertClips(db, id, p.clipRows, stamp)] : []),
      ...saveExtras(db, id, p.s.id, p.extras, live, stamp),
      db.prepare(`UPDATE uploads AS u SET status = 'deleting' WHERE file_key IN (SELECT value FROM json_each(?1)) AND ${UNUSED}`).bind(JSON.stringify(before)),
    ]);
  } catch (e) {
    if (isUnique(e, "packs.file_key") || isUnique(e, "pack_clips.file_key")) throw invalid("These files are already saved in a pack.");
    throw e;
  }
  if (!results[1].meta.changes) throw changed();
  if (results.at(-1)!.meta.changes) await purge();
  return { id, status };
}

/** Overview: asli uploads (demo nahi), packs + kit, aur kitne approval ka wait kar rahe hain */
export async function uploadTotals() {
  const db = await getDb();
  const r = await db
    .prepare(`SELECT count(*) AS total, count(CASE WHEN status = 'pending' THEN 1 END) AS pending FROM (
         SELECT status FROM packs WHERE uploaded_by IS NOT NULL AND deleted_at IS NULL
         UNION ALL SELECT status FROM resources WHERE uploaded_by IS NOT NULL AND deleted_at IS NULL)`)
    .first<{ total: number; pending: number }>();
  return r ?? { total: 0, pending: 0 };
}
