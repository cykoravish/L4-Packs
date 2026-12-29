import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { ActionError, type Actor } from "@/lib/guard";
import { isPreview } from "@/lib/media";
import { MAX_CLIPS } from "@/lib/pack-rules";
import { isOwner } from "@/lib/permissions";
import { signFile } from "@/lib/upload-core";
import { FILE_PATH } from "@/lib/upload-rules";
import { getDb } from "../d1";
import { invalid } from "./clean";

/**
 * Purane packs ke previews (client, 29 Dec): owner ek button dabata hai, uska browser R2 ki file (signed link) se chhota
 * silent video banata hai. Sirf R2 wale packs: Mega / Drive ki video browser nahi padh sakta, unka edit form mein chunte hain.
 */
const MISSING = `p.host = 'r2' AND p.uploaded_by IS NOT NULL AND p.deleted_at IS NULL AND p.status IN ('published', 'hidden', 'pending')
  AND (p.preview_url IS NULL OR EXISTS (SELECT 1 FROM pack_clips c WHERE c.pack_id = p.id AND c.preview_url IS NULL))`;

export type PreviewJob = { id: number; title: string; /** Poora video (combined / scenepack) */ file: string | null; /** Alag clips: sab, taaki montage bhi ban sake */ clips: { n: number; url: string; done: boolean }[]; needsPack: boolean };

export async function countMissingPreviews() {
  const r = await (await getDb()).prepare(`SELECT count(*) AS n FROM packs p WHERE ${MISSING}`).first<{ n: number }>();
  return r?.n ?? 0;
}

function ownerOnly(actor: Actor) {
  if (!isOwner(actor)) throw new ActionError("forbidden", "Only the owner can make previews.");
}

/** `skip`: is baar jo ho gaye ya jinki video yeh browser nahi chala paya */
export async function nextPreview(actor: Actor, skip: number[]): Promise<PreviewJob | null> {
  ownerOnly(actor);
  const db = await getDb();
  const p = await db
    .prepare(
      `SELECT p.id, coalesce(p.title, c.name, 'Pack') || ', ' || s.title || coalesce(' ' || p.season_label, '') AS title, p.file_key AS key, p.preview_url IS NULL AS needsPack
       FROM packs p JOIN sources s ON s.id = p.source_id LEFT JOIN characters c ON c.id = p.character_id
       WHERE ${MISSING} AND p.id NOT IN (SELECT value FROM json_each(?1)) ORDER BY p.status = 'published' DESC, p.id DESC LIMIT 1`,
    )
    .bind(JSON.stringify(Array.isArray(skip) ? skip.slice(0, 2000).map(Number) : []))
    .first<{ id: number; title: string; key: string | null; needsPack: number }>();
  if (!p) return null;
  const { env } = await getCloudflareContext({ async: true });
  if (p.key) return { id: p.id, title: p.title, file: `${FILE_PATH}?t=${await signFile(env, { key: p.key })}`, clips: [], needsPack: true };
  const { results } = await db.prepare("SELECT number AS n, preview_url IS NOT NULL AS done FROM pack_clips WHERE pack_id = ?1 ORDER BY number LIMIT ?2").bind(p.id, MAX_CLIPS).all<{ n: number; done: number }>();
  const base = `${FILE_PATH}?t=${await signFile(env, { pack: p.id })}`;
  return { id: p.id, title: p.title, file: null, clips: results.map((c) => ({ n: c.n, url: `${base}&n=${c.n}`, done: c.done === 1 })), needsPack: p.needsPack === 1 };
}

/** updated_at nahi badalta: jo edit form khula hai woh "changed in the meantime" na bole */
export async function savePreview(actor: Actor, packId: number, preview: string | null, clips: { n: number; src: string }[]): Promise<string> {
  ownerOnly(actor);
  if (preview !== null && !isPreview(preview)) throw invalid("The preview couldn't be used.");
  if (!Array.isArray(clips) || clips.length > MAX_CLIPS || clips.some((c) => !isPreview(String(c?.src)))) throw invalid("A clip preview couldn't be used.");
  const db = await getDb();
  await db.batch([
    db.prepare("UPDATE packs SET preview_url = coalesce(?2, preview_url) WHERE id = ?1 AND deleted_at IS NULL").bind(Number(packId) || 0, preview),
    db
      .prepare(
        `UPDATE pack_clips SET preview_url = j.src FROM (SELECT json_extract(value, '$.n') AS n, json_extract(value, '$.src') AS src FROM json_each(?2)) AS j
         WHERE pack_clips.pack_id = ?1 AND pack_clips.number = j.n`,
      )
      .bind(Number(packId) || 0, JSON.stringify(clips.map((c) => ({ n: Number(c.n), src: c.src })))),
  ]);
  return "Saved";
}
