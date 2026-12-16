import "server-only";
import { featuredSlots, isFeaturedSlot, type FeaturedItem, type FeaturedSlot } from "@/lib/content-rules";
import { ActionError, type Actor } from "@/lib/guard";
import { can } from "@/lib/permissions";
import { getDb } from "../d1";
import { auditAfterChange } from "./audit";
import { invalid } from "./clean";

// Homepage pe kya aage dikhe (admin: All content → Homepage). Site khud yeh Phase 4 mein padhegi.

function mustManage(actor: Actor) {
  if (!can(actor, "content.manage")) throw new ActionError("forbidden", "You don't have permission to manage content.");
}

type Row = { slot: FeaturedSlot; id: number; title: string; sub: string; image: string | null; portrait: number; open: number };
const CHARACTER = `'spotlight' AS slot, ch.id, ch.name AS title, s.title AS sub, coalesce(ch.image_url, s.poster_url) AS image, ch.image_url IS NOT NULL AS portrait, s.published AS open`;
const SOURCE = `'library' AS slot, s.id, s.title, c.plural AS sub, s.poster_url AS image, 1 AS portrait, s.published AS open`;

const toItem = (r: Row): FeaturedItem => ({
  id: r.id,
  title: r.title,
  sub: r.sub,
  image: r.image,
  note: !r.open ? "The title is hidden, so this is skipped" : !r.portrait ? "No photo yet, the poster is used" : null,
});

export async function listFeatured(): Promise<Record<FeaturedSlot, FeaturedItem[]>> {
  const db = await getDb();
  const [spotlight, library] = await db.batch<Row>([
    db.prepare(`SELECT ${CHARACTER} FROM featured f JOIN characters ch ON ch.id = f.character_id JOIN sources s ON s.id = ch.source_id WHERE f.slot = 'spotlight' ORDER BY f.sort_order, f.id`),
    db.prepare(`SELECT ${SOURCE} FROM featured f JOIN sources s ON s.id = f.source_id JOIN categories c ON c.id = s.category_id WHERE f.slot = 'library' ORDER BY f.sort_order, f.id`),
  ]);
  return { spotlight: spotlight.results.map(toItem), library: library.results.map(toItem) };
}

/** Jodne ke liye search. Chhupe hue titles nahi aate. */
export async function searchFeatured(actor: Actor, slot: unknown, rawQ: unknown): Promise<FeaturedItem[]> {
  mustManage(actor);
  if (!isFeaturedSlot(slot)) throw invalid("Invalid request.");
  const q = String(rawQ ?? "").trim().slice(0, 80);
  const db = await getDb();
  const name = slot === "spotlight" ? "ch.name" : "s.title";
  const from = slot === "spotlight" ? `SELECT ${CHARACTER} FROM characters ch JOIN sources s ON s.id = ch.source_id` : `SELECT ${SOURCE} FROM sources s JOIN categories c ON c.id = s.category_id`;
  const { results } = await db
    .prepare(
      `${from} WHERE s.published = 1 AND (?1 = '' OR instr(lower(${name}), lower(?1)) > 0${slot === "spotlight" ? " OR instr(lower(s.title), lower(?1)) > 0" : ""})
       ORDER BY coalesce(nullif(instr(lower(${name}), lower(?1)), 0), 999), ${slot === "spotlight" ? "ch.image_url IS NULL, " : ""}${name} COLLATE NOCASE LIMIT 8`,
    )
    .bind(q)
    .all<Row>();
  return results.map(toItem);
}

/** Poori list ek saath (order bhi). Audit mein kya juda, kya hata. */
export async function saveFeatured(actor: Actor, slot: unknown, rawIds: unknown): Promise<string> {
  mustManage(actor);
  if (!isFeaturedSlot(slot) || !Array.isArray(rawIds)) throw invalid("Invalid request.");
  const { max, label } = featuredSlots[slot];
  const ids = [...new Set(rawIds.map(Number))];
  if (ids.length > max) throw invalid(`${label} has room for ${max}.`);
  if (ids.some((id) => !Number.isSafeInteger(id) || id < 1)) throw invalid("Invalid request.");
  const db = await getDb();
  const column = slot === "spotlight" ? "character_id" : "source_id";
  const [table, name] = slot === "spotlight" ? ["characters", "name"] : ["sources", "title"];
  const [{ results: found }, before] = await Promise.all([
    db.prepare(`SELECT id, ${name} AS title FROM ${table} WHERE id IN (SELECT value FROM json_each(?1))`).bind(JSON.stringify(ids)).all<{ id: number; title: string }>(),
    listFeatured(),
  ]);
  if (found.length !== ids.length) throw invalid("One of these was deleted in the meantime. Reload the page and try again.");
  const old = before[slot];
  if (old.length === ids.length && old.every((o, i) => o.id === ids[i])) return "Saved";
  const added = found.filter((f) => !old.some((o) => o.id === f.id)).map((f) => f.title);
  const removed = old.filter((o) => !ids.includes(o.id)).map((o) => o.title);
  const change = [added.length && `Added: ${added.join(", ")}`, removed.length && `Removed: ${removed.join(", ")}`].filter(Boolean).join(". ") || "New order";
  const insert = db
    .prepare(`INSERT INTO featured (slot, ${column}, sort_order) SELECT ?1, value, key FROM json_each(?2)`)
    .bind(slot, JSON.stringify(ids));
  const audit = auditAfterChange(db, actor, { action: "featured.update", targetType: "settings", targetId: "homepage", targetLabel: "homepage", details: { slot: label.toLowerCase(), change } });
  const clear = db.prepare("DELETE FROM featured WHERE slot = ?1").bind(slot);
  // Audit usi query ke baad jisne sach mein rows badli: khaali list mein INSERT kuch nahi karta
  await db.batch(ids.length ? [clear, insert, audit] : [clear, audit]);
  return "Saved";
}

/** Pack ke page se ek tap mein: uske character ko spotlight mein jodo / hatao */
export async function toggleSpotlight(actor: Actor, characterId: unknown, on: boolean): Promise<string> {
  mustManage(actor);
  const list = (await listFeatured()).spotlight.map((i) => i.id);
  const id = Number(characterId);
  if (on && !list.includes(id) && list.length >= featuredSlots.spotlight.max) throw invalid("The spotlight is full. Remove a character on the Homepage page first.");
  await saveFeatured(actor, "spotlight", on ? [...list.filter((x) => x !== id), id] : list.filter((x) => x !== id));
  return on ? "Added to the homepage spotlight" : "Removed from the homepage spotlight";
}

/** Pack ka character, aur woh abhi spotlight mein hai ya nahi. Character na ho toh null */
export async function packSpotlight(packId: number) {
  const db = await getDb();
  return db
    .prepare("SELECT c.id, c.name, EXISTS (SELECT 1 FROM featured f WHERE f.slot = 'spotlight' AND f.character_id = c.id) AS featured FROM packs p JOIN characters c ON c.id = p.character_id WHERE p.id = ?1")
    .bind(packId)
    .first<{ id: number; name: string; featured: number }>();
}
