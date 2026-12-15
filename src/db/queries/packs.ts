import "server-only";
import { ActionError, type Actor } from "@/lib/guard";
import { isClipThumb } from "@/lib/media";
import {
  fpsOptions,
  isOneOf,
  kindName,
  linkHost,
  MAX_CLIPS,
  processings,
  qualities,
  scenepackTypes,
  seasonKey,
  type DuplicatePack,
  type DuplicateQuery,
  type PackInput,
  type SourceMatches,
  type UploadCharacter,
  type UploadSource,
} from "@/lib/pack-rules";
import { can, canUploadAnyPack, canUploadPack, isOwner, packPermissions } from "@/lib/permissions";
import { UNUSED } from "@/lib/upload-core";
import { formatAgo, slugify } from "@/lib/utils";
import { getDb } from "../d1";
import { parseDbTime } from "../types";
import { auditAfterChange } from "./audit";
import { imageUrl, invalid, isUnique, text } from "./clean";

// Pack upload form: title / character dhoondhna, duplicate check, save.

const forbidden = (message: string) => new ActionError("forbidden", message);
const allowedCategories = (actor: Actor) =>
  JSON.stringify(
    Object.keys(packPermissions)
      .map((p) => p.slice("upload.pack.".length))
      .filter((c) => canUploadPack(actor, c)),
  );
/** Hidden titles sirf unhe jo titles sambhalte hain */
const seesHidden = (actor: Actor) => (can(actor, "content.manage") ? 1 : 0);

/* ---------------- Form ke pickers ---------------- */

const sourceColumns = `s.id, s.title, s.year, s.poster_url AS poster, s.category_id AS categoryId, c.plural AS category, c.people, s.published`;
type SourceRow = Omit<UploadSource, "people" | "published"> & { people: number; published: number };

/** Title ya uske character ke naam se. Naam title ki shuruaat mein ho toh pehle. */
export async function searchUploadSources(actor: Actor, rawQ: unknown): Promise<SourceMatches> {
  if (!canUploadAnyPack(actor)) throw forbidden("You don't have permission to upload packs.");
  const q = String(rawQ ?? "").trim().slice(0, 80);
  const db = await getDb();
  const allowed = allowedCategories(actor);
  const match = `(?1 = '' OR instr(lower(s.title), lower(?1)) > 0
    OR EXISTS (SELECT 1 FROM characters ch WHERE ch.source_id = s.id AND instr(lower(ch.name), lower(?1)) > 0))`;
  const { results } = await db
    .prepare(
      `SELECT ${sourceColumns} FROM sources s JOIN categories c ON c.id = s.category_id
       WHERE s.category_id IN (SELECT value FROM json_each(?2)) AND (s.published = 1 OR ?3 = 1) AND ${match}
       ORDER BY CASE WHEN ?1 = '' THEN 0 ELSE coalesce(nullif(instr(lower(s.title), lower(?1)), 0), 999) END, s.created_at DESC, s.title COLLATE NOCASE
       LIMIT 8`,
    )
    .bind(q, allowed, seesHidden(actor))
    .all<SourceRow>();
  const items = results.map((s) => ({ ...s, people: s.people === 1, published: s.published === 1 }));
  if (items.length || !q) return { items, blocked: null };
  const blocked = await db
    .prepare(
      `SELECT s.title, c.plural AS category FROM sources s JOIN categories c ON c.id = s.category_id
       WHERE s.published = 1 AND instr(lower(s.title), lower(?1)) > 0 LIMIT 1`,
    )
    .bind(q)
    .first<{ title: string; category: string }>();
  return { items, blocked };
}

/** Title jismein yeh banda pack daal sakta hai, warna error */
async function uploadSource(db: D1Database, actor: Actor, id: unknown) {
  const s = await db
    .prepare(`SELECT ${sourceColumns}, s.slug FROM sources s JOIN categories c ON c.id = s.category_id WHERE s.id = ?1 AND (s.published = 1 OR ?2 = 1)`)
    .bind(Number(id) || 0, seesHidden(actor))
    .first<SourceRow & { slug: string }>();
  if (!s) throw invalid("This title was removed. Pick another one.");
  if (!canUploadPack(actor, s.categoryId)) throw forbidden(`You don't have permission to upload packs in ${s.category}.`);
  return s;
}

export async function uploadCharacters(actor: Actor, sourceId: unknown): Promise<UploadCharacter[]> {
  const db = await getDb();
  const s = await uploadSource(db, actor, sourceId);
  const { results } = await db
    .prepare("SELECT id, name, image_url AS image FROM characters WHERE source_id = ?1 ORDER BY sort_order, id")
    .bind(s.id)
    .all<UploadCharacter>();
  return results;
}

/* ---------------- Duplicate check ---------------- */

/**
 * Client ka rule (14 Dec): source + character + scenepack type + season / episode same = duplicate. Quality alag ho
 * tab bhi. Clip packs pe yeh rule nahi, par wahi Mega / Drive link dobara daalna dono ke liye duplicate hai.
 * uploaded_by NULL = demo packs, woh asli uploads ko na rokein.
 * ?1 source, ?2 character id, ?3 character naam, ?4 scenepack type (clip pack = NULL), ?5 custom naam, ?6 season key, ?7 link
 */
const DUPLICATE = `p.uploaded_by IS NOT NULL AND p.deleted_at IS NULL AND p.status IN ('pending', 'published', 'hidden') AND p.source_id = ?1
  AND (p.character_id = ?2 OR lower(p.new_character) = lower(?3) OR p.character_id IN (SELECT id FROM characters WHERE source_id = ?1 AND lower(name) = lower(?3)))
  AND ((p.scenepack_type = ?4 AND lower(coalesce(p.scenepack_custom, '')) = lower(?5) AND p.season_key = ?6) OR p.external_url = ?7)`;

type Match = { sourceId: number; characterId: number | null; name: string; scenepackType: string | null; customType: string; seasonKey: string; link: string | null };
const matchParams = (m: Match) => [m.sourceId, m.characterId, m.name, m.scenepackType, m.customType, m.seasonKey, m.link] as const;

async function duplicates(db: D1Database, m: Match): Promise<DuplicatePack[]> {
  const { results } = await db
    .prepare(
      `SELECT p.id, p.status, p.quality, p.fps, p.season_label AS season, p.size_bytes AS size, p.thumb_url AS thumb, p.credit, p.created_at AS createdAt
       FROM packs p WHERE ${DUPLICATE} ORDER BY p.id DESC LIMIT 5`,
    )
    .bind(...matchParams(m))
    .all<Omit<DuplicatePack, "when"> & { createdAt: string }>();
  return results.map(({ createdAt, ...p }) => ({ ...p, when: formatAgo(Date.now() - parseDbTime(createdAt).getTime()) }));
}

/** Form bharte waqt hi batane ke liye, badi file upload karne se pehle */
export async function findDuplicates(actor: Actor, raw: DuplicateQuery): Promise<DuplicatePack[]> {
  const db = await getDb();
  const s = await uploadSource(db, actor, raw?.sourceId);
  const scenepack = raw.type === "scenepack";
  return duplicates(db, {
    sourceId: s.id,
    characterId: Number(raw.characterId) || null,
    name: String(raw.newCharacter ?? "").trim().slice(0, 80),
    scenepackType: scenepack ? String(raw.scenepackType) : null,
    customType: scenepack && raw.scenepackType === "custom" ? text(raw.customType, "The type name", 32, false) : "",
    seasonKey: seasonKey(String(raw.season ?? "").slice(0, 24)),
    link: String(raw.link ?? "").trim() || null,
  });
}

/* ---------------- Save ---------------- */

type ReadyFile = { id: string; key: string; size: number; crc32: number | null };

/** Apni, poori upload hui, aur abhi tak kahin na lagi files. Order wahi jo maanga. */
async function readyFiles(db: D1Database, actor: Actor, kind: "pack-video" | "clip", ids: string[]): Promise<ReadyFile[]> {
  const { results } = await db
    .prepare(
      `SELECT id, file_key AS key, size_bytes AS size, crc32 FROM uploads AS u
       WHERE user_id = ?1 AND kind = ?2 AND status = 'ready' AND id IN (SELECT value FROM json_each(?3)) AND ${UNUSED}`,
    )
    .bind(actor.id, kind, JSON.stringify(ids))
    .all<ReadyFile>();
  const found = new Map(results.map((f) => [f.id, f]));
  return ids.map((id) => {
    const f = found.get(id);
    if (!f || (kind === "clip" && f.crc32 === null))
      throw invalid("A file is missing on the server or is already in another pack. Remove it from the list and add it again.");
    return f;
  });
}

const whole = (v: unknown, name: string, min: number, max: number) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw invalid(`Check the ${name}.`);
  return n;
};
const DAY = 86_400;
const seconds = (v: unknown, name: string) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0 || n > DAY) throw invalid(`Check the ${name}.`);
  return n;
};

/**
 * Naya pack. Owner ka seedha publish hota hai, baaki sabka "pending" (final approval sirf owner, client 14 Dec).
 * Size aur crc32 hamesha server ke record se, browser ki baat pe nahi.
 */
export async function createPack(actor: Actor, raw: PackInput): Promise<{ id: number; status: "published" | "pending" }> {
  const db = await getDb();
  const owner = isOwner(actor);
  const s = await uploadSource(db, actor, raw?.sourceId);

  // ---- Kaunsa pack
  const scenepack = raw.type === "scenepack";
  if (!scenepack && raw.type !== "clippack") throw invalid("Choose scenepack or clip pack.");
  const scenepackType = scenepack ? raw.scenepackType : null;
  if (scenepack && !isOneOf(scenepackTypes, scenepackType)) throw invalid("Choose the scenepack type.");
  const customType = scenepackType === "custom" ? text(raw.customType, "The type name", 32) : null;
  const processing = scenepack ? null : raw.processing;
  if (!scenepack && !isOneOf(processings, processing)) throw invalid("Choose the processing.");
  const format = scenepack ? null : raw.format;
  if (!scenepack && format !== "combined" && format !== "separate") throw invalid("Choose how the clips are delivered.");
  const separate = format === "separate";

  // ---- Details
  if (!qualities.includes(raw.quality)) throw invalid("Choose the resolution.");
  if (!fpsOptions(processing).includes(raw.fps)) throw invalid("Choose the fps.");
  const audio = s.categoryId === "anime" ? raw.audio : null;
  if (audio !== null && audio !== "sub" && audio !== "dub") throw invalid("Check the audio.");
  const season = text(raw.season, "The season", 24, false);
  const description = text(raw.description, "The description", 400, false);
  const credit = owner ? text(raw.credit, "The credit", 40) : actor.name.slice(0, 40);
  const thumb = imageUrl(raw.thumb);
  if (!thumb) throw invalid("Add a thumbnail.");

  // ---- Character: list se, ya naya naam. Naya naam asal mein pehle se ho toh wahi lagao
  const name = raw.characterId === null ? text(raw.newCharacter, "The character", 80) : "";
  const slug = slugify(name) || `c-${crypto.randomUUID().slice(0, 8)}`;
  const character = await db
    .prepare("SELECT id, name FROM characters WHERE source_id = ?1 AND (id = ?2 OR (?3 <> '' AND (slug = ?4 OR lower(name) = lower(?3))))")
    .bind(s.id, Number(raw.characterId) || 0, name, slug)
    .first<{ id: number; name: string }>();
  if (!character && !name) throw invalid("This character was removed. Pick another one.");

  // ---- Files ya link
  let host: "r2" | "mega" | "drive" = "r2";
  let link: string | null = null;
  let size: number;
  let length: number | null;
  let clips = scenepack ? 0 : separate ? 0 : whole(raw.clipCount, "clip count", 1, 9999);
  let fileKey: string | null = null;
  let clipRows: { uploadId: string; seconds: number | null; thumb: string | null }[] = [];
  if (raw.method === "link") {
    if (separate) throw invalid("Separate clips have to be uploaded to L4.");
    link = text(raw.link, "The link", 500);
    const h = linkHost(link);
    if (!h) throw invalid("Use a Mega or Google Drive link.");
    host = h;
    size = Math.round(Number(raw.linkGb) * 1e9);
    if (!(size > 0 && size < 1e13)) throw invalid("Check the size.");
    length = seconds(raw.seconds, "length");
  } else if (separate) {
    if (!Array.isArray(raw.clips) || !raw.clips.length) throw invalid("Add the clip files.");
    if (raw.clips.length > MAX_CLIPS) throw invalid(`A pack can have up to ${MAX_CLIPS} clips.`);
    clipRows = raw.clips.map((c) => {
      if (typeof c?.thumb === "string" && !isClipThumb(c.thumb)) throw invalid("A clip image couldn't be used.");
      return { uploadId: String(c?.uploadId), thumb: c.thumb || null, seconds: c.seconds === null ? null : seconds(c.seconds, "clip lengths") };
    });
    if (new Set(clipRows.map((c) => c.uploadId)).size !== clipRows.length) throw invalid("The same clip is in the list twice.");
    size = (await readyFiles(db, actor, "clip", clipRows.map((c) => c.uploadId))).reduce((n, f) => n + f.size, 0);
    clips = clipRows.length;
    // Ek bhi clip ki length na pata ho toh kul length galat hoti, isliye khaali
    length = clipRows.every((c) => c.seconds !== null) ? clipRows.reduce((n, c) => n + c.seconds!, 0) : null;
  } else {
    const [file] = await readyFiles(db, actor, "pack-video", [String(raw.uploadId)]);
    fileKey = file.key;
    size = file.size;
    length = seconds(raw.seconds, "length");
  }

  // ---- Duplicate
  const match: Match = {
    sourceId: s.id,
    characterId: character?.id ?? null,
    name: character?.name ?? name,
    scenepackType,
    customType: customType ?? "",
    seasonKey: seasonKey(season),
    link,
  };
  const note = text(raw.duplicateNote, "The reason", 300, false);
  const exception = owner ? raw.allowDuplicate === true : note.length > 0;
  const isDuplicate = (await duplicates(db, match)).length > 0;
  const already = () => invalid("This pack is already on L4. Check the box about the duplicate.");
  if (isDuplicate && !exception) throw already();

  const status = owner ? "published" : "pending";
  const label = `${character?.name ?? name}, ${s.title}`;
  const insert = async () => {
    const last = await db.prepare("SELECT coalesce(max(id), 0) AS id FROM packs").first<{ id: number }>();
    const id = (last?.id ?? 0) + 1;
    const results = await db.batch([
      // Owner ka naya naam turant characters mein. Creator ka approve hone pe
      db
        .prepare(
          `INSERT INTO characters (source_id, slug, name, sort_order)
           SELECT ?1, ?2, ?3, (SELECT coalesce(max(sort_order), -1) + 1 FROM characters WHERE source_id = ?1) WHERE ?4 = 1
           ON CONFLICT (source_id, slug) DO NOTHING`,
        )
        .bind(s.id, slug, name, owner && !character ? 1 : 0),
      // Duplicate + file ki aakhri jaanch usi INSERT ke andar: do log ek saath save karein tab bhi ek hi jaaye
      db
        .prepare(
          `INSERT INTO packs (id, source_id, character_id, new_character, type, scenepack_type, scenepack_custom, processing, format, quality, fps,
                              season_label, season_key, audio, duration_seconds, clips, size_bytes, credit, description, host, file_key, external_url,
                              thumb_url, status, duplicate_ok, duplicate_note, uploaded_by, published_at)
           SELECT ?8, ?1, coalesce(?2, CASE WHEN ?9 = 'published' THEN (SELECT id FROM characters WHERE source_id = ?1 AND slug = ?10) END),
                  CASE WHEN ?2 IS NULL AND ?9 <> 'published' THEN ?3 END,
                  ?11, ?4, nullif(?5, ''), ?12, ?13, ?14, ?15, nullif(?16, ''), ?6, ?17, ?18, ?19, ?20, ?21, ?22, ?23, ?24, ?7,
                  ?25, ?9, ?26, ?27, ?28, CASE WHEN ?9 = 'published' THEN CURRENT_TIMESTAMP END
           WHERE (?29 = 1 OR NOT EXISTS (SELECT 1 FROM packs p WHERE ${DUPLICATE}))
             AND (?24 IS NULL OR EXISTS (SELECT 1 FROM uploads WHERE file_key = ?24 AND status = 'ready'))`,
        )
        .bind(
          ...matchParams(match),
          id, status, slug, raw.type, processing, format, raw.quality, raw.fps, season, audio,
          length === null ? null : Math.max(1, Math.round(length)), clips, size, credit, description, host, fileKey, thumb,
          owner && isDuplicate ? 1 : 0, !owner && isDuplicate ? note : null, actor.id, isDuplicate ? 1 : 0,
        ),
      auditAfterChange(db, actor, {
        action: "pack.create",
        targetType: "pack",
        targetId: String(id),
        targetLabel: label,
        details: { status, kind: kindName({ type: raw.type, scenepackType, customType, processing }), duplicate: isDuplicate },
      }),
      ...(separate
        ? [
            db
              .prepare(
                `INSERT INTO pack_clips (pack_id, number, name, file_key, size_bytes, crc32, duration_seconds, thumb_url)
                 SELECT ?1, j.key + 1, u.name, u.file_key, u.size_bytes, u.crc32, json_extract(j.value, '$.seconds'), json_extract(j.value, '$.thumb')
                 FROM json_each(?2) AS j JOIN uploads u ON u.id = json_extract(j.value, '$.uploadId')
                 WHERE u.status = 'ready' AND EXISTS (SELECT 1 FROM packs WHERE id = ?1)`,
              )
              .bind(id, JSON.stringify(clipRows)),
          ]
        : []),
    ]);
    if (!results[1].meta.changes) throw already();
    if (separate && results[3].meta.changes !== clipRows.length) {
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

/** Overview: asli uploads (demo packs nahi) aur kitne approval ka wait kar rahe hain */
export async function packTotals() {
  const db = await getDb();
  const r = await db
    .prepare("SELECT count(*) AS total, count(CASE WHEN status = 'pending' THEN 1 END) AS pending FROM packs WHERE uploaded_by IS NOT NULL AND deleted_at IS NULL")
    .first<{ total: number; pending: number }>();
  return r ?? { total: 0, pending: 0 };
}
