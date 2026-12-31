import "server-only";
import type { Actor } from "@/lib/guard";
import { autoTitle } from "@/lib/pack-meta";
import { youtubeUrl } from "@/lib/kit-rules";
import { castName, fpsOptions, type PackInput } from "@/lib/pack-rules";
import { can, isOwner } from "@/lib/permissions";
import type { QuickData } from "@/lib/quick-edit";
import { getDb } from "../d1";
import { invalid } from "./clean";
import { updatePack } from "./packs";
import { getPackEdit } from "./review";
import { getSourceDetail, updateSource, type SourceTag } from "./sources";
import { forbidden, publishesDirect } from "./upload-common";

/**
 * Title aur pack ka edit seedha site ke page se. Rules wahi jo admin forms ke hain (updateSource, updatePack): browser se
 * sirf neeche ke kuch fields aate hain, baaki sab (files, character, publish) DB se.
 * Title: owner ya `content.manage`. Pack: owner koi bhi, uploader sirf apna; bina "Publish without approval" ke wapas approval mein.
 */
export async function getQuick(actor: Actor, kind: unknown, key: unknown): Promise<QuickData> {
  if (kind === "title") {
    const s = await loadTitle(actor, key);
    return {
      kind,
      values: { title: s.title, tag: s.tag ?? "", year: s.year, description: s.description, genres: s.genres, poster: s.poster, backdrop: s.backdrop },
      people: ["streamer", "kpop", "actor", "celebrity"].includes(s.categoryId),
      full: `/admin/sources/${s.slug}`,
    };
  }
  const p = await loadPack(actor, key);
  const owner = isOwner(actor);
  return {
    kind: "pack",
    values: { title: p.title, description: p.description, season: p.season, quality: p.quality, fps: p.fps, audio: p.audio, credit: p.credit, thumb: p.thumb, origin: p.origin && { ...p.origin, link: p.origin.link ?? "", rights: true } },
    version: p.version,
    label: `${cast(p) || "Pack"}, ${p.source.title}`,
    autoTitle: autoTitle(cast(p) || p.source.title, { type: p.type, scenepackType: p.scenepackType ?? undefined, customType: p.customType }),
    fpsOptions: fpsOptions(p.processing),
    fromYoutube: p.youtube !== null,
    anime: p.source.categoryId === "anime",
    owner,
    approval: !owner && !(await publishesDirect(await getDb(), actor)),
    full: owner ? `/admin/uploads/${p.ref}` : null,
  };
}

const cast = (p: { character: { name: string } | null; extras: { name: string }[] }) => castName([...(p.character ? [p.character] : []), ...p.extras].map((c) => c.name));

async function loadTitle(actor: Actor, key: unknown) {
  if (!can(actor, "content.manage")) throw forbidden("You don't have permission to edit titles.");
  const s = await getSourceDetail(String(key));
  if (!s) throw invalid("This title was deleted.");
  return s;
}

async function loadPack(actor: Actor, key: unknown) {
  const p = await getPackEdit(actor, Number(key) || 0, true);
  if (!p) throw forbidden("You can only edit your own packs.");
  return p;
}

export async function saveQuick(actor: Actor, body: Record<string, unknown>): Promise<string> {
  const v = (body.values && typeof body.values === "object" ? body.values : {}) as Record<string, never>;
  if (body.kind === "title") {
    const s = await loadTitle(actor, body.key);
    const { title, year, description, genres, poster, backdrop } = v;
    await updateSource(actor, s.slug, {
      ...{ title, year, description, genres, poster, backdrop },
      tag: (v.tag || null) as SourceTag | null,
      categoryId: s.categoryId,
      published: s.published,
      ref: s.ref,
      people: s.people,
    });
    return "Saved. The page updates in a few seconds.";
  }
  const p = await loadPack(actor, body.key);
  const input: PackInput = {
    ...p,
    title: v.title,
    description: v.description,
    season: v.season,
    quality: v.quality,
    fps: Number(v.fps),
    audio: v.audio ?? null,
    credit: v.credit,
    thumb: v.thumb,
    // Purana khula hua page origin nahi bhejta: tab jo likha hai wahi rahe
    origin: v.origin === undefined ? p.origin && { ...p.origin, link: p.origin.link ?? "", rights: true } : v.origin,
    sourceId: p.source.id,
    characterId: p.character?.id ?? null,
    newCharacter: p.character?.id ? "" : (p.character?.name ?? ""),
    extras: p.extras.map(({ id, name }) => ({ id, name })),
    newCharacterImage: p.character?.id ? null : (p.character?.image ?? null),
    youtube: p.youtube && { link: youtubeUrl(p.youtube.id), rights: true },
    typedLength: false,
    uploadId: null,
    clips: [],
    edit: { id: p.id, version: String(body.version), keepFiles: true },
  };
  const { status } = await updatePack(actor, input, true);
  return status === "pending" ? "Saved. It goes back on the site once the L4 team approves it." : "Saved. The page updates in a few seconds.";
}
