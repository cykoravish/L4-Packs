import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { ActionError, type Actor } from "@/lib/guard";
import { MAX_EXTRAS, type PackStatus, type SourceMatches, type UploadCharacter, type UploadFor, type UploadSource } from "@/lib/pack-rules";
import { sameName } from "@/lib/character-match";
import { can, canUploadAnyPack, canUploadPack, isOwner, packPermissions, resourcePermissions } from "@/lib/permissions";
import { purgeUploads, UNUSED } from "@/lib/upload-core";
import type { UploadKind } from "@/lib/upload-rules";
import { slugify } from "@/lib/utils";
import { getDb } from "../d1";
import { imageUrl, invalid, text } from "./clean";

// Pack aur kit, dono upload forms ka common hissa: title / character dhoondhna, files aur numbers ki jaanch

export const forbidden = (message: string) => new ActionError("forbidden", message);
/** Hidden titles sirf unhe jo titles sambhalte hain */
const seesHidden = (actor: Actor) => (can(actor, "content.manage") ? 1 : 0);

/** Packs ki permission har category ki alag hai, voice lines / pictures ki ek hi (har category) */
function canUse(actor: Actor, use: UploadFor, categoryId: string) {
  return use === "pack" ? canUploadPack(actor, categoryId) : can(actor, `upload.${use}`);
}
export function mustUse(actor: Actor, use: unknown): UploadFor {
  if (use !== "pack" && use !== "voice-line" && use !== "picture") throw invalid("Invalid request.");
  const ok = use === "pack" ? canUploadAnyPack(actor) : can(actor, `upload.${use}`);
  if (!ok) throw forbidden(`You don't have permission to upload ${use === "pack" ? "packs" : resourcePermissions[`upload.${use}`].toLowerCase()}.`);
  return use;
}

const sourceColumns = `s.id, s.title, s.year, s.poster_url AS poster, s.category_id AS categoryId, c.plural AS category, c.people, s.published, s.pending`;
type SourceRow = Omit<UploadSource, "people" | "published" | "pending"> & { people: number; published: number; pending: number };
/** Creator ka naya title sab uploaders chun sakte hain, warna do log wahi title jodne lagte. Upload waise bhi approval se jaata hai. */
const OPEN = "(s.published = 1 OR s.pending = 1)";

/** Title ya uske character ke naam se. Naam title ki shuruaat mein ho toh pehle. */
export async function searchUploadSources(actor: Actor, rawUse: unknown, rawQ: unknown): Promise<SourceMatches> {
  const use = mustUse(actor, rawUse);
  const q = String(rawQ ?? "").trim().slice(0, 80);
  const db = await getDb();
  // NULL = har category
  const allowed =
    use === "pack"
      ? JSON.stringify(
          Object.keys(packPermissions)
            .map((p) => p.slice("upload.pack.".length))
            .filter((c) => canUploadPack(actor, c)),
        )
      : null;
  const match = `(?1 = '' OR instr(lower(s.title), lower(?1)) > 0
    OR EXISTS (SELECT 1 FROM characters ch WHERE ch.source_id = s.id AND instr(lower(ch.name), lower(?1)) > 0))`;
  const { results } = await db
    .prepare(
      `SELECT ${sourceColumns} FROM sources s JOIN categories c ON c.id = s.category_id
       WHERE (?2 IS NULL OR s.category_id IN (SELECT value FROM json_each(?2))) AND (${OPEN} OR ?3 = 1) AND ${match}
       ORDER BY CASE WHEN ?1 = '' THEN 0 ELSE coalesce(nullif(instr(lower(s.title), lower(?1)), 0), 999) END, s.created_at DESC, s.title COLLATE NOCASE
       LIMIT 8`,
    )
    .bind(q, allowed, seesHidden(actor))
    .all<SourceRow>();
  const items = results.map((s) => ({ ...s, people: s.people === 1, published: s.published === 1, pending: s.pending === 1 }));
  if (items.length || !q || !allowed) return { items, blocked: null };
  const blocked = await db
    .prepare(
      `SELECT s.title, c.plural AS category FROM sources s JOIN categories c ON c.id = s.category_id
       WHERE s.published = 1 AND instr(lower(s.title), lower(?1)) > 0 LIMIT 1`,
    )
    .bind(q)
    .first<{ title: string; category: string }>();
  return { items, blocked };
}

/**
 * Bina approval ke live? Owner hamesha. Baaki: "Publish without approval" mila ho aur owner ne Settings mein sabke liye approval
 * on na kiya ho. D1 se seedha, cache se nahi.
 */
export async function publishesDirect(db: D1Database, actor: Actor): Promise<boolean> {
  if (isOwner(actor)) return true;
  if (!can(actor, "publish.direct")) return false;
  const row = await db.prepare("SELECT json_extract(value, '$.approveAll') AS on_ FROM settings WHERE key = 'site'").first<{ on_: number | null }>();
  return row?.on_ !== 1;
}

/** Upload form ke liye: seedha live jaata hai? ek saath kai daal sakta hai? */
export const uploadRights = async (actor: Actor) => ({ direct: await publishesDirect(await getDb(), actor), bulk: can(actor, "upload.bulk") });

/** Title jismein yeh banda upload kar sakta hai, warna error */
export async function uploadSource(db: D1Database, actor: Actor, use: UploadFor, id: unknown) {
  const s = await db
    .prepare(`SELECT ${sourceColumns}, s.slug, s.external_ref AS ref FROM sources s JOIN categories c ON c.id = s.category_id WHERE s.id = ?1 AND (${OPEN} OR ?2 = 1)`)
    .bind(Number(id) || 0, seesHidden(actor))
    .first<SourceRow & { slug: string; ref: string | null }>();
  if (!s) throw invalid("This title was removed. Pick another one.");
  if (!canUse(actor, use, s.categoryId)) throw forbidden(`You don't have permission to upload in ${s.category}.`);
  return s;
}

export async function uploadCharacters(actor: Actor, rawUse: unknown, sourceId: unknown): Promise<UploadCharacter[]> {
  const use = mustUse(actor, rawUse);
  const db = await getDb();
  const s = await uploadSource(db, actor, use, sourceId);
  const { results } = await db
    .prepare("SELECT id, name, image_url AS image FROM characters WHERE source_id = ?1 ORDER BY sort_order, id")
    .bind(s.id)
    .all<UploadCharacter>();
  return results;
}

export type CharacterChoice = { id: number | null; name: string; slug: string; /** Sirf naye naam ki */ image: string | null };

/** List se chuna character, ya naya naam. Naya naam asal mein pehle se ho toh wahi lagta hai. */
export async function chosenCharacter(db: D1Database, sourceId: number, rawId: unknown, rawName: unknown, rawImage: unknown): Promise<CharacterChoice> {
  const name = rawId === null ? text(rawName, "The character", 80) : "";
  const slug = slugify(name) || `c-${crypto.randomUUID().slice(0, 8)}`;
  let found = await db
    .prepare("SELECT id, name FROM characters WHERE source_id = ?1 AND (id = ?2 OR (?3 <> '' AND (slug = ?4 OR lower(name) = lower(?3))))")
    .bind(sourceId, Number(rawId) || 0, name, slug)
    .first<{ id: number; name: string }>();
  if (!found && !name) throw invalid("This character was removed. Pick another one.");
  // "Gojo Satoru" jab "Satoru Gojo" pehle se hai: wahi character, doosra nahi
  if (!found) {
    const { results } = await db.prepare("SELECT id, name FROM characters WHERE source_id = ?1").bind(sourceId).all<{ id: number; name: string }>();
    found = results.find((c) => sameName(c.name, name)) ?? null;
  }
  return { id: found?.id ?? null, name: found?.name ?? name, slug, image: found ? null : imageUrl(rawImage) };
}

/** Owner ka naya naam turant characters mein (creator ka approve hone pe). Pehle se ho toh kuch nahi hota. */
export const addCharacter = (db: D1Database, sourceId: number, c: CharacterChoice, now: boolean) =>
  db
    .prepare(
      `INSERT INTO characters (source_id, slug, name, image_url, sort_order)
       SELECT ?1, ?2, ?3, ?5, (SELECT coalesce(max(sort_order), -1) + 1 FROM characters WHERE source_id = ?1) WHERE ?4 = 1
       ON CONFLICT (source_id, slug) DO NOTHING`,
    )
    .bind(sourceId, c.slug, c.name, now && c.id === null ? 1 : 0, c.image);

/** Pack ke baaki characters: list se ya naye naam. Main wala ya koi do baar ho toh ek hi baar */
export async function chosenExtras(db: D1Database, sourceId: number, main: CharacterChoice, raw: unknown): Promise<CharacterChoice[]> {
  if (!Array.isArray(raw)) return [];
  if (raw.length > MAX_EXTRAS) throw invalid(`A pack can have up to ${MAX_EXTRAS + 1} characters.`);
  const all = await Promise.all(raw.map((x) => chosenCharacter(db, sourceId, x?.id ?? null, x?.name, x?.image)));
  const seen = [main];
  for (const c of all) if (!seen.some((s) => s.slug === c.slug || sameName(s.name, c.name))) seen.push(c);
  return seen.slice(1);
}

/** `live`: naye naam turant characters bante hain, warna pack ke saath approval ka wait. `stamp`: edit mein, sirf jab pack sach mein badla ho */
export const saveExtras = (db: D1Database, packId: number, sourceId: number, list: CharacterChoice[], live: boolean, stamp: string | null) => [
  ...list.filter((c) => live && c.id === null).map((c) => addCharacter(db, sourceId, c, true)),
  ...(stamp ? [db.prepare("DELETE FROM pack_characters WHERE pack_id = ?1 AND EXISTS (SELECT 1 FROM packs WHERE id = ?1 AND updated_at = ?2)").bind(packId, stamp)] : []),
  ...(list.length
    ? [
        db
          .prepare(
            `INSERT OR IGNORE INTO pack_characters (pack_id, position, character_id, new_character, new_character_image)
             SELECT ?1, j.key + 1,
               coalesce(json_extract(j.value, '$.id'), CASE WHEN ?4 = 1 THEN (SELECT id FROM characters WHERE source_id = ?2 AND slug = json_extract(j.value, '$.slug')) END),
               CASE WHEN json_extract(j.value, '$.id') IS NULL AND ?4 = 0 THEN json_extract(j.value, '$.name') END,
               CASE WHEN json_extract(j.value, '$.id') IS NULL AND ?4 = 0 THEN json_extract(j.value, '$.image') END
             FROM json_each(?3) AS j WHERE EXISTS (SELECT 1 FROM packs WHERE id = ?1 AND (?5 IS NULL OR updated_at = ?5))`,
          )
          .bind(packId, sourceId, JSON.stringify(list.map(({ id, slug, name, image }) => ({ id, slug, name, image }))), live ? 1 : 0, stamp),
      ]
    : []),
];

type ReadyFile = { id: string; key: string; size: number; crc32: number | null };

/** Apni, poori upload hui, aur abhi tak kahin na lagi files. Order wahi jo maanga. */
export async function readyFiles(db: D1Database, actor: Actor, kind: UploadKind, ids: string[]): Promise<ReadyFile[]> {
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
      throw invalid("A file is missing on the server or was already used. Remove it from the list and add it again.");
    return f;
  });
}

/* ---------------- Edit ---------------- */

/** Owner koi bhi upload badal sakta hai; uploader sirf apna, approve hone se pehle */
/** `quick`: site ke page se chhota edit (sirf details, files wahi). Tab uploader apna live pack bhi badal sakta hai (client, 27 Dec §06) */
export const canEdit = (actor: Actor, u: { byId: string | null; status: PackStatus }, quick = false) =>
  isOwner(actor) || (u.byId === actor.id && (u.status === "pending" || u.status === "rejected" || (quick && u.status === "published")));
export const changed = () => invalid("This upload was changed or reviewed in the meantime. Reload the page to see it.");

export function mustEdit<T extends { byId: string | null; status: PackStatus; version: string }>(actor: Actor, u: T | null, version: unknown, quick = false): asserts u is T {
  if (!u || !u.byId || !canEdit(actor, u, quick)) throw invalid("This upload can't be edited any more.");
  if (u.version !== version) throw changed();
}
/** updated_at millisecond tak: ek hi second ke do badlav bhi alag dikhein */
export const changeStamp = () => new Date().toISOString().replace("T", " ").slice(0, 23);

/** Hati hui files R2 se. Fail ho toh roz ka cleanup kar dega, save tab bhi ho chuka hai */
export async function purge() {
  const { env } = await getCloudflareContext({ async: true });
  await purgeUploads(env).catch((e) => console.error("[upload] purge", e));
}

export const whole = (v: unknown, name: string, min: number, max: number) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw invalid(`Check the ${name}.`);
  return n;
};
const DAY = 86_400;
export const seconds = (v: unknown, name: string) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0 || n > DAY) throw invalid(`Check the ${name}.`);
  return n;
};
