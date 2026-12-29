import "server-only";
import { ActionError, type Actor } from "@/lib/guard";
import { can, canAddTitle } from "@/lib/permissions";
import { isRef, MAX_GENRES, type TitleFacts, type TitlePerson } from "@/lib/source-info";
import { slugify } from "@/lib/utils";
import { getDb } from "../d1";
import { auditAfterChange } from "./audit";
import { imageUrl, invalid, isUnique, text } from "./clean";
import { cleanPeople, titlePeople, writePeople } from "./people";

// Sources, characters, categories (admin). Likhne wali har query pehle mustManage() / mustEdit() karti hai: kisi
// action mein guard lagana reh jaaye tab bhi kuch na bigde.
//
// Creator apni categories mein naya title jod sakta hai (client, 17 Dec). Woh "pending" rehta hai: upload form mein
// chun sakte hain par site pe nahi dikhta. Tab tak creator use badal bhi sakta hai, approve hone ke baad nahi.

function mustManage(actor: Actor) {
  if (!can(actor, "content.manage")) throw new ActionError("forbidden", "You don't have permission to manage content.");
}
type Owned = { categoryId: string; pending: boolean; createdBy: string | null };
export const canEditSource = (actor: Actor, s: Owned) => can(actor, "content.manage") || (s.pending && s.createdBy === actor.id && canAddTitle(actor, s.categoryId));
function mustEdit(actor: Actor, s: Owned) {
  if (!canEditSource(actor, s)) throw new ActionError("forbidden", "You can only change your own titles, until they're approved.");
}
const isForeignKey = (e: unknown) => String((e as Error)?.message).includes("FOREIGN KEY constraint failed");

/* ---------------- Padhna ---------------- */

export type SourceTag = "new" | "working" | "remaking" | "completed";
const tags: readonly string[] = ["new", "working", "remaking", "completed"] satisfies SourceTag[];

export const SOURCES_PER_PAGE = 25;

export type SourceListItem = {
  slug: string;
  title: string;
  year: number | null;
  poster: string | null;
  tag: SourceTag | null;
  published: boolean;
  pending: boolean;
  /** Kisne joda (sirf pending mein dikhate hain) */
  by: string | null;
  category: string;
  characters: number;
  packs: number;
};

/** `view`: "all", "waiting", "hidden" ya category id. `userId`: sirf uske jode hue. Search title aur character dono mein. */
export async function listSources({ view, q, page, userId = null }: { view: string; q: string; page: number; userId?: string | null }) {
  const db = await getDb();
  const { results } = await db
    .prepare(
      `SELECT s.slug, s.title, s.year, s.poster_url AS poster, s.stage AS tag, s.published, s.pending, u.name AS by, c.plural AS category,
              (SELECT count(*) FROM characters ch WHERE ch.source_id = s.id) AS characters,
              (SELECT count(*) FROM packs p WHERE p.source_id = s.id) AS packs,
              count(*) OVER () AS total
       FROM sources s JOIN categories c ON c.id = s.category_id LEFT JOIN users u ON u.id = s.created_by
       WHERE (?1 = 'all' OR (?1 = 'hidden' AND s.published = 0 AND s.pending = 0) OR (?1 = 'waiting' AND s.pending = 1) OR s.category_id = ?1)
         AND (?5 IS NULL OR s.created_by = ?5)
         AND (?2 = '' OR instr(lower(s.title), lower(?2)) > 0
              OR EXISTS (SELECT 1 FROM characters ch WHERE ch.source_id = s.id AND instr(lower(ch.name), lower(?2)) > 0))
       ORDER BY s.created_at DESC, s.title COLLATE NOCASE
       LIMIT ?3 OFFSET ?4`,
    )
    .bind(view, q, SOURCES_PER_PAGE, (page - 1) * SOURCES_PER_PAGE, userId)
    .all<Omit<SourceListItem, "published" | "pending"> & { published: number; pending: number; total: number }>();
  return {
    sources: results.map((s): SourceListItem => ({ ...s, published: s.published === 1, pending: s.pending === 1 })),
    total: results[0]?.total ?? 0,
  };
}

export type AdminCategory = {
  id: string;
  label: string;
  plural: string;
  description: string;
  groupLabel: string;
  people: boolean;
  sources: number;
  hidden: number;
  waiting: number;
};

export async function listCategories(): Promise<AdminCategory[]> {
  const db = await getDb();
  const { results } = await db
    .prepare(
      `SELECT c.id, c.label, c.plural, c.description, c.group_label AS groupLabel, c.people,
              count(s.id) AS sources, count(CASE WHEN s.published = 0 AND s.pending = 0 THEN 1 END) AS hidden, count(CASE WHEN s.pending = 1 THEN 1 END) AS waiting
       FROM categories c LEFT JOIN sources s ON s.category_id = c.id
       GROUP BY c.id ORDER BY c.sort_order, c.id`,
    )
    .all<Omit<AdminCategory, "people"> & { people: number }>();
  return results.map((c) => ({ ...c, people: c.people === 1 }));
}

/** Creators ke kitne naye titles approval ka wait kar rahe hain */
export async function waitingTitles(): Promise<number> {
  const db = await getDb();
  return (await db.prepare("SELECT count(*) AS n FROM sources WHERE pending = 1").first<{ n: number }>())?.n ?? 0;
}

export type SourceInput = {
  title: string;
  categoryId: string;
  year: number | null;
  description: string;
  poster: string | null;
  backdrop: string | null;
  tag: SourceTag | null;
  published: boolean;
  ref: string | null;
  genres: string[];
  people: TitlePerson[];
};
export type SourceCharacter = { id: number; name: string; image: string | null; packs: number };
export type SourceDetail = SourceInput & { slug: string; pending: boolean; createdBy: string | null; by: string | null; packs: number; resources: number; characters: SourceCharacter[] };

export async function getSourceDetail(slug: string): Promise<SourceDetail | null> {
  const db = await getDb();
  const row = await db
    .prepare(
      `SELECT s.slug, s.title, s.year, s.description, s.poster_url AS poster, s.backdrop_url AS backdrop, s.stage AS tag, s.genres, s.published,
              s.category_id AS categoryId, s.external_ref AS ref, s.pending, s.created_by AS createdBy, (SELECT name FROM users u WHERE u.id = s.created_by) AS by,
              (SELECT count(*) FROM packs p WHERE p.source_id = s.id) AS packs,
              (SELECT count(*) FROM resources r WHERE r.source_id = s.id) AS resources
       FROM sources s WHERE s.slug = ?1`,
    )
    .bind(slug)
    .first<Omit<SourceDetail, "published" | "pending" | "characters" | "genres" | "people"> & { published: number; pending: number; genres: string }>();
  if (!row) return null;
  const { results: characters } = await db
    .prepare(
      `SELECT ch.id, ch.name, ch.image_url AS image, (SELECT count(*) FROM packs p WHERE p.character_id = ch.id) + (SELECT count(*) FROM pack_characters e WHERE e.character_id = ch.id) AS packs
       FROM characters ch JOIN sources s ON s.id = ch.source_id WHERE s.slug = ?1 ORDER BY ch.sort_order, ch.id`,
    )
    .bind(slug)
    .all<SourceCharacter>();
  return { ...row, genres: JSON.parse(row.genres) as string[], people: await titlePeople(db, slug), published: row.published === 1, pending: row.pending === 1, characters };
}

/** Yeh bahar wala title pehle se hai? (form bharne se pehle hi batane ke liye) */
export async function sourceByRef(ref: string) {
  const db = await getDb();
  const s = await db
    .prepare("SELECT slug, title, published, pending, created_by AS createdBy, category_id AS categoryId FROM sources WHERE external_ref = ?1")
    .bind(ref)
    .first<{ slug: string; title: string; published: number; pending: number; createdBy: string | null; categoryId: string }>();
  return s && { ...s, published: s.published === 1, pending: s.pending === 1 };
}

/* ---------------- Sources likhna ---------------- */

/** ["Action", "Drama"]: khaali aur do baar likhe hatao */
function cleanGenres(raw: unknown) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw
    .map((g) => String(g ?? "").replace(/\s+/g, " ").trim().slice(0, 30))
    .filter((g) => g && !seen.has(g.toLowerCase()) && seen.add(g.toLowerCase()))
    .slice(0, MAX_GENRES);
}

async function cleanSource(db: D1Database, actor: Actor, raw: SourceInput) {
  const manage = can(actor, "content.manage");
  const title = text(raw.title, "The title", 150);
  const description = text(raw.description, "The description", 2000, false);
  const year = raw.year === null ? null : Number(raw.year);
  if (year !== null && !(Number.isInteger(year) && year >= 1850 && year <= 2100)) throw invalid("Check the year.");
  if (raw.tag !== null && !tags.includes(raw.tag)) throw invalid("Invalid tag.");
  if (raw.ref !== null && !(typeof raw.ref === "string" && isRef(raw.ref))) throw invalid("Invalid link to the original title.");
  const poster = imageUrl(raw.poster);
  const backdrop = imageUrl(raw.backdrop);
  // Site pe dikhana aur tag: sirf content manager. Creator ka poster pehle se zaroori, taaki approve ek tap mein ho
  const published = manage && raw.published === true;
  if (!poster && (published || !manage)) throw invalid(manage ? "Add a poster before you publish it." : "Add a poster.");
  const category = await db.prepare("SELECT id FROM categories WHERE id = ?1").bind(String(raw.categoryId)).first<{ id: string }>();
  if (!category) throw invalid("Choose a category.");
  if (!canAddTitle(actor, category.id)) throw new ActionError("forbidden", "You don't have permission to add titles in this category.");
  return { manage, title, description, year, poster, backdrop, published, tag: manage ? raw.tag : null, ref: raw.ref, categoryId: category.id, genres: cleanGenres(raw.genres), people: cleanPeople(raw.people) };
}

/** external_ref UNIQUE toota: kaunsa title pehle se hai, naam ke saath batao */
async function alreadyAdded(db: D1Database, ref: string | null) {
  const s = await db.prepare("SELECT title FROM sources WHERE external_ref = ?1").bind(ref).first<{ title: string }>();
  return invalid(`This title is already added${s ? ` as “${s.title}”` : ""}.`);
}

/**
 * Naya source, chahein toh characters ke saath (ek hi transaction). Slug title se banta hai aur phir kabhi nahi
 * badalta (warna shared links toot jaate). Content manager ka seedha banta hai, creator ka pending.
 */
export async function createSource(actor: Actor, raw: SourceInput, characters: CharacterInput[] = []): Promise<string> {
  const db = await getDb();
  const s = await cleanSource(db, actor, raw);
  if (!Array.isArray(characters) || characters.length > MAX_ADD) throw invalid(`Add up to ${MAX_ADD} characters at a time.`);
  const people = onlyNew(characters.map(cleanCharacter), []);
  if (!s.manage) {
    // Owner jaan-bujh ke ek naam ke do titles rakh sakta hai (remake); creator ka aksar galti se hota hai
    const same = await db
      .prepare("SELECT title, published, pending FROM sources WHERE category_id = ?1 AND lower(title) = lower(?2) AND (year IS ?3 OR year IS NULL OR ?3 IS NULL) LIMIT 1")
      .bind(s.categoryId, s.title, s.year)
      .first<{ title: string; published: number; pending: number }>();
    if (same) throw invalid(same.published || same.pending ? `“${same.title}” is already added. Search for it in the upload form.` : `“${same.title}” is already added, but hidden. Ask the owner to show it.`);
  }
  // "death-note" liya hua ho (anime + manga): "death-note-manga", phir "-2", "-3"…
  const base = slugify(s.title) || s.categoryId;
  const options = [base, `${base}-${s.categoryId}`, ...Array.from({ length: 8 }, (_, i) => `${base}-${s.categoryId}-${i + 2}`)];
  const { results } = await db
    .prepare(`SELECT slug FROM sources WHERE slug IN (${options.map((_, i) => `?${i + 1}`).join(", ")})`)
    .bind(...options)
    .all<{ slug: string }>();
  // new + categories admin ke apne pages hain (/admin/sources/new)
  const taken = new Set([...results.map((r) => r.slug), "new", "categories", "people"]);
  const slug = options.find((o) => !taken.has(o));
  if (!slug) throw invalid("Many titles already have this name. Make the title more specific.");
  try {
    await db.batch([
      db
        .prepare(
          `INSERT INTO sources (category_id, slug, title, year, description, poster_url, backdrop_url, stage, published, external_ref, created_by, pending, genres)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)`,
        )
        .bind(s.categoryId, slug, s.title, s.year, s.description, s.poster, s.backdrop, s.tag, s.published ? 1 : 0, s.ref, actor.id, s.manage ? 0 : 1, JSON.stringify(s.genres)),
      auditAfterChange(db, actor, {
        action: "source.create",
        targetType: "source",
        targetId: slug,
        targetLabel: s.title,
        details: s.manage ? { published: s.published } : { waiting: true },
      }),
      ...people.map((c, i) =>
        db
          .prepare("INSERT INTO characters (source_id, slug, name, image_url, sort_order) SELECT id, ?2, ?3, ?4, ?5 FROM sources WHERE slug = ?1")
          .bind(slug, c.slug, c.name, c.image, i),
      ),
      ...(await writePeople(db, slug, s.people)),
    ]);
  } catch (e) {
    if (isUnique(e, "sources.external_ref")) throw await alreadyAdded(db, s.ref);
    if (isUnique(e, "sources.slug")) throw invalid("Someone just added this title. Check the list.");
    throw e;
  }
  return slug;
}

// Audit mein sirf yeh naam jaate hain ki kya badla, poora text nahi
const fieldNames = {
  title: "title",
  categoryId: "category",
  year: "year",
  description: "description",
  poster: "poster",
  backdrop: "backdrop",
  tag: "tag",
  ref: "linked title",
  genres: "genres",
  people: "cast and crew",
} as const;

export async function updateSource(actor: Actor, slug: string, raw: SourceInput) {
  const db = await getDb();
  const before = await getSourceDetail(String(slug));
  if (!before) throw invalid("This title was deleted.");
  mustEdit(actor, before);
  const s = await cleanSource(db, actor, raw);
  const changed = (Object.keys(fieldNames) as (keyof typeof fieldNames)[]).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(s[k])).map((k) => fieldNames[k]);
  if (!changed.length && before.published === s.published) return;
  try {
    const [done] = await db.batch([
      db
        .prepare(
          `UPDATE sources SET category_id = ?2, title = ?3, year = ?4, description = ?5, poster_url = ?6, backdrop_url = ?7,
                  stage = ?8, published = ?9, external_ref = ?10, genres = ?12,
                  pending = CASE WHEN ?9 = 1 THEN 0 ELSE pending END, updated_at = CURRENT_TIMESTAMP WHERE slug = ?1 AND (?11 = 1 OR pending = 1)`,
        )
        .bind(before.slug, s.categoryId, s.title, s.year, s.description, s.poster, s.backdrop, s.tag, s.published ? 1 : 0, s.ref, s.manage ? 1 : 0, JSON.stringify(s.genres)),
      auditAfterChange(db, actor, {
        action: "source.update",
        targetType: "source",
        targetId: before.slug,
        targetLabel: s.title,
        details: { changed, ...(before.published !== s.published && { published: s.published }) },
      }),
      ...(changed.includes("cast and crew") ? await writePeople(db, before.slug, s.people) : []),
    ]);
    if (done.meta.changes !== 1) throw invalid("This title was approved or deleted in the meantime. Reload the page.");
  } catch (e) {
    if (isUnique(e, "sources.external_ref")) throw await alreadyAdded(db, s.ref);
    throw e;
  }
}

/** Purane titles jinme genres aur cast dono khaali hain (backfill button) */
export async function titlesWithoutFacts(actor: Actor) {
  mustManage(actor);
  const { results } = await (await getDb())
    .prepare(
      `SELECT s.slug, s.title, s.year, s.category_id AS categoryId, s.external_ref AS ref FROM sources s
       WHERE s.genres = '[]' AND s.pending = 0 AND s.category_id IN ('anime', 'manga', 'movie', 'series', 'game') AND NOT EXISTS (SELECT 1 FROM source_people sp WHERE sp.source_id = s.id)
       ORDER BY s.published DESC, s.title`,
    )
    .all<{ slug: string; title: string; year: number | null; categoryId: string; ref: string | null }>();
  return results;
}

/** Backfill ka ek title: sirf khaali genres / cast bharta hai. `ref` tab judta hai jab title kisi se juda na ho */
export async function fillFacts(actor: Actor, slug: string, rawRef: unknown, facts: TitleFacts) {
  mustManage(actor);
  const db = await getDb();
  const s = await sourceBySlug(db, slug);
  const ref = typeof rawRef === "string" && isRef(rawRef) ? rawRef : null;
  const genres = cleanGenres(facts?.genres);
  const people = cleanPeople(facts?.people);
  if (!genres.length && !people.length) return;
  await db.batch([
    db
      .prepare(
        `UPDATE sources SET genres = ?2, external_ref = coalesce(external_ref, (SELECT ?3 WHERE NOT EXISTS (SELECT 1 FROM sources o WHERE o.external_ref = ?3))),
                updated_at = CURRENT_TIMESTAMP WHERE id = ?1`,
      )
      .bind(s.id, JSON.stringify(genres), ref),
    auditAfterChange(db, actor, { action: "source.update", targetType: "source", targetId: s.slug, targetLabel: s.title, details: { changed: ["genres", "cast and crew"] } }),
    ...(await writePeople(db, s.slug, people)),
  ]);
}

/** Creator ka naya title: site pe daalo, ya chhupa ke rakho (galat ho toh delete bhi ho sakta hai, jab tak khaali hai) */
export async function reviewSource(actor: Actor, slug: string, approve: boolean) {
  mustManage(actor);
  const db = await getDb();
  const s = await sourceBySlug(db, slug);
  const [done] = await db.batch([
    db
      .prepare("UPDATE sources SET pending = 0, published = ?2, updated_at = CURRENT_TIMESTAMP WHERE id = ?1 AND pending = 1 AND (?2 = 0 OR poster_url IS NOT NULL)")
      .bind(s.id, approve ? 1 : 0),
    auditAfterChange(db, actor, { action: approve ? "source.approve" : "source.decline", targetType: "source", targetId: s.slug, targetLabel: s.title, details: {} }),
  ]);
  if (!done.meta.changes) throw invalid("It was already reviewed, or the poster is missing. Reload the page.");
}

/** Sirf khaali source delete hota hai. Packs / voice lines hon toh DB khud mana karta hai (RESTRICT): use hide karo. */
export async function deleteSource(actor: Actor, slug: string) {
  const db = await getDb();
  const s = await sourceBySlug(db, slug);
  mustEdit(actor, s);
  try {
    await db.batch([
      db.prepare("DELETE FROM sources WHERE id = ?1").bind(s.id),
      auditAfterChange(db, actor, { action: "source.delete", targetType: "source", targetId: s.slug, targetLabel: s.title, details: {} }),
    ]);
  } catch (e) {
    if (isForeignKey(e)) throw invalid("This title still has packs or voice lines (the trash counts too). Hide it instead.");
    throw e;
  }
}

async function sourceBySlug(db: D1Database, slug: string) {
  const s = await db
    .prepare("SELECT id, slug, title, category_id AS categoryId, pending, created_by AS createdBy FROM sources WHERE slug = ?1")
    .bind(String(slug))
    .first<{ id: number; slug: string; title: string; categoryId: string; pending: number; createdBy: string | null }>();
  if (!s) throw invalid("This title was deleted.");
  return { ...s, pending: s.pending === 1 };
}

/* ---------------- Characters ---------------- */

export type CharacterInput = { name: string; image: string | null };
const MAX_ADD = 30;

function cleanCharacter(raw: CharacterInput) {
  const name = text(raw?.name, "The name", 80);
  // Japanese / Korean naam ka slug khaali banta hai
  return { name, image: imageUrl(raw.image), slug: slugify(name) || `c-${crypto.randomUUID().slice(0, 8)}` };
}

/** List mein do baar likhe ya pehle se maujood naam hata do (chhote / bade akshar ek hi) */
function onlyNew(rows: ReturnType<typeof cleanCharacter>[], existing: { slug: string; name: string }[]) {
  const slugs = new Set(existing.map((r) => r.slug));
  const names = new Set(existing.map((r) => r.name.toLowerCase()));
  return rows.filter((r) => {
    if (slugs.has(r.slug) || names.has(r.name.toLowerCase())) return false;
    slugs.add(r.slug);
    names.add(r.name.toLowerCase());
    return true;
  });
}

/** Ek ya kai characters. Jo naam pehle se hain woh chhod diye jaate hain. Kitne naye jude woh lautata hai. */
export async function addCharacters(actor: Actor, slug: string, list: CharacterInput[]) {
  if (!Array.isArray(list) || !list.length || list.length > MAX_ADD) throw invalid(`Add between 1 and ${MAX_ADD} characters at a time.`);
  const rows = list.map(cleanCharacter);
  const db = await getDb();
  const source = await sourceBySlug(db, slug);
  mustEdit(actor, source);
  const { results } = await db.prepare("SELECT slug, name FROM characters WHERE source_id = ?1").bind(source.id).all<{ slug: string; name: string }>();
  const fresh = onlyNew(rows, results);
  if (!fresh.length) throw invalid(rows.length === 1 ? `${rows[0].name} is already in this title.` : "All of these are already in this title.");
  try {
    await db.batch([
      ...fresh.map((r) =>
        db
          .prepare(
            `INSERT INTO characters (source_id, slug, name, image_url, sort_order)
             VALUES (?1, ?2, ?3, ?4, (SELECT coalesce(max(sort_order), -1) + 1 FROM characters WHERE source_id = ?1))`,
          )
          .bind(source.id, r.slug, r.name, r.image),
      ),
      auditAfterChange(db, actor, {
        action: "character.add",
        targetType: "source",
        targetId: source.slug,
        targetLabel: source.title,
        details: { names: fresh.map((r) => r.name) },
      }),
    ]);
  } catch (e) {
    if (isUnique(e, "characters.source_id")) throw invalid("Someone just added one of these. Reload and try again.");
    throw e;
  }
  return fresh.length;
}

async function characterById(db: D1Database, id: number) {
  const c = await db
    .prepare("SELECT ch.id, ch.name, s.slug, s.title, s.category_id AS categoryId, s.pending, s.created_by AS createdBy FROM characters ch JOIN sources s ON s.id = ch.source_id WHERE ch.id = ?1")
    .bind(Number(id) || 0)
    .first<{ id: number; name: string; slug: string; title: string; categoryId: string; pending: number; createdBy: string | null }>();
  if (!c) throw invalid("This character was deleted.");
  return { ...c, pending: c.pending === 1 };
}

/** Naam / photo. Slug wahi rehta hai (source page ke #c-<slug> links). */
export async function updateCharacter(actor: Actor, id: number, raw: CharacterInput) {
  const next = cleanCharacter(raw);
  const db = await getDb();
  const c = await characterById(db, id);
  mustEdit(actor, c);
  await db.batch([
    db.prepare("UPDATE characters SET name = ?2, image_url = ?3 WHERE id = ?1").bind(c.id, next.name, next.image),
    auditAfterChange(db, actor, {
      action: "character.update",
      targetType: "source",
      targetId: c.slug,
      targetLabel: c.title,
      details: { name: c.name, ...(c.name !== next.name && { to: next.name }) },
    }),
  ]);
}

export async function deleteCharacter(actor: Actor, id: number) {
  const db = await getDb();
  const c = await characterById(db, id);
  mustEdit(actor, c);
  try {
    await db.batch([
      db.prepare("DELETE FROM characters WHERE id = ?1").bind(c.id),
      auditAfterChange(db, actor, { action: "character.delete", targetType: "source", targetId: c.slug, targetLabel: c.title, details: { name: c.name } }),
    ]);
  } catch (e) {
    if (isForeignKey(e)) throw invalid(`${c.name} still has packs or voice lines (the trash counts too), so it can't be deleted.`);
    throw e;
  }
}

/* ---------------- Categories ---------------- */

export type CategoryInput = { label: string; plural: string; description: string; groupLabel: string };

/** Naam + text. Id aur URL fixed hain: permissions aur links inhi pe chalte hain. */
export async function updateCategory(actor: Actor, id: string, raw: CategoryInput) {
  mustManage(actor);
  const label = text(raw.label, "The name", 30);
  const plural = text(raw.plural, "The plural name", 30);
  const groupLabel = text(raw.groupLabel, "The group name", 30);
  const description = text(raw.description, "The description", 300, false);
  const db = await getDb();
  const [done] = await db.batch([
    db
      .prepare("UPDATE categories SET label = ?2, plural = ?3, description = ?4, group_label = ?5 WHERE id = ?1")
      .bind(String(id), label, plural, description, groupLabel),
    auditAfterChange(db, actor, { action: "category.update", targetType: "category", targetId: String(id), targetLabel: plural, details: {} }),
  ]);
  if (done.meta.changes !== 1) throw invalid("Category not found.");
}

export async function orderCategories(actor: Actor, ids: string[]) {
  mustManage(actor);
  const db = await getDb();
  const { results } = await db.prepare("SELECT id FROM categories").all<{ id: string }>();
  if (!Array.isArray(ids) || ids.length !== results.length || !results.every((r) => ids.includes(r.id)))
    throw invalid("The list changed. Reload and try again.");
  await db.batch([
    ...ids.map((id, i) => db.prepare("UPDATE categories SET sort_order = ?2 WHERE id = ?1").bind(id, i)),
    auditAfterChange(db, actor, { action: "category.order", targetType: "category", targetId: "all", targetLabel: "Categories", details: {} }),
  ]);
}
