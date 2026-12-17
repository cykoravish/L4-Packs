import "server-only";
import type { Actor } from "@/lib/guard";
import {
  groupName,
  isFileKit,
  isGroupedKit,
  kitCount,
  MAX_KIT,
  PEAKS,
  pictureTypes,
  tutorialLevels,
  youtubeId,
  youtubeUrl,
  type FileKit,
  type GroupedKit,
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
import { addCharacter, changed, changeStamp, chosenCharacter, forbidden, mustEdit, readyFiles, seconds, uploadSource, whole } from "./upload-common";

// Creator kit ke uploads: music, SFX, voice lines, pictures (files) aur tutorials (YouTube link)

function mustUpload(actor: Actor, kind: KitKind) {
  if (!can(actor, `upload.${kind}`)) throw forbidden(`You don't have permission to upload ${resourcePermissions[`upload.${kind}`].toLowerCase()}.`);
}
/** Owner ka seedha publish, baaki sab "pending" (final approval sirf owner, client 14 Dec) */
const statusFor = (actor: Actor) => (isOwner(actor) ? "published" : "pending") as KitSaved["status"];

/* ---------------- Genres, folders, apps ---------------- */

export async function listKitGroups(kind: GroupedKit): Promise<KitGroup[]> {
  const db = await getDb();
  const { results } = await db.prepare("SELECT id, label FROM kit_groups WHERE kind = ?1 ORDER BY sort_order, label").bind(kind).all<KitGroup>();
  return results;
}

export async function addKitGroup(actor: Actor, kind: unknown, rawLabel: unknown): Promise<KitGroup> {
  if (!can(actor, "content.manage")) throw forbidden("You don't have permission to do this.");
  if (!isGroupedKit(kind)) throw invalid("Invalid request.");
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

async function mustGroup(db: D1Database, kind: GroupedKit, id: unknown) {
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
  if (kind !== "picture") return { ...base, seconds: seconds(i.seconds, `length of ${title}`), peaks: cleanPeaks(i.peaks) };
  const p = i.picture;
  if (!p || !isOneOf(pictureTypes, p.type)) throw invalid("Choose still or wallpaper for every picture.");
  const image = imageUrl(p.image);
  if (!image) throw invalid("A picture preview is missing. Try again.");
  return { ...base, type: p.type, width: whole(p.width, "picture size", 1, 100_000), height: whole(p.height, "picture size", 1, 100_000), image };
}

/** Ek hi baar mein saari files: ya sab save hoti hain ya koi nahi */
export async function createKitItems(actor: Actor, raw: KitInput): Promise<KitSaved> {
  if (!isFileKit(raw?.kind)) throw invalid("Invalid request.");
  const { kind } = raw;
  mustUpload(actor, kind);
  if (!Array.isArray(raw.items) || !raw.items.length) throw invalid("Add the files.");
  if (raw.items.length > MAX_KIT) throw invalid(`Add up to ${MAX_KIT} files at once.`);
  const items = raw.items.map((i) => cleanItem(kind, i));
  const ids = items.map((i) => i.uploadId);
  if (new Set(ids).size !== ids.length) throw invalid("The same file is in the list twice.");

  const db = await getDb();
  const owner = isOwner(actor);
  const status = statusFor(actor);
  const credit = owner ? text(raw.credit, "The credit", 40) : actor.name.slice(0, 40);
  const groupId = kind === "music" || kind === "sfx" ? await mustGroup(db, kind, raw.groupId) : null;
  // Voice line: title + character zaroori. Picture: title zaroori (gallery usi se filter hoti hai), character optional
  const source = kind === "voice-line" || kind === "picture" ? await uploadSource(db, actor, kind, raw.sourceId) : null;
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
  const note = text(raw.duplicateNote, "The reason", 300, false);
  if (twins.size && !(owner ? raw.allowDuplicate === true : note)) throw invalid("Some of these are already on L4. See the note about duplicates.");

  const rest = items.length - 1;
  try {
    const results = await db.batch([
      ...(source && character ? [addCharacter(db, source.id, character, owner)] : []),
      // Size server ke record se. Ek bhi file is beech hat gayi ho toh ginti nahi milti aur kuch nahi judta
      db
        .prepare(
          `INSERT INTO resources (kind, title, artist, group_id, picture_type, width, height, source_id, character_id, new_character, new_character_image, duration_seconds, peaks,
                                  size_bytes, credit, image_url, host, file_key, status, duplicate_ok, duplicate_note, uploaded_by, published_at)
           SELECT ?2, json_extract(j.value, '$.title'), json_extract(j.value, '$.artist'), ?3, json_extract(j.value, '$.type'), json_extract(j.value, '$.width'),
                  json_extract(j.value, '$.height'), ?4, coalesce(?5, CASE WHEN ?7 = 'published' THEN (SELECT id FROM characters WHERE source_id = ?4 AND slug = ?8) END),
                  CASE WHEN ?5 IS NULL AND ?7 <> 'published' THEN ?6 END, CASE WHEN ?5 IS NULL AND ?7 <> 'published' THEN ?13 END, json_extract(j.value, '$.seconds'), json_extract(j.value, '$.peaks'),
                  u.size_bytes, ?9, json_extract(j.value, '$.image'), 'r2', u.file_key, ?7,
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
  const status = owner ? cur.status : "pending";
  const live = status === "published" || status === "hidden";
  const tutorial = kind === "tutorial";

  const title = text(raw.title, "The name", 120);
  const artist = kind === "music" ? text(raw.artist, "The artist", 80) : null;
  const groupId = isGroupedKit(kind) ? await mustGroup(db, kind, raw.groupId) : null;
  const level = tutorial ? raw.level : null;
  if (tutorial && !isOneOf(tutorialLevels, level)) throw invalid("Choose the level.");
  const pictureType = kind === "picture" ? raw.pictureType : null;
  if (kind === "picture" && !isOneOf(pictureTypes, pictureType)) throw invalid("Choose still or wallpaper.");
  const image = tutorial ? imageUrl(raw.image) : cur.image;
  if (tutorial && !image) throw invalid("Add a thumbnail.");
  const length = tutorial ? (raw.seconds === null ? null : seconds(raw.seconds, "length")) : cur.seconds;
  // Tutorial ka credit hamesha YouTube channel
  const credit = owner && !tutorial ? text(raw.credit, "The credit", 40) : null;

  const source = kind === "voice-line" || kind === "picture" ? await uploadSource(db, actor, kind, raw.sourceId) : null;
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

  try {
    const results = await db.batch([
      ...(source && character ? [addCharacter(db, source.id, character, live)] : []),
      db
        .prepare(
          `UPDATE resources SET title = ?2, artist = coalesce(?3, artist), group_id = ?4, level = ?5, picture_type = ?6, image_url = ?7, duration_seconds = ?8,
             credit = coalesce(?9, credit), source_id = ?10,
             character_id = coalesce(?11, CASE WHEN ?13 = 1 THEN (SELECT id FROM characters WHERE source_id = ?10 AND slug = ?14) END),
             new_character = CASE WHEN ?11 IS NULL AND ?13 = 0 THEN ?12 END, new_character_image = CASE WHEN ?11 IS NULL AND ?13 = 0 THEN ?21 END,
             status = ?15, duplicate_ok = max(duplicate_ok, ?16), duplicate_note = coalesce(nullif(?17, ''), duplicate_note), updated_at = ?18
           WHERE id = ?1 AND updated_at = ?19 AND status = ?20 AND deleted_at IS NULL`,
        )
        .bind(
          id, title, artist, groupId, level, pictureType, image, length, credit, source?.id ?? null, character?.id ?? null, character?.name ?? null, live ? 1 : 0,
          character?.slug ?? "", status, owner && twin ? 1 : 0, owner ? "" : note, changeStamp(), cur.version, cur.status, character?.image ?? null,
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

/** YouTube se naam aur channel (oEmbed, API key nahi lagti). Length isme nahi aati. */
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

  const res = await fetch(`https://www.youtube.com/oembed?${new URLSearchParams({ format: "json", url })}`, { signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (res?.status === 401 || res?.status === 403) throw invalid("This video can't be shown on other sites. Pick another one.");
  if (res?.status === 400 || res?.status === 404) throw invalid("YouTube can't find this video. It may be private or deleted.");
  const data = res?.ok ? ((await res.json().catch(() => null)) as { title?: unknown; author_name?: unknown } | null) : null;
  if (typeof data?.title !== "string") throw invalid("YouTube didn't answer. Try again in a moment.");
  return { id, title: data.title.trim().slice(0, 120), channel: String(data.author_name ?? "").trim().slice(0, 80) };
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
  const status = statusFor(actor);
  try {
    await db.batch([
      db
        .prepare(
          `INSERT INTO resources (kind, title, artist, group_id, level, duration_seconds, credit, image_url, host, external_url, status, uploaded_by, published_at)
           VALUES ('tutorial', ?1, ?2, ?3, ?4, ?5, ?2, ?6, 'youtube', ?7, ?8, ?9, CASE WHEN ?8 = 'published' THEN CURRENT_TIMESTAMP END)`,
        )
        .bind(title, info.channel, groupId, raw.level, length, image, youtubeUrl(info.id), status, actor.id),
      auditAfterChange(db, actor, { action: "kit.create", targetType: "resource", targetId: "tutorial", targetLabel: title, details: { status, what: kitCount("tutorial", 1), duplicates: 0 } }),
    ]);
  } catch (e) {
    if (isUnique(e, "resources.external_url")) throw invalid("This video is already on L4.");
    throw e;
  }
  return { count: 1, status };
}
