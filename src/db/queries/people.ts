import "server-only";
import { ActionError, type Actor } from "@/lib/guard";
import { can } from "@/lib/permissions";
import { isPersonRef, MAX_PEOPLE, personRoles, uniquePeople, type PersonRole, type TitlePerson } from "@/lib/source-info";
import { isPersonPhoto, personPhoto } from "@/lib/media";
import { slugify } from "@/lib/utils";
import { getDb } from "../d1";
import { auditAfterChange } from "./audit";
import { imageUrl, invalid, text } from "./clean";

// Cast, directors, creators, studios. Ek insaan = ek row (people), kis title mein kya kiya = source_people.
// Pehchaan provider ki id se (ref), naam se nahi: same naam wale do log alag rehte hain. Owner /admin/people pe theek karta hai.

/** Form / import se aayi list. Tooti image se title save hona nahi rukta */
export function cleanPeople(raw: unknown): TitlePerson[] {
  if (!Array.isArray(raw)) return [];
  const list = raw.slice(0, MAX_PEOPLE * 2).flatMap((p: Partial<TitlePerson> | null): TitlePerson[] => {
    const name = String(p?.name ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
    if (!name) return [];
    if (!p?.role || !Object.hasOwn(personRoles, p.role)) throw invalid(`Choose what ${name} did.`);
    let image: string | null = null;
    try {
      // Yeh photos R2 pe nahi hoti, imageUrl inhe mana karta hai (29 Dec se 2 Jan tak isi wajah se cast ki photo save nahi hui)
      image = typeof p.image === "string" && isPersonPhoto(p.image) ? p.image : imageUrl(p.image);
    } catch {}
    return [{ ref: typeof p.ref === "string" && isPersonRef(p.ref) ? p.ref : null, name, role: p.role, character: String(p.character ?? "").replace(/\s+/g, " ").trim().slice(0, 80), image }];
  });
  return uniquePeople(list).slice(0, MAX_PEOPLE);
}

export async function titlePeople(db: D1Database, slug: string): Promise<TitlePerson[]> {
  const { results } = await db
    .prepare(
      `SELECT p.ref, p.name, sp.role, sp.character, p.image_url AS image
       FROM source_people sp JOIN people p ON p.id = sp.person_id JOIN sources s ON s.id = sp.source_id WHERE s.slug = ?1 ORDER BY sp.sort_order`,
    )
    .bind(slug)
    .all<TitlePerson>();
  return results.map((p) => ({ ...p, image: personPhoto(p.image) }));
}

/** Ek title ki poori list badalne wali queries, title ke apne batch mein jaati hain. Naye log yahin bante hain. */
export async function writePeople(db: D1Database, sourceSlug: string, people: TitlePerson[]): Promise<D1PreparedStatement[]> {
  const clear = db.prepare("DELETE FROM source_people WHERE source_id = (SELECT id FROM sources WHERE slug = ?1)").bind(sourceSlug);
  if (!people.length) return [clear];
  const kind = (role: PersonRole) => (role === "studio" ? "studio" : "person");

  // Haath se likha naam: usi title mein pehle se ho toh wahi, warna us naam ka akela maujood insaan
  const [byRef, byName] = await db.batch<{ slug: string; ref: string; name: string; kind: string; n: number }>([
    db
      .prepare(
        `SELECT j.value AS ref, p.slug FROM json_each(?1) j CROSS JOIN people p ON p.ref = j.value
         UNION ALL SELECT j.value, p.slug FROM json_each(?1) j CROSS JOIN person_aliases a ON a.ref = j.value JOIN people p ON p.id = a.person_id`,
      )
      .bind(JSON.stringify(people.flatMap((p) => p.ref ?? []))),
    db
      .prepare("SELECT lower(j.value) AS name, p.kind, min(p.slug) AS slug, count(*) AS n FROM json_each(?1) j CROSS JOIN people p ON p.name = j.value COLLATE NOCASE GROUP BY 1, 2")
      .bind(JSON.stringify(people.flatMap((p) => (p.ref ? [] : p.name)))),
  ]);
  const refs = new Map(byRef.results.map((r) => [r.ref, r.slug]));
  const names = new Map(byName.results.filter((r) => r.n === 1).map((r) => [`${r.kind}:${r.name}`, r.slug]));

  const base = (name: string) => slugify(name) || `p-${crypto.randomUUID().slice(0, 8)}`;
  const missing = new Map<string, { slug: string; name: string; kind: string; image: string | null; ref: string | null }>();
  const keyOf = (p: TitlePerson) => p.ref ?? `${kind(p.role)}:${p.name.toLowerCase()}`;
  for (const p of people) if (!(p.ref ? refs.has(p.ref) : names.has(keyOf(p))) && !missing.has(keyOf(p))) missing.set(keyOf(p), { slug: base(p.name), name: p.name, kind: kind(p.role), image: p.image, ref: p.ref });

  if (missing.size) {
    // Slug liya hua ho (same naam, alag insaan): -2, -3 …
    const options = [...missing.values()].flatMap((m) => [m.slug, ...Array.from({ length: 8 }, (_, i) => `${m.slug}-${i + 2}`)]);
    const { results } = await db.prepare("SELECT slug FROM people WHERE slug IN (SELECT value FROM json_each(?1))").bind(JSON.stringify(options)).all<{ slug: string }>();
    const taken = new Set(results.map((r) => r.slug));
    for (const m of missing.values()) {
      const free = [m.slug, ...Array.from({ length: 8 }, (_, i) => `${m.slug}-${i + 2}`)].find((s) => !taken.has(s)) ?? `${m.slug}-${crypto.randomUUID().slice(0, 6)}`;
      taken.add(free);
      m.slug = free;
    }
  }
  const slugOf = (p: TitlePerson) => (p.ref ? refs.get(p.ref) : names.get(keyOf(p))) ?? missing.get(keyOf(p))!.slug;
  return [
    ...(missing.size
      ? [
          db
            .prepare(
              `INSERT INTO people (slug, name, kind, image_url, ref)
               SELECT json_extract(value, '$.slug'), json_extract(value, '$.name'), json_extract(value, '$.kind'), json_extract(value, '$.image'), json_extract(value, '$.ref') FROM json_each(?1)`,
            )
            .bind(JSON.stringify([...missing.values()])),
        ]
      : []),
    // Pehle se maujood insaan jiski photo khaali hai
    db
      .prepare(
        `UPDATE people SET image_url = (SELECT json_extract(value, '$.image') FROM json_each(?1) WHERE json_extract(value, '$.ref') = people.ref LIMIT 1)
         WHERE image_url IS NULL AND ref IN (SELECT json_extract(value, '$.ref') FROM json_each(?1))`,
      )
      .bind(JSON.stringify(people.flatMap((p) => (p.ref && p.image ? [{ ref: p.ref, image: p.image }] : [])))),
    clear,
    db
      .prepare(
        `INSERT OR IGNORE INTO source_people (source_id, person_id, role, character, sort_order)
         SELECT s.id, p.id, json_extract(j.value, '$.role'), json_extract(j.value, '$.character'), j.key
         FROM json_each(?2) j JOIN people p ON p.slug = json_extract(j.value, '$.slug') JOIN sources s ON s.slug = ?1`,
      )
      .bind(sourceSlug, JSON.stringify(people.map((p) => ({ slug: slugOf(p), role: p.role, character: p.character })))),
  ];
}

/* ---------------- /admin/people ---------------- */

function mustManage(actor: Actor) {
  if (!can(actor, "content.manage")) throw new ActionError("forbidden", "You don't have permission to manage content.");
}

export const PEOPLE_PER_PAGE = 30;
export type PersonRow = { id: number; slug: string; name: string; kind: "person" | "studio"; image: string | null; ref: string | null; titles: number; roles: PersonRole[]; examples: string | null };

export async function listPeople(actor: Actor, { q, page, twins }: { q: string; page: number; /** Sirf ek jaise naam: aksar do provider se aaya ek hi insaan */ twins: boolean }) {
  mustManage(actor);
  const { results } = await (await getDb())
    .prepare(
      `SELECT p.id, p.slug, p.name, p.kind, p.image_url AS image, p.ref, count(DISTINCT sp.source_id) AS titles, group_concat(DISTINCT sp.role) AS roles,
              (SELECT group_concat(title, ', ') FROM (SELECT DISTINCT s.title FROM source_people x JOIN sources s ON s.id = x.source_id WHERE x.person_id = p.id LIMIT 3)) AS examples, count(*) OVER () AS total
       FROM people p LEFT JOIN source_people sp ON sp.person_id = p.id
       WHERE (?1 = '' OR instr(lower(p.name), lower(?1)) > 0)
         AND (?4 = 0 OR EXISTS (SELECT 1 FROM people o WHERE o.name = p.name COLLATE NOCASE AND o.id <> p.id AND o.kind = p.kind))
       GROUP BY p.id ORDER BY CASE WHEN ?4 = 1 THEN 0 ELSE count(DISTINCT sp.source_id) END DESC, p.name COLLATE NOCASE, p.id LIMIT ?2 OFFSET ?3`,
    )
    .bind(q, PEOPLE_PER_PAGE, (page - 1) * PEOPLE_PER_PAGE, twins ? 1 : 0)
    .all<Omit<PersonRow, "roles"> & { roles: string | null; total: number }>();
  return { people: results.map((p): PersonRow => ({ ...p, image: personPhoto(p.image), roles: (p.roles?.split(",") ?? []) as PersonRole[] })), total: results[0]?.total ?? 0 };
}

async function personById(db: D1Database, id: unknown) {
  const p = await db.prepare("SELECT id, slug, name, kind, ref FROM people WHERE id = ?1").bind(Number(id) || 0).first<{ id: number; slug: string; name: string; kind: string; ref: string | null }>();
  if (!p) throw invalid("This person was removed. Reload the page.");
  return p;
}

/** Sirf naam. Slug wahi rehta hai, warna shared links toot jaate */
export async function renamePerson(actor: Actor, id: unknown, rawName: unknown) {
  mustManage(actor);
  const name = text(rawName, "The name", 80);
  const db = await getDb();
  const p = await personById(db, id);
  if (p.name === name) return;
  await db.batch([
    db.prepare("UPDATE people SET name = ?2 WHERE id = ?1").bind(p.id, name),
    auditAfterChange(db, actor, { action: "person.update", targetType: "source", targetId: p.slug, targetLabel: name, details: { from: p.name } }),
  ]);
}

/** `from` ke saare titles `into` ko, phir `from` hat jaata hai. Uski ref alias banti hai taaki import use dobara na banaye */
export async function mergePeople(actor: Actor, fromId: unknown, intoId: unknown) {
  mustManage(actor);
  const db = await getDb();
  const [from, into] = await Promise.all([personById(db, fromId), personById(db, intoId)]);
  if (from.id === into.id) throw invalid("Pick two different profiles.");
  if (from.kind !== into.kind) throw invalid("A person and a studio can't be merged.");
  await db.batch([
    db.prepare("INSERT OR IGNORE INTO source_people (source_id, person_id, role, character, sort_order) SELECT source_id, ?2, role, character, sort_order FROM source_people WHERE person_id = ?1").bind(from.id, into.id),
    db.prepare("UPDATE person_aliases SET person_id = ?2 WHERE person_id = ?1").bind(from.id, into.id),
    db.prepare("INSERT OR REPLACE INTO person_aliases (ref, person_id) SELECT ref, ?2 FROM people WHERE id = ?1 AND ref IS NOT NULL").bind(from.id, into.id),
    db.prepare("UPDATE people SET image_url = coalesce(image_url, (SELECT image_url FROM people WHERE id = ?1)) WHERE id = ?2").bind(from.id, into.id),
    db.prepare("DELETE FROM people WHERE id = ?1").bind(from.id),
    auditAfterChange(db, actor, { action: "person.merge", targetType: "source", targetId: into.slug, targetLabel: into.name, details: { from: from.name } }),
  ]);
}

export async function deletePerson(actor: Actor, id: unknown) {
  mustManage(actor);
  const db = await getDb();
  const p = await personById(db, id);
  await db.batch([
    db.prepare("DELETE FROM people WHERE id = ?1").bind(p.id),
    auditAfterChange(db, actor, { action: "person.delete", targetType: "source", targetId: p.slug, targetLabel: p.name, details: {} }),
  ]);
}
