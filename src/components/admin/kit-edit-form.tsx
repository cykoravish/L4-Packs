"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { editKit } from "@/app/admin/uploads/actions";
import { Field, Segmented } from "@/components/site/form-bits";
import type { KitEdit } from "@/db/queries/review";
import { ImageError, savedImage, storeImage } from "@/lib/image-tools";
import { groupName, isGroupedKit, kits, pictureTypes, tutorialLevels, type KitGroup, type PictureType, type TutorialLevel } from "@/lib/kit-rules";
import { formatLength, parseLength } from "@/lib/pack-rules";
import { cn } from "@/lib/utils";
import { field, Group, LengthField, SaveBox } from "./form-steps";
import { GroupPick } from "./group-pick";
import { ImageField } from "./image-field";
import { CharacterPick, SourcePick, storeNewPhoto, type PickedCharacter } from "./title-pick";

type Props = { item: KitEdit; owner: boolean; groups: KitGroup[]; canManage: boolean; back: string; children?: React.ReactNode };

/** Ek kit item badlo (upload ke baad). File wahi rehti hai: galat file ho toh delete karke nayi upload. */
export function KitEditForm({ item, owner, groups, canManage, back, children }: Props) {
  const router = useRouter();
  const { kind } = item;
  const [draft, setDraft] = useState({
    title: item.title,
    artist: item.artist,
    groupId: item.groupId,
    level: item.level,
    pictureType: item.pictureType,
    source: item.source,
    character: item.character as PickedCharacter | null,
    credit: item.credit,
    length: kind === "tutorial" && item.seconds ? formatLength(item.seconds) : "",
    thumb: savedImage(item.image),
    allow: item.allowDuplicate,
    note: item.duplicateNote,
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Server bole ki naam pehle se hai: tab wajah / tick maango */
  const [twin, setTwin] = useState(item.allowDuplicate || item.duplicateNote !== "");
  const set = (next: Partial<typeof draft>) => {
    setDraft((d) => ({ ...d, ...next }));
    setError(null);
  };

  const titled = kind === "voice-line" || kind === "picture" ? kind : null;
  const tutorial = kind === "tutorial";
  const seconds = parseLength(draft.length);
  const todo = [
    !draft.title.trim() && "Type the name",
    kind === "music" && !draft.artist.trim() && "Type the artist",
    isGroupedKit(kind) && !draft.groupId && `Choose the ${groupName[kind].toLowerCase()}`,
    titled && !draft.source && "Pick the title",
    kind === "voice-line" && draft.source && !draft.character && "Pick the character",
    tutorial && draft.length && !seconds && "Fix the length",
    tutorial && !draft.thumb && "Add a thumbnail",
    owner && !tutorial && !draft.credit.trim() && "Type the credit",
  ].filter(Boolean) as string[];

  async function save() {
    if (busy || todo.length) return;
    setError(null);
    setBusy("Saving");
    try {
      const image = tutorial ? await storeImage(draft.thumb) : null;
      if (image) setDraft((d) => ({ ...d, thumb: { kind: "saved", src: image } }));
      const photo = await storeNewPhoto(draft.character);
      if (photo) setDraft((d) => ({ ...d, character: d.character && { ...d.character, photo: savedImage(photo) } }));
      const r = await editKit({
        id: item.id,
        version: item.version,
        title: draft.title,
        artist: draft.artist,
        groupId: draft.groupId,
        level: draft.level,
        pictureType: draft.pictureType,
        seconds,
        image,
        credit: draft.credit,
        sourceId: draft.source?.id ?? null,
        characterId: draft.character?.id ?? null,
        newCharacter: draft.character?.name ?? "",
        newCharacterImage: photo,
        allowDuplicate: draft.allow,
        duplicateNote: draft.note,
      });
      if (r.ok) return router.push(back);
      if (r.code === "duplicate") setTwin(true);
      setError(r.code === "duplicate" ? `${r.message} ${owner ? "Tick “Keep it anyway” to save it." : "Say why this one should be added too."}` : r.message);
    } catch (e) {
      setError(e instanceof ImageError ? e.message : "Couldn't reach the server. Check your connection and try again.");
    }
    setBusy(null);
  }

  return (
    <fieldset disabled={busy !== null} className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-4">
        {children && <div className={cn(kind === "picture" && "max-w-lg")}>{children}</div>}
        <div className="space-y-5 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 sm:p-5">
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <Field label={kind === "voice-line" ? "The line they say" : tutorial ? "Title" : "Name"} className={cn(kind !== "music" && "sm:col-span-2")}>
              <input value={draft.title} onChange={(e) => set({ title: e.target.value })} maxLength={120} className={field} />
            </Field>
            {kind === "music" && (
              <Field label="Artist">
                <input value={draft.artist} onChange={(e) => set({ artist: e.target.value })} maxLength={80} className={field} />
              </Field>
            )}
          </div>
          {isGroupedKit(kind) && <GroupPick kind={kind} groups={groups} value={draft.groupId} canAdd={canManage} onPick={(groupId) => set({ groupId })} />}
          {titled && (
            <div className="grid items-start gap-4 sm:grid-cols-2">
              <SourcePick use={titled} value={draft.source} onPick={(source) => set({ source, character: null })} />
              {draft.source && (
                <CharacterPick key={draft.source.id} use={titled} source={draft.source} owner={owner && item.status === "published"} optional={kind === "picture"} value={draft.character} onPick={(character) => set({ character })} />
              )}
            </div>
          )}
          <div className="grid items-start gap-4 sm:grid-cols-2">
            {kind === "picture" && (
              <Group label="Type">
                <Segmented value={draft.pictureType ?? ""} options={Object.entries(pictureTypes)} onChange={(v) => set({ pictureType: v as PictureType })} />
              </Group>
            )}
            {tutorial && (
              <>
                <ImageField label="Thumbnail" value={draft.thumb} onChange={(thumb) => set({ thumb })} frame="aspect-video w-full" sizes="420px" />
                <div className="min-w-0 space-y-4">
                  <Group label="Level">
                    <Segmented value={draft.level ?? ""} options={Object.entries(tutorialLevels)} onChange={(v) => set({ level: v as TutorialLevel })} />
                  </Group>
                  <div className="max-w-[220px]">
                    <LengthField value={draft.length} onChange={(length) => set({ length })} hint="Optional, like 12:40" />
                  </div>
                </div>
              </>
            )}
            {owner && !tutorial && (
              <Field label="Credit">
                <input value={draft.credit} onChange={(e) => set({ credit: e.target.value })} maxLength={40} className={field} />
              </Field>
            )}
          </div>
          {twin &&
            (owner ? (
              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl bg-amber-300/[0.07] p-3.5 text-[13px] text-white/90">
                <input type="checkbox" checked={draft.allow} onChange={(e) => set({ allow: e.target.checked })} className="size-4.5 accent-accent-400" />
                Keep it anyway, even if it is a duplicate
              </label>
            ) : (
              <Field label="Why should it be added too?" hint="Only needed for a duplicate. The owner reads this and decides.">
                <textarea value={draft.note} onChange={(e) => set({ note: e.target.value })} rows={2} maxLength={300} className={cn(field, "h-auto resize-y py-2.5")} />
              </Field>
            ))}
        </div>
      </div>
      <aside className="min-w-0 space-y-3 xl:sticky xl:top-[72px]">
        <SaveBox owner={owner} todo={todo} busy={busy} error={error} label="Save changes" ready={owner ? "Ready to save" : undefined} onSave={save} />
        <p className="px-1 text-[12.5px] leading-relaxed text-white/50">Wrong {tutorial ? "video" : "file"}? Delete this {kits[kind].one} and upload the right one.</p>
      </aside>
    </fieldset>
  );
}
