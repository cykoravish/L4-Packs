import "server-only";
import type { Actor } from "@/lib/guard";
import {
  groupName,
  isFileKit,
  isGroupedKit,
  isGroupKind,
  kitCount,
  MAX_KIT,
  PEAKS,
  tutorialLevels,
  youtubeId,
  youtubeUrl,
  type FileKit,
  type GroupKind,
  type KitDuplicate,
  type KitDuplicateQuery,
  type KitEditInput,
  type KitGroup,
  type KitInput,
  type KitItem,
  type KitKind,
  type KitSaved,
  type TutorialInfo,
  type TutorialInput,
} from "@/lib/kit-rules";
import { isOneOf, type PackStatus } from "@/lib/pack-rules";
import { ActionError } from "@/lib/guard";
import { can, isOwner, resourcePermissions } from "@/lib/permissions";
import { formatAgo, slugify } from "@/lib/utils";
import { getDb } from "../d1";
import { parseDbTime } from "../types";
import { auditAfterChange } from "./audit";
import { imageUrl, invalid, isUnique, text } from "./clean";
import { addCharacter, changed, changeStamp, chosenCharacter, forbidden, mustEdit, publishesDirect, readyFiles, seconds, uploadSource, whole } from "./upload-common";
import { readYoutube } from "./youtube";

// Creator Kit ke uploads: music, SFX, voice lines, pictures, overlays (files) aur tutorials (YouTube link)

function mustUpload(actor: Actor, kind: KitKind) {
  if (!can(actor, `upload.${kind}`)) throw forbidden(`You don't have permission to upload ${resourcePermissions[`upload.${kind}`].toLowerCase()}.`);
}
/** Owner aur bharosemand creators ka seedha publish, baaki "pending". `review`: owner ko phir bhi dekhna hai (duplicate, naya title) */
async function statusFor(db: D1Database, actor: Actor, review: boolean): Promise<KitSaved["status"]> {
  return isOwner(actor) || (!review && (await publishesDirect(db, actor))) ? "published" : "pending";
}

/* ---------------- Genres, folders, apps, topics ---------------- */

export async function listKitGroups(kind: GroupKind): Promise<KitGroup[]> {
  const db = await getDb();
  const { results } = await db.prepare("SELECT id, label FROM kit_groups WHERE kind = ?1 ORDER BY sort_order, label").bind(kind).all<KitGroup>();
  return results;
}

export async function addKitGroup(actor: Actor, kind: unknown, rawLabel: unknown): Promise<KitGroup> {
  if (!can(actor, "content.manage")) throw forbidden("You don't have permission to do this.");
  if (!isGroupKind(kind)) throw invalid("Invalid request.");
  const label = text(rawLabel, "The name", 24);
  const id = slugify(label);
  if (!id) throw invalid("Use English letters or numbers in the name.");
  const db = await getDb();
  const old = await db.prepare("SELECT id, label FROM kit_groups WHERE kind = ?1 AND (id = ?2 OR lower(label) = lower(?3))").bind(kind, id, label).first<KitGroup>();
  if (old) return old; // pehle se hai: wahi chun lo
  await db.batch([
    db
      .prepare(
        `INSERT INTO kit_groups (kind, id, label, sort_order) SELECT ?1, ?2, ?3, coalesce(max(sort_order), 0) + 1 FROM kit_groups WHERE kind = ?1
         ON CONFLICT (kind, id) DO NOTHING`,
      )
      .bind(kind, id, label),
    auditAfterChange(db, actor, { action: "kit.group", targetType: "resource", targetId: kind, targetLabel: label, details: { what: groupName[kind].toLowerCase() } }),
  ]);
  return { id, label };
}

/** Saari lists ek saath (admin page): kis naam mein kitni files hain (trash bhi, woh wapas aa sakti hain) */
export async function listAllKitGroups(actor: Actor): Promise<(KitGroup & { kind: GroupKind; used: number })[]> {
  if (!can(actor, "content.manage")) throw forbidden("You don't have permission to do this.");
  const db = await getDb();
  const { results } = await db
    .prepare(
      `WITH used AS (SELECT kind, group_id AS id, count(*) AS n FROM resources WHERE group_id IS NOT NULL GROUP BY 1, 2
                     UNION ALL SELECT 'topic', topic_id, count(*) FROM resources WHERE topic_id IS NOT NULL GROUP BY 2)
       SELECT g.kind, g.id, g.label, coalesce(u.n, 0) AS used FROM kit_groups g LEFT JOIN used u ON u.kind = g.kind AND u.id = g.id ORDER BY g.kind, g.sort_order, g.label`,
    )
    .all<KitGroup & { kind: GroupKind; used: number }>();
  return results;
}

/** Sirf dikhne wala naam badalta hai. id wahi rehti hai, isliye saari files usi mein rehti hain (client §12, §20) */
export async function renameKitGroup(actor: Actor, kind: unknown, rawId: unknown, rawLabel: unknown): Promise<KitGroup> {
  if (!can(actor, "content.manage")) throw forbidden("You don't have permission to do this.");
  if (!isGroupKind(kind)) throw invalid("Invalid request.");
  const label = text(rawLabel, "The name", 24);
  const id = String(rawId ?? "");
  const db = await getDb();
  const { results } = await db
    .prepare("SELECT id, label FROM kit_groups WHERE kind = ?1 AND (id = ?2 OR lower(label) = lower(?3))")
    .bind(kind, id, label)
    .all<KitGroup>();
  const old = results.find((g) => g.id === id);
  if (!old) throw invalid("This name was removed. Reload the page.");
  if (results.some((g) => g.id !== id)) throw invalid(`“${label}” is already in this list.`);
  if (old.label === label) return old;
  await db.batch([
    db.prepare("UPDATE kit_groups SET label = ?3 WHERE kind = ?1 AND id = ?2").bind(kind, id, label),
    auditAfterChange(db, actor, { action: "kit.rename", targetType: "resource", targetId: kind, targetLabel: label, details: { what: groupName[kind].toLowerCase(), from: old.label } }),
  ]);
  return { id, label };
}

/**
 * Genre / folder hatao (client, 30 Dec). Sirf owner. Us mein files hon toh pehle `moveTo` mein jaati hain, file kabhi delete nahi hoti
 * (trash wali bhi: woh wapas aa sakti hain). Sab ek hi transaction mein; beech mein nayi file aa jaaye toh DB ka FK / NOT EXISTS rokta hai.
 */
export async function removeKitGroup(actor: Actor, kind: unknown, rawId: unknown, rawTo: unknown): Promise<string> {
  if (!isOwner(actor)) throw forbidden("Only the owner can delete this.");
  if (!isGroupKind(kind)) throw invalid("Invalid request.");
  const id = String(rawId ?? "");
  const to = rawTo ? String(rawTo) : null;
  const db = await getDb();
  const column = kind === "topic" ? "topic_id" : "group_id";
  const rows = kind === "topic" ? "kind = 'tutorial'" : "kind = ?1";
  const { results } = await db.prepare("SELECT id, label FROM kit_groups WHERE kind = ?1 AND id IN (?2, ?3)").bind(kind, id, to).all<KitGroup>();
  const old = results.find((g) => g.id === id);
  if (!old) throw invalid("This name was already deleted. Reload the page.");
  const target = to === id ? undefined : results.find((g) => g.id === to);
  if (to && !target) throw invalid("Pick another place for the files.");
  // ?1 har query mein chahiye (topic wali mein bhi), warna D1 ginti ka error deta hai
  const used = await db.prepare(`SELECT count(*) AS n FROM resources WHERE ${column} = ?2 AND ?1 = ?1 AND ${rows}`).bind(kind, id).first<{ n: number }>();
  if (used!.n > 0 && !target) throw invalid(`There are files in “${old.label}” now. Pick where they should go.`);
  const what = groupName[kind].toLowerCase();
  const done = await db.batch([
    ...(target ? [db.prepare(`UPDATE resources SET ${column} = ?3 WHERE ${column} = ?2 AND ?1 = ?1 AND ${rows}`).bind(kind, id, target.id)] : []),
    db.prepare(`DELETE FROM kit_groups WHERE kind = ?1 AND id = ?2 AND NOT EXISTS (SELECT 1 FROM resources WHERE ${column} = ?2 AND ${rows})`).bind(kind, id),
    auditAfterChange(db, actor, { action: "kit.remove", targetType: "resource", targetId: kind, targetLabel: old.label, details: { what, moved: used!.n, to: used!.n > 0 ? target!.label : null } }),
  ]);
  if (!done.at(-2)!.meta.changes) throw invalid("A file was added to it just now. Reload the page and try again.");
  return used!.n > 0 ? `“${old.label}” deleted, ${used!.n === 1 ? "1 file is" : `${used!.n} files are`} in “${target!.label}” now` : `“${old.label}” deleted`;
}

async function mustGroup(db: D1Database, kind: GroupKind, id: unknown) {
  const g = await db.prepare("SELECT id FROM kit_groups WHERE kind = ?1 AND id = ?2").bind(kind, String(id ?? "")).first<{ id: string }>();
  if (!g) throw invalid(`Choose the ${groupName[kind].toLowerCase()}.`);
  return g.id;
}

/* ---------------- Duplicate check ---------------- */

const LIVE = `r.uploaded_by IS NOT NULL AND r.deleted_at IS NULL AND r.status IN ('pending', 'published', 'hidden')`;
const FOUND = `r.title, r.status, r.credit, r.created_at AS createdAt FROM items`;

type Match = {
  kind: FileKit;
  groupId: string | null;
  sourceId: number | null;
  characterId: number | null;
  characterName: string | null;
  items: { title: string; artist: string; uploadId: string }[];
};

/**
 * Do tarah se: bilkul wahi file (size + crc32, naam kuch bhi ho), ya wahi naam usi jagah (music: same artist, SFX:
 * same folder, voice line: same character). Pictures ke naam aksar ek jaise hote hain, wahan sirf file.
 * CROSS JOIN: SQLite list se shuru kare aur index se dhoondhe, poori table na padhe.
 */
async function duplicates(db: D1Database, actor: Actor, m: Match): Promise<KitDuplicate[]> {
  const { results } = await db
    .prepare(
      `WITH items AS (SELECT key AS item, json_extract(value, '$.title') AS title, json_extract(value, '$.artist') AS artist, json_extract(value, '$.uploadId') AS upload FROM json_each(?1))
       SELECT items.item, 1 AS sameFile, ${FOUND}
         CROSS JOIN uploads mine ON mine.id = items.upload AND mine.user_id = ?7
         CROSS JOIN uploads f ON f.crc32 = mine.crc32 AND f.size_bytes = mine.size_bytes AND f.id <> mine.id
         CROSS JOIN resources r ON r.file_key = f.file_key
       WHERE ${LIVE}
       UNION ALL
       SELECT items.item, 0 AS sameFile, ${FOUND}
         CROSS JOIN resources r ON r.kind = ?2 AND r.title = items.title COLLATE NOCASE
       WHERE ${LIVE} AND CASE ?2
         WHEN 'music' THEN lower(coalesce(r.artist, '')) = lower(items.artist)
         WHEN 'sfx' THEN r.group_id = ?3
         WHEN 'voice-line' THEN r.source_id = ?4 AND (r.character_id = ?5 OR lower(r.new_character) = lower(?6))
         ELSE 0 END`,
    )
    .bind(JSON.stringify(m.items), m.kind, m.groupId, m.sourceId, m.characterId, m.characterName, actor.id)
    .all<Omit<KitDuplicate, "when" | "sameFile"> & { sameFile: number; createdAt: string }>();
  const first = new Map<number, KitDuplicate>();
  for (const { createdAt, sameFile, ...r } of results)
    if (!first.has(r.item)) first.set(r.item, { ...r, sameFile: sameFile === 1, when: formatAgo(Date.now() - parseDbTime(createdAt).getTime()) });
  return [...first.values()];
}

/** Form bharte waqt. Adhoori cheezein (naam khaali, upload chal raha) bhi aa sakti hain. */
export async function findKitDuplicates(actor: Actor, raw: KitDuplicateQuery): Promise<KitDuplicate[]> {
  if (!isFileKit(raw?.kind) || !Array.isArray(raw.items) || raw.items.length > MAX_KIT) throw invalid("Invalid request.");
  mustUpload(actor, raw.kind);
  const short = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
  return duplicates(await getDb(), actor, {
    kind: raw.kind,
    groupId: raw.groupId ? String(raw.groupId) : null,
    sourceId: Number(raw.sourceId) || null,
    characterId: Number(raw.characterId) || null,
    characterName: short(raw.newCharacter, 80) || null,
    items: raw.items.map((i) => ({ title: short(i?.title, 120), artist: short(i?.artist, 80), uploadId: short(i?.uploadId, 40) })),
  });
}

/* ---------------- Files wale kits: save ---------------- */

/** Waveform galat ho toh bas nahi dikhti, upload nahi rukta */
const cleanPeaks = (p: unknown) => (Array.isArray(p) && p.length === PEAKS && p.every((n) => Number.isInteger(n) && n >= 0 && n <= 100) ? p : null);

function cleanItem(kind: FileKit, i: KitItem) {
  const title = text(i?.title, "A name", 120);
  const base = { uploadId: String(i.uploadId), title, artist: kind === "music" ? text(i.artist, "The artist", 80) : null };
  // Music ka cover zaroori nahi: file mein na ho aur khud na chuna ho toh bas nahi dikhta
  if (kind !== "picture" && kind !== "overlay") return { ...base, image: kind === "music" && i.cover ? imageUrl(i.cover) : null, seconds: seconds(i.seconds, `length of ${title}`), peaks: cleanPeaks(i.peaks) };
  const p = i.picture;
  if (!p) throw invalid("A picture preview is missing. Try again.");
  const image = imageUrl(p.image);
  if (!image) throw invalid("A picture preview is missing. Try again.");
  return { ...base, width: whole(p.width, "picture size", 1, 100_000), height: whole(p.height, "picture size", 1, 100_000), image, ...(kind === "overlay" && { seconds: i.seconds === null ? null : seconds(i.seconds, `length of ${title}`), transparent: i.transparent === true ? 1 : 0 }) };
}

/** Agla number. last_ids: hamesha ke liye delete ho chuki file ka number naye ko nahi milta (0036) */
const NEXT_ID = "(SELECT max(coalesce((SELECT max(id) FROM resources), 0), coalesce((SELECT id FROM last_ids WHERE item_kind = 'resource'), 0)) + 1)";

/** Ek hi baar mein saari files: ya sab save hoti hain ya koi nahi */
export async function createKitItems(actor: Actor, raw: KitInput): Promise<KitSaved> {
  if (!isFileKit(raw?.kind)) throw invalid("Invalid request.");
  const { kind } = raw;
  mustUpload(actor, kind);
  if (!Array.isArray(raw.items) || !raw.items.length) throw invalid("Add the files.");
  if (raw.items.length > MAX_KIT) throw invalid(`Add up to ${MAX_KIT} files at once.`);
  if (raw.items.length > 1 && !can(actor, "upload.bulk")) throw forbidden("You don't have permission to upload in bulk. Add one file at a time.");
  const items = raw.items.map((i) => cleanItem(kind, i));
  const ids = items.map((i) => i.uploadId);
  if (new Set(ids).size !== ids.length) throw invalid("The same file is in the list twice.");

  const db = await getDb();
  const owner = isOwner(actor);
  const credit = owner ? text(raw.credit, "The credit", 40) : actor.credit;
  const groupId = isGroupedKit(kind) ? await mustGroup(db, kind, raw.groupId) : null;
  // Voice line: title + character zaroori. Picture: title optional (client, 18 Dec: render / texture ka title nahi hota), character bhi
  const source = kind === "voice-line" || (kind === "picture" && raw.sourceId) ? await uploadSource(db, actor, kind, raw.sourceId) : null;
  const named = raw.characterId !== null || String(raw.newCharacter ?? "").trim() !== "";
  const character = source && (kind === "voice-line" || named) ? await chosenCharacter(db, source.id, raw.characterId, raw.newCharacter, raw.newCharacterImage) : null;
  await readyFiles(db, actor, kind, ids);

  const match: Match = {
    kind,
    groupId,
    sourceId: source?.id ?? null,
    characterId: character?.id ?? null,
    characterName: character?.name ?? null,
    items: items.map((i) => ({ title: i.title, artist: i.artist ?? "", uploadId: i.uploadId })),
  };
  const twins = new Set((await duplicates(db, actor, match)).map((d) => d.item));
  // Isi list mein wahi naam do baar (title / character / folder sabka ek hi hai). Picture aur overlay: sirf file dekhi jaati hai
  const names = new Set<string>();
  if (kind !== "picture" && kind !== "overlay")
    match.items.forEach((i, n) => {
      const name = JSON.stringify([i.title.toLowerCase(), i.artist.toLowerCase()]);
      if (names.has(name)) twins.add(n);
      names.add(name);
    });
  const note = text(raw.duplicateNote, "The reason", 300, false);
  if (twins.size && !(owner ? raw.allowDuplicate === true : note)) throw invalid("Some of these are already on L4 or in the list twice. See the note about duplicates.");
  // Duplicate, ya title jo owner ne approve nahi kiya: bharosemand creator ka bhi owner dekhega
  const status = await statusFor(db, actor, twins.size > 0 || source?.published === 0);

  const rest = items.length - 1;
  try {
    const results = await db.batch([
      ...(source && character ? [addCharacter(db, source.id, character, status === "published")] : []),
      // Size server ke record se. Ek bhi file is beech hat gayi ho toh ginti nahi milti aur kuch nahi judta
      db
        .prepare(
          `INSERT INTO resources (id, kind, title, artist, group_id, width, height, source_id, character_id, new_character, new_character_image, duration_seconds, peaks,
                                  size_bytes, credit, image_url, transparent, host, file_key, status, duplicate_ok, duplicate_note, uploaded_by, published_at)
           SELECT ${NEXT_ID} + j.key, ?2, json_extract(j.value, '$.title'), json_extract(j.value, '$.artist'), ?3, json_extract(j.value, '$.width'),
                  json_extract(j.value, '$.height'), ?4, coalesce(?5, CASE WHEN ?7 = 'published' THEN (SELECT id FROM characters WHERE source_id = ?4 AND slug = ?8) END),
                  CASE WHEN ?5 IS NULL AND ?7 <> 'published' THEN ?6 END, CASE WHEN ?5 IS NULL AND ?7 <> 'published' THEN ?13 END, json_extract(j.value, '$.seconds'), json_extract(j.value, '$.peaks'),
                  u.size_bytes, ?9, json_extract(j.value, '$.image'), coalesce(json_extract(j.value, '$.transparent'), 0), 'r2', u.file_key, ?7,
                  CASE WHEN ?10 = 1 THEN json_extract(j.value, '$.twin') ELSE 0 END, CASE WHEN ?10 = 0 AND json_extract(j.value, '$.twin') = 1 THEN ?11 END,
                  ?12, CASE WHEN ?7 = 'published' THEN CURRENT_TIMESTAMP END
           FROM json_each(?1) AS j JOIN uploads u ON u.id = json_extract(j.value, '$.uploadId') AND u.status = 'ready'
           WHERE (SELECT count(*) FROM uploads WHERE status = 'ready' AND id IN (SELECT json_extract(value, '$.uploadId') FROM json_each(?1))) = json_array_length(?1)
           ORDER BY j.key`,
        )
        .bind(
          JSON.stringify(items.map((i, n) => ({ ...i, twin: twins.has(n) ? 1 : 0 }))),
          kind, groupId, source?.id ?? null, character?.id ?? null, character?.name ?? null, status, character?.slug ?? "", credit, owner ? 1 : 0, note, actor.id, character?.image ?? null,
        ),
      auditAfterChange(db, actor, {
        action: "kit.create",
        targetType: "resource",
        targetId: kind,
        targetLabel: rest ? `${items[0].title} and ${rest} more` : items[0].title,
        details: { status, what: kitCount(kind, items.length), duplicates: twins.size },
      }),
    ]);
    if (!results.at(-2)!.meta.changes) throw invalid("A file was removed while saving. Check the list and try again.");
  } catch (e) {
    if (isUnique(e, "resources.file_key")) throw invalid("These files are already saved.");
    throw e;
  }
  return { count: items.length, status };
}

/* ---------------- Edit ---------------- */

/** Naam, genre, title, character… badlo. File nahi badalti: galat file ho toh delete karke nayi upload. */
export async function updateKitItem(actor: Actor, raw: KitEditInput): Promise<{ status: PackStatus }> {
  const db = await getDb();
  const id = Number(raw?.id) || 0;
  const cur = await db
    .prepare("SELECT kind, status, uploaded_by AS byId, updated_at AS version, image_url AS image, duration_seconds AS seconds FROM resources WHERE id = ?1 AND deleted_at IS NULL")
    .bind(id)
    .first<{ kind: KitKind; status: PackStatus; byId: string | null; version: string; image: string | null; seconds: number | null }>();
  mustEdit(actor, cur, raw.version);
  const { kind } = cur;
  mustUpload(actor, kind);
  const owner = isOwner(actor);
  const tutorial = kind === "tutorial";

  const title = text(raw.title, "The name", 120);
  const artist = kind === "music" ? text(raw.artist, "The artist", 80) : null;
  const groupId = isGroupedKit(kind) ? await mustGroup(db, kind, raw.groupId) : null;
  // Purane tutorials bina topic ke hain: badalte waqt zaroori
  const topicId = tutorial ? await mustGroup(db, "topic", raw.topicId) : null;
  const level = tutorial ? raw.level : null;
  if (tutorial && !isOneOf(tutorialLevels, level)) throw invalid("Choose the level.");
  const image = tutorial || kind === "music" ? (raw.image ? imageUrl(raw.image) : null) : cur.image;
  if (tutorial && !image) throw invalid("Add a thumbnail.");
  const length = tutorial ? (raw.seconds === null ? null : seconds(raw.seconds, "length")) : cur.seconds;
  // Tutorial ka credit hamesha YouTube channel
  const credit = owner && !tutorial ? text(raw.credit, "The credit", 40) : null;

  const source = kind === "voice-line" || (kind === "picture" && raw.sourceId) ? await uploadSource(db, actor, kind, raw.sourceId) : null;
  const named = raw.characterId !== null || String(raw.newCharacter ?? "").trim() !== "";
  const character = source && (kind === "voice-line" || named) ? await chosenCharacter(db, source.id, raw.characterId, raw.newCharacter, raw.newCharacterImage) : null;

  const twin = await db
    .prepare(
      `SELECT r.title FROM resources r WHERE r.id <> ?1 AND r.kind = ?2 AND r.title = ?3 COLLATE NOCASE AND ${LIVE} AND CASE ?2
         WHEN 'music' THEN lower(coalesce(r.artist, '')) = lower(?4)
         WHEN 'sfx' THEN r.group_id = ?5
         WHEN 'voice-line' THEN r.source_id = ?6 AND (r.character_id = ?7 OR lower(r.new_character) = lower(?8))
         ELSE 0 END LIMIT 1`,
    )
    .bind(id, kind, title, artist, groupId, source?.id ?? null, character?.id ?? null, character?.name ?? null)
    .first<{ title: string }>();
  const note = text(raw.duplicateNote, "The reason", 300, false);
  if (twin && !(owner ? raw.allowDuplicate === true : note)) throw new ActionError("duplicate", `“${twin.title}” is already on L4.`);
  // Creator sirf waiting / rejected badal sakta hai: seedha publish ka haq ho toh theek karke save = live
  const status: PackStatus = owner ? cur.status : await statusFor(db, actor, Boolean(twin) || source?.published === 0);
  const live = status === "published" || status === "hidden";

  try {
    const results = await db.batch([
      ...(source && character ? [addCharacter(db, source.id, character, live)] : []),
      db
        .prepare(
          `UPDATE resources SET title = ?2, artist = coalesce(?3, artist), group_id = ?4, level = ?5, topic_id = ?6, image_url = ?7,
             duration_seconds = ?8,
             credit = coalesce(?9, credit), source_id = ?10,
             character_id = coalesce(?11, CASE WHEN ?13 = 1 THEN (SELECT id FROM characters WHERE source_id = ?10 AND slug = ?14) END),
             new_character = CASE WHEN ?11 IS NULL AND ?13 = 0 THEN ?12 END, new_character_image = CASE WHEN ?11 IS NULL AND ?13 = 0 THEN ?21 END,
             transparent = CASE WHEN kind = 'overlay' THEN ?22 ELSE 0 END,
             published_at = CASE WHEN ?15 = 'published' THEN coalesce(published_at, CURRENT_TIMESTAMP) ELSE published_at END,
             status = ?15, duplicate_ok = max(duplicate_ok, ?16), duplicate_note = coalesce(nullif(?17, ''), duplicate_note), updated_at = ?18
           WHERE id = ?1 AND updated_at = ?19 AND status = ?20 AND deleted_at IS NULL`,
        )
        .bind(
          id, title, artist, groupId, level, topicId, image, length, credit, source?.id ?? null, character?.id ?? null, character?.name ?? null, live ? 1 : 0,
          character?.slug ?? "", status, owner && twin ? 1 : 0, owner ? "" : note, changeStamp(), cur.version, cur.status, character?.image ?? null, raw.transparent === true ? 1 : 0,
        ),
      auditAfterChange(db, actor, { action: "upload.edit", targetType: "resource", targetId: String(id), targetLabel: title, details: { again: cur.status === "rejected" && !owner } }),
    ]);
    if (!results.at(-2)!.meta.changes) throw changed();
  } catch (e) {
    if (isUnique(e, "resources.external_url")) throw invalid("This video is already on L4.");
    throw e;
  }
  return { status };
}

/* ---------------- Tutorials ---------------- */

/** YouTube se naam aur channel (queries/youtube.ts). Length isme nahi aati. */
export async function readTutorial(actor: Actor, link: unknown): Promise<TutorialInfo> {
  mustUpload(actor, "tutorial");
  const id = youtubeId(String(link ?? ""));
  if (!id) throw invalid("Paste a link to one YouTube video.");
  const url = youtubeUrl(id);
  const old = await (await getDb())
    .prepare("SELECT title FROM resources WHERE kind = 'tutorial' AND external_url = ?1 AND deleted_at IS NULL AND status <> 'rejected'")
    .bind(url)
    .first<{ title: string }>();
  if (old) throw invalid(`This video is already on L4 as “${old.title}”.`);

  const { title, channel } = await readYoutube(url);
  return { id, title, channel };
}

export async function createTutorial(actor: Actor, raw: TutorialInput): Promise<KitSaved> {
  // Channel browser se nahi lete: credit wahi jo YouTube bole
  const info = await readTutorial(actor, raw?.link);
  const title = text(raw.title, "The title", 120);
  if (!isOneOf(tutorialLevels, raw.level)) throw invalid("Choose the level.");
  const length = raw.seconds === null ? null : seconds(raw.seconds, "length");
  const image = imageUrl(raw.image);
  if (!image) throw invalid("Add a thumbnail.");
  const db = await getDb();
  const groupId = await mustGroup(db, "tutorial", raw.groupId);
  const topicId = await mustGroup(db, "topic", raw.topicId);
  const status = await statusFor(db, actor, false);
  try {
    await db.batch([
      db
        .prepare(
          `INSERT INTO resources (id, kind, title, artist, group_id, level, duration_seconds, credit, image_url, host, external_url, status, uploaded_by, published_at, topic_id)
           VALUES (${NEXT_ID}, 'tutorial', ?1, ?2, ?3, ?4, ?5, ?2, ?6, 'youtube', ?7, ?8, ?9, CASE WHEN ?8 = 'published' THEN CURRENT_TIMESTAMP END, ?10)`,
        )
        .bind(title, info.channel, groupId, raw.level, length, image, youtubeUrl(info.id), status, actor.id, topicId),
      auditAfterChange(db, actor, { action: "kit.create", targetType: "resource", targetId: "tutorial", targetLabel: title, details: { status, what: kitCount("tutorial", 1), duplicates: 0 } }),
    ]);
  } catch (e) {
    if (isUnique(e, "resources.external_url")) throw invalid("This video is already on L4.");
    throw e;
  }
  return { count: 1, status };
}
