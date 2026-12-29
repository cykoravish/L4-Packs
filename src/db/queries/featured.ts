import "server-only";
import { MAX_FEATURED, type FeaturedItem } from "@/lib/content-rules";
import { ActionError, type Actor } from "@/lib/guard";
import { can } from "@/lib/permissions";
import { getDb } from "../d1";
import { auditAfterChange } from "./audit";
import { invalid } from "./clean";

// Homepage pe kaunse titles apni category mein pehle dikhein (admin: All content → Homepage). Site: getHomeTitles (site.ts).

function mustManage(actor: Actor) {
  if (!can(actor, "content.manage")) throw new ActionError("forbidden", "You don't have permission to manage content.");
}

type Row = { id: number; title: string; sub: string; image: string | null; open: number };
const SOURCE = `s.id, s.title, c.plural AS sub, s.poster_url AS image, s.published AS open`;

const toItem = ({ open, ...r }: Row): FeaturedItem => ({ ...r, note: open ? null : "The title is hidden, so this is skipped" });

export async function listFeatured(): Promise<FeaturedItem[]> {
  const db = await getDb();
  const { results } = await db
    .prepare(`SELECT ${SOURCE} FROM featured f JOIN sources s ON s.id = f.source_id JOIN categories c ON c.id = s.category_id WHERE f.slot = 'library' ORDER BY f.sort_order, f.id`)
    .all<Row>();
  return results.map(toItem);
}

/** Jodne ke liye search. Chhupe hue titles nahi aate. */
export async function searchFeatured(actor: Actor, rawQ: unknown): Promise<FeaturedItem[]> {
  mustManage(actor);
  const q = String(rawQ ?? "").trim().slice(0, 80);
  const db = await getDb();
  const { results } = await db
    .prepare(
      `SELECT ${SOURCE} FROM sources s JOIN categories c ON c.id = s.category_id WHERE s.published = 1 AND (?1 = '' OR instr(lower(s.title), lower(?1)) > 0)
       ORDER BY coalesce(nullif(instr(lower(s.title), lower(?1)), 0), 999), s.title COLLATE NOCASE LIMIT 8`,
    )
    .bind(q)
    .all<Row>();
  return results.map(toItem);
}

/** Poori list ek saath (order bhi). Audit mein kya juda, kya hata. */
export async function saveFeatured(actor: Actor, rawIds: unknown): Promise<string> {
  mustManage(actor);
  if (!Array.isArray(rawIds)) throw invalid("Invalid request.");
  const ids = [...new Set(rawIds.map(Number))];
  if (ids.length > MAX_FEATURED) throw invalid(`The homepage list has room for ${MAX_FEATURED}.`);
  if (ids.some((id) => !Number.isSafeInteger(id) || id < 1)) throw invalid("Invalid request.");
  const db = await getDb();
  const [{ results: found }, old] = await Promise.all([
    db.prepare("SELECT id, title FROM sources WHERE id IN (SELECT value FROM json_each(?1))").bind(JSON.stringify(ids)).all<{ id: number; title: string }>(),
    listFeatured(),
  ]);
  if (found.length !== ids.length) throw invalid("One of these was deleted in the meantime. Reload the page and try again.");
  if (old.length === ids.length && old.every((o, i) => o.id === ids[i])) return "Saved";
  const added = found.filter((f) => !old.some((o) => o.id === f.id)).map((f) => f.title);
  const removed = old.filter((o) => !ids.includes(o.id)).map((o) => o.title);
  const change = [added.length && `Added: ${added.join(", ")}`, removed.length && `Removed: ${removed.join(", ")}`].filter(Boolean).join(". ") || "New order";
  const insert = db.prepare("INSERT INTO featured (slot, source_id, sort_order) SELECT 'library', value, key FROM json_each(?1)").bind(JSON.stringify(ids));
  const audit = auditAfterChange(db, actor, { action: "featured.update", targetType: "settings", targetId: "homepage", targetLabel: "homepage", details: { slot: "library", change } });
  const clear = db.prepare("DELETE FROM featured WHERE slot = 'library'");
  // Audit usi query ke baad jisne sach mein rows badli: khaali list mein INSERT kuch nahi karta
  await db.batch(ids.length ? [clear, insert, audit] : [clear, audit]);
  return "Saved";
}
