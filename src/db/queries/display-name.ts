import "server-only";
import { revalidateTag } from "next/cache";
import { invalid } from "@/lib/action-error";
import type { Actor } from "@/lib/guard";
import { can, isOwner, uploadPermissions, type UploadPermission } from "@/lib/permissions";
import { CATALOG_TAG } from "@/lib/site-cache";
import { getDb } from "../d1";
import { auditAfterChange } from "./audit";
import { isUnique } from "./clean";

/**
 * Creator ka public naam (client, 29 Dec): packs aur Creator Kit ke credit mein yahi dikhta hai, Discord account juda rehta hai.
 * Owner ke uploads "L4 Team" ke naam se jaate hain, unhe iski zaroorat nahi.
 */
const canName = (actor: Actor) => !isOwner(actor) && (Object.keys(uploadPermissions) as UploadPermission[]).some((p) => can(actor, p));

/** null = is bande ka public naam nahi hota */
export async function getDisplayName(actor: Actor) {
  if (!canName(actor)) return null;
  const row = await (await getDb()).prepare("SELECT display_name AS name FROM users WHERE id = ?1").bind(actor.id).first<{ name: string | null }>();
  return { name: row?.name ?? "", discord: actor.name };
}

/** Team ka hone ka dhokha dene wale naam */
const RESERVED = /l4\s*[-_. ]*(team|packs?|scenepacks?|staff|admin|official)|^l4$|^(admin(istrator)?|mod(erator)?|owner|staff|official|support|deleted account)$/i;

/** Khaali = wapas Discord ka naam. Purane uploads ka credit bhi saath badalta hai. */
export async function setDisplayName(actor: Actor, raw: unknown): Promise<string> {
  if (!canName(actor)) throw invalid("Only creators have a public name.");
  const name = String(raw ?? "").normalize("NFC").trim().replace(/\s+/g, " ");
  if (name && !/^[\p{L}\p{N}][\p{L}\p{N} ._'-]{1,29}$/u.test(name)) throw invalid("Use 2 to 30 letters or numbers. Spaces, dots, dashes and underscores are fine too.");
  if (RESERVED.test(name)) throw invalid("That name is reserved for the L4 team. Pick another one.");
  const db = await getDb();
  if (name) {
    const taken = await db
      .prepare("SELECT 1 FROM users WHERE id <> ?1 AND (lower(display_name) = lower(?2) OR (role <> 'user' AND lower(name) = lower(?2)))")
      .bind(actor.id, name)
      .first();
    if (taken) throw invalid("Someone already uses that name. Pick another one.");
  }
  const next = name || actor.name.slice(0, 40);
  // Sirf woh credit jo khud ka naam tha: owner ne haath se kuch aur likha ho toh woh waisa hi rehta hai
  const recredit = (table: "packs" | "resources") =>
    db.prepare(`UPDATE ${table} SET credit = ?2 WHERE uploaded_by = ?1 AND credit IN (?3, ?4) AND credit <> ?2`).bind(actor.id, next, actor.credit, actor.name.slice(0, 40));
  try {
    const [r] = await db.batch([
      db.prepare("UPDATE users SET display_name = nullif(?2, '') WHERE id = ?1 AND coalesce(display_name, '') <> ?2").bind(actor.id, name),
      auditAfterChange(db, actor, { action: "user.public-name", targetType: "user", targetId: actor.id, targetLabel: actor.name, details: { from: actor.credit, to: next } }),
      recredit("packs"),
      recredit("resources"),
    ]);
    if (r.meta.changes) revalidateTag(CATALOG_TAG, "max");
  } catch (e) {
    if (isUnique(e, "index 'users_display_name'") || String(e).includes("users_display_name")) throw invalid("Someone already uses that name. Pick another one.");
    throw e;
  }
  return name;
}
