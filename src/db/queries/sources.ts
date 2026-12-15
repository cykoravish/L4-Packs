import "server-only";
import { ActionError, type Actor } from "@/lib/guard";
import { mediaKey } from "@/lib/media";
import { can } from "@/lib/permissions";
import { isRef } from "@/lib/source-info";
import { slugify } from "@/lib/utils";
import { getDb } from "../d1";
import { auditAfterChange } from "./audit";

// Sources, characters, categories (admin). Likhne wali har query pehle mustManage() karti hai: kisi action
// mein guard lagana reh jaaye tab bhi kuch na bigde.

function mustManage(actor: Actor) {
  if (!can(actor, "content.manage")) throw new ActionError("forbidden", "You don't have permission to manage content.");
}
const invalid = (message: string) => new ActionError("invalid", message);

/** Browser se aayi value: string hi ho, trim, lambai check */
function text(v: unknown, name: string, max: number, required = true) {
  const t = typeof v === "string" ? v.trim().replace(/[ \t]+/g, " ") : "";
  if (required && !t) throw invalid(`${name} is missing.`);
  if (t.length > max) throw invalid(`${name} is too long (max ${max} characters).`);
  return t;
}
/** Sirf hamare bucket ki ya TMDB / AniList / Steam ki image, koi bhi link nahi */
function imageUrl(v: unknown) {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v !== "string" || !mediaKey(v)) throw invalid("That image can't be used. Upload it again.");
  return v;
}
const isUnique = (e: unknown, column: string) => String((e as Error)?.message).includes(`UNIQUE constraint failed: ${column}`);
const isForeignKey = (e: unknown) => String((e as Error)?.message).includes("FOREIGN KEY constraint failed");

/* ---------------- Padhna ---------------- */

export type SourceTag = "new" | "working" | "remaking";
const tags: readonly string[] = ["new", "working", "remaking"] satisfies SourceTag[];

export const SOURCES_PER_PAGE = 25;

export type SourceListItem = {
  slug: string;
  title: string;
  year: number | null;
  poster: string | null;
  tag: SourceTag | null;
  published: boolean;
  category: string;
  characters: number;
  packs: number;
};

/** `view`: "all", "hidden" ya category id. Search title aur character dono mein. */
export async function listSources({ view, q, page }: { view: string; q: string; page: number }) {
  const db = await getDb();
  const { results } = await db
    .prepare(
      `SELECT s.slug, s.title, s.year, s.poster_url AS poster, s.status AS tag, s.published, c.plural AS category,
              (SELECT count(*) FROM characters ch WHERE ch.source_id = s.id) AS characters,
              (SELECT count(*) FROM packs p WHERE p.source_id = s.id) AS packs,
              count(*) OVER () AS total
       FROM sources s JOIN categories c ON c.id = s.category_id
       WHERE (?1 = 'all' OR (?1 = 'hidden' AND s.published = 0) OR s.category_id = ?1)
         AND (?2 = '' OR instr(lower(s.title), lower(?2)) > 0
              OR EXISTS (SELECT 1 FROM characters ch WHERE ch.source_id = s.id AND instr(lower(ch.name), lower(?2)) > 0))
       ORDER BY s.created_at DESC, s.title COLLATE NOCASE
       LIMIT ?3 OFFSET ?4`,
    )
    .bind(view, q, SOURCES_PER_PAGE, (page - 1) * SOURCES_PER_PAGE)
    .all<Omit<SourceListItem, "published"> & { published: number; total: number }>();
  return {
    sources: results.map((s): SourceListItem => ({ ...s, published: s.published === 1 })),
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
};

export async function listCategories(): Promise<AdminCategory[]> {
  const db = await getDb();
  const { results } = await db
    .prepare(
      `SELECT c.id, c.label, c.plural, c.description, c.group_label AS groupLabel, c.people,
              count(s.id) AS sources, count(CASE WHEN s.published = 0 THEN 1 END) AS hidden
       FROM categories c LEFT JOIN sources s ON s.category_id = c.id
       GROUP BY c.id ORDER BY c.sort_order, c.id`,
    )
    .all<Omit<AdminCategory, "people"> & { people: number }>();
  return results.map((c) => ({ ...c, people: c.people === 1 }));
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
};
export type SourceCharacter = { id: number; name: string; image: string | null; packs: number };
export type SourceDetail = SourceInput & { slug: string; packs: number; resources: number; characters: SourceCharacter[] };

export async function getSourceDetail(slug: string): Promise<SourceDetail | null> {
  const db = await getDb();
  const row = await db
    .prepare(
      `SELECT s.slug, s.title, s.year, s.description, s.poster_url AS poster, s.backdrop_url AS backdrop, s.status AS tag, s.published,
              s.category_id AS categoryId, s.external_ref AS ref,
              (SELECT count(*) FROM packs p WHERE p.source_id = s.id) AS packs,
              (SELECT count(*) FROM resources r WHERE r.source_id = s.id) AS resources
       FROM sources s WHERE s.slug = ?1`,
    )
    .bind(slug)
    .first<Omit<SourceDetail, "published" | "characters"> & { published: number }>();
  if (!row) return null;
  const { results: characters } = await db
    .prepare(
      `SELECT ch.id, ch.name, ch.image_url AS image, (SELECT count(*) FROM packs p WHERE p.character_id = ch.id) AS packs
       FROM characters ch JOIN sources s ON s.id = ch.source_id WHERE s.slug = ?1 ORDER BY ch.sort_order, ch.id`,
    )
    .bind(slug)
    .all<SourceCharacter>();
  return { ...row, published: row.published === 1, characters };
}

/** Yeh bahar wala title pehle se hai? (form bharne se pehle hi batane ke liye) */
export async function sourceByRef(ref: string) {
  const db = await getDb();
  return db.prepare("SELECT slug, title FROM sources WHERE external_ref = ?1").bind(ref).first<{ slug: string; title: string }>();
}

/* ---------------- Sources likhna ---------------- */

async function cleanSource(db: D1Database, raw: SourceInput) {
  const title = text(raw.title, "The title", 150);
  const description = text(raw.description, "The description", 2000, false);
  const year = raw.year === null ? null : Number(raw.year);
  if (year !== null && !(Number.isInteger(year) && year >= 1850 && year <= 2100)) throw invalid("Check the year.");
  if (raw.tag !== null && !tags.includes(raw.tag)) throw invalid("Invalid tag.");
  if (raw.ref !== null && !(typeof raw.ref === "string" && isRef(raw.ref))) throw invalid("Invalid link to the original title.");
  const poster = imageUrl(raw.poster);
  const backdrop = imageUrl(raw.backdrop);
  const published = raw.published === true;
  if (published && !poster) throw invalid("Add a poster before you publish it.");
  const category = await db.prepare("SELECT id FROM categories WHERE id = ?1").bind(String(raw.categoryId)).first<{ id: string }>();
  if (!category) throw invalid("Choose a category.");
  return { title, description, year, poster, backdrop, published, tag: raw.tag, ref: raw.ref, categoryId: category.id };
}

/** external_ref UNIQUE toota: kaunsa title pehle se hai, naam ke saath batao */
async function alreadyAdded(db: D1Database, ref: string | null) {
  const s = await db.prepare("SELECT title FROM sources WHERE external_ref = ?1").bind(ref).first<{ title: string }>();
  return invalid(`This title is already added${s ? ` as “${s.title}”` : ""}.`);
}

/** Naya source. Slug title se banta hai aur phir kabhi nahi badalta (warna shared links toot jaate). */
export async function createSource(actor: Actor, raw: SourceInput): Promise<string> {
  mustManage(actor);
  const db = await getDb();
  const s = await cleanSource(db, raw);
  // "death-note" liya hua ho (anime + manga): "death-note-manga", phir "-2", "-3"…
  const base = slugify(s.title) || s.categoryId;
  const options = [base, `${base}-${s.categoryId}`, ...Array.from({ length: 8 }, (_, i) => `${base}-${s.categoryId}-${i + 2}`)];
  const { results } = await db
    .prepare(`SELECT slug FROM sources WHERE slug IN (${options.map((_, i) => `?${i + 1}`).join(", ")})`)
    .bind(...options)
    .all<{ slug: string }>();
  // new + categories admin ke apne pages hain (/admin/sources/new)
  const taken = new Set([...results.map((r) => r.slug), "new", "categories"]);
  const slug = options.find((o) => !taken.has(o));
  if (!slug) throw invalid("Many titles already have this name. Make the title more specific.");
  try {
    await db.batch([
      db
        .prepare(
          `INSERT INTO sources (category_id, slug, title, year, description, poster_url, backdrop_url, status, published, external_ref)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)`,
        )
        .bind(s.categoryId, slug, s.title, s.year, s.description, s.poster, s.backdrop, s.tag, s.published ? 1 : 0, s.ref),
      auditAfterChange(db, actor, {
        action: "source.create",
        targetType: "source",
        targetId: slug,
        targetLabel: s.title,
        details: { published: s.published },
      }),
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
} as const;

export async function updateSource(actor: Actor, slug: string, raw: SourceInput) {
  mustManage(actor);
  const db = await getDb();
  const s = await cleanSource(db, raw);
  const before = await getSourceDetail(String(slug));
  if (!before) throw invalid("This title was deleted.");
  const changed = (Object.keys(fieldNames) as (keyof typeof fieldNames)[]).filter((k) => before[k] !== s[k]).map((k) => fieldNames[k]);
  if (!changed.length && before.published === s.published) return;
  try {
    const [done] = await db.batch([
      db
        .prepare(
          `UPDATE sources SET category_id = ?2, title = ?3, year = ?4, description = ?5, poster_url = ?6, backdrop_url = ?7,
                  status = ?8, published = ?9, external_ref = ?10, updated_at = CURRENT_TIMESTAMP WHERE slug = ?1`,
        )
        .bind(before.slug, s.categoryId, s.title, s.year, s.description, s.poster, s.backdrop, s.tag, s.published ? 1 : 0, s.ref),
      auditAfterChange(db, actor, {
        action: "source.update",
        targetType: "source",
        targetId: before.slug,
        targetLabel: s.title,
        details: { changed, ...(before.published !== s.published && { published: s.published }) },
      }),
    ]);
    if (done.meta.changes !== 1) throw invalid("This title was deleted.");
  } catch (e) {
    if (isUnique(e, "sources.external_ref")) throw await alreadyAdded(db, s.ref);
    throw e;
  }
}

/** Sirf khaali source delete hota hai. Packs / voice lines hon toh DB khud mana karta hai (RESTRICT): use hide karo. */
export async function deleteSource(actor: Actor, slug: string) {
  mustManage(actor);
  const db = await getDb();
  const s = await sourceBySlug(db, slug);
  try {
    await db.batch([
      db.prepare("DELETE FROM sources WHERE id = ?1").bind(s.id),
      auditAfterChange(db, actor, { action: "source.delete", targetType: "source", targetId: s.slug, targetLabel: s.title, details: {} }),
    ]);
  } catch (e) {
    if (isForeignKey(e)) throw invalid("This title still has packs or voice lines. Hide it instead.");
    throw e;
  }
}

async function sourceBySlug(db: D1Database, slug: string) {
  const s = await db
    .prepare("SELECT id, slug, title FROM sources WHERE slug = ?1")
    .bind(String(slug))
    .first<{ id: number; slug: string; title: string }>();
  if (!s) throw invalid("This title was deleted.");
  return s;
}

/* ---------------- Characters ---------------- */

export type CharacterInput = { name: string; image: string | null };
const MAX_ADD = 30;

function cleanCharacter(raw: CharacterInput) {
  const name = text(raw?.name, "The name", 80);
  // Japanese / Korean naam ka slug khaali banta hai
  return { name, image: imageUrl(raw.image), slug: slugify(name) || `c-${crypto.randomUUID().slice(0, 8)}` };
}

/** Ek ya kai characters. Jo naam pehle se hain woh chhod diye jaate hain. Kitne naye jude woh lautata hai. */
export async function addCharacters(actor: Actor, slug: string, list: CharacterInput[]) {
  mustManage(actor);
  if (!Array.isArray(list) || !list.length || list.length > MAX_ADD) throw invalid(`Add between 1 and ${MAX_ADD} characters at a time.`);
  const rows = list.map(cleanCharacter);
  const db = await getDb();
  const source = await sourceBySlug(db, slug);
  const { results } = await db.prepare("SELECT slug, name FROM characters WHERE source_id = ?1").bind(source.id).all<{ slug: string; name: string }>();
  const slugs = new Set(results.map((r) => r.slug));
  const names = new Set(results.map((r) => r.name.toLowerCase()));
  const fresh = rows.filter((r) => {
    if (slugs.has(r.slug) || names.has(r.name.toLowerCase())) return false;
    slugs.add(r.slug);
    names.add(r.name.toLowerCase());
    return true;
  });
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
    .prepare("SELECT ch.id, ch.name, s.slug, s.title FROM characters ch JOIN sources s ON s.id = ch.source_id WHERE ch.id = ?1")
    .bind(Number(id) || 0)
    .first<{ id: number; name: string; slug: string; title: string }>();
  if (!c) throw invalid("This character was deleted.");
  return c;
}

/** Naam / photo. Slug wahi rehta hai (source page ke #c-<slug> links). */
export async function updateCharacter(actor: Actor, id: number, raw: CharacterInput) {
  mustManage(actor);
  const next = cleanCharacter(raw);
  const db = await getDb();
  const c = await characterById(db, id);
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
  mustManage(actor);
  const db = await getDb();
  const c = await characterById(db, id);
  try {
    await db.batch([
      db.prepare("DELETE FROM characters WHERE id = ?1").bind(c.id),
      auditAfterChange(db, actor, { action: "character.delete", targetType: "source", targetId: c.slug, targetLabel: c.title, details: { name: c.name } }),
    ]);
  } catch (e) {
    if (isForeignKey(e)) throw invalid(`${c.name} still has packs or voice lines, so it can't be deleted.`);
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
