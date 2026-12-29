"use client";

import { useEffect, useState } from "react";
import { GraduationCap, LoaderCircle } from "lucide-react";
import { lookUpTutorial, saveTutorial } from "@/app/admin/upload/actions";
import { Field, Segmented } from "@/components/site/form-bits";
import { ImageError, storeImage, type PickedImage } from "@/lib/image-tools";
import { tutorialLevels, youtubeId, type KitGroup, type TutorialInfo, type TutorialLevel } from "@/lib/kit-rules";
import { parseLength } from "@/lib/pack-rules";
import { cn } from "@/lib/utils";
import { APPROVAL_NOTE, DEMO_NOTE, DoneCard, field, Group, LengthField, SaveBox } from "./form-steps";
import { GroupPick } from "./group-pick";
import { ImageField } from "./image-field";
import { KitNotes } from "./upload-notes";

/** Tutorial = YouTube link. Naam, channel aur thumbnail YouTube se apne aap (client, 5 Dec); video wahin se chalta hai. */

const start = {
  link: "",
  /** null = YouTube wala naam chalega */
  title: null as string | null,
  groupId: null as string | null,
  topicId: null as string | null,
  level: null as TutorialLevel | null,
  length: "",
  /** undefined = YouTube wala thumbnail */
  thumb: undefined as PickedImage | undefined,
};
type Draft = typeof start;
let kept: Draft | null = null;

type Found = { id: string; info: TutorialInfo | null; thumb: PickedImage; error: string | null };

/** Sabse badi thumbnail jo is video ki hai. Na ho toh YouTube 120px ki khaali image deta hai. */
function bestThumb(id: string): Promise<PickedImage> {
  const url = `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;
  return new Promise((done) => {
    const img = new Image();
    const end = (ok: boolean) => done({ kind: "remote", url: ok ? url : `https://i.ytimg.com/vi/${id}/hqdefault.jpg` });
    img.onload = () => end(img.naturalWidth > 200);
    img.onerror = () => end(false);
    img.referrerPolicy = "no-referrer";
    img.src = url;
  });
}

export function TutorialForm({ direct, groups, topics, canAddGroups }: { /** Bina approval ke live */ direct: boolean; groups: KitGroup[]; topics: KitGroup[]; canAddGroups: boolean }) {
  const [draft, setDraft] = useState<Draft>(() => kept ?? start);
  const [found, setFound] = useState<Found | null>(null);
  const [tries, setTries] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ title: string; text: string } | null>(null);
  useEffect(() => {
    // Save ho gaya aur "Another…" dabaye bina chale gaye: wapas aao toh form khaali mile
    kept = saved ? null : draft;
  }, [draft, saved]);
  const set = (next: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...next }));
    setError(null);
  };

  const id = youtubeId(draft.link);
  useEffect(() => {
    if (!id) return;
    let live = true;
    Promise.all([lookUpTutorial(`https://youtu.be/${id}`).catch(() => null), bestThumb(id)]).then(([r, thumb]) => {
      if (live) setFound({ id, info: (r?.ok && r.value) || null, thumb, error: r?.ok ? null : (r?.message ?? "Couldn't reach the server. Check your connection.") });
    });
    return () => {
      live = false;
    };
  }, [id, tries]);
  const video = found && found.id === id ? found : null;
  const info = video?.info ?? null;
  const title = draft.title ?? info?.title ?? "";
  const thumb = draft.thumb !== undefined ? draft.thumb : info ? video!.thumb : null;
  const seconds = parseLength(draft.length);

  const todo = [
    !draft.link.trim() && "Paste the YouTube link",
    draft.link.trim() && !id && "Fix the link",
    id && !video && "Reading the video",
    video?.error && "Use a video that works",
    info && !title.trim() && "Type the title",
    !draft.groupId && "Choose the app",
    !draft.topicId && "Choose the topic",
    !draft.level && "Choose the level",
    draft.length && !seconds && "Fix the length",
    info && !thumb && "Add a thumbnail",
  ].filter(Boolean) as string[];

  async function save() {
    if (busy || todo.length || !draft.groupId || !draft.topicId || !draft.level) return;
    setError(null);
    setBusy("Saving");
    try {
      const image = await storeImage(thumb);
      if (image) setDraft((d) => ({ ...d, thumb: { kind: "saved", src: image } })); // dobara save pe phir na jaaye
      const result = await saveTutorial({ link: draft.link, title, groupId: draft.groupId, topicId: draft.topicId, level: draft.level, seconds, image: image ?? "" });
      if (result.ok) {
        const live = result.value!.status === "published";
        setSaved({ title: live ? "Tutorial published" : "Tutorial sent for approval", text: `${title}. ${live ? DEMO_NOTE : APPROVAL_NOTE}` });
        // Agla tutorial aksar usi app ka hota hai. Level nahi: woh rehta tha toh saare 22 tutorials "Beginner" ban gaye
        setDraft((d) => ({ ...start, groupId: d.groupId }));
        setFound(null);
        window.scrollTo({ top: 0 });
      } else setError(result.message);
    } catch (e) {
      setError(e instanceof ImageError ? e.message : "Couldn't reach the server. Check your connection and try again.");
    }
    setBusy(null);
  }

  if (saved) return <DoneCard title={saved.title} text={saved.text} actions={[["Add another tutorial", () => setSaved(null)]]} />;

  return (
    <>
    <KitNotes kind="tutorial" bulk={false} />
    <fieldset disabled={busy !== null} className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-5 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 sm:p-5">
        <div>
          <Field label="YouTube link" hint={draft.link.trim() && !id ? "Paste a link to one YouTube video, not a channel or playlist." : undefined}>
            <input
              inputMode="url"
              value={draft.link}
              onChange={(e) => set({ link: e.target.value, title: null, thumb: undefined })}
              maxLength={300}
              placeholder="https://www.youtube.com/watch?v=…"
              className={cn(field, (video?.error || (draft.link.trim() && !id)) && "border-rose-400/50")}
            />
          </Field>
          {id && !video && (
            <p className="mt-2 flex items-center gap-2 text-[12.5px] text-white/60">
              <LoaderCircle className="size-3.5 animate-spin" /> Reading the video
            </p>
          )}
          {video?.error && (
            <p role="alert" className="mt-2 text-[12.5px] text-rose-200">
              {video.error}{" "}
              <button
                type="button"
                onClick={() => {
                  setFound(null);
                  setTries((n) => n + 1);
                }}
                className="text-white underline underline-offset-2"
              >
                Try again
              </button>
            </p>
          )}
        </div>

        {info && (
          <div className="grid items-start gap-4 border-t border-white/[0.06] pt-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <ImageField label="Thumbnail" hint="From YouTube. You can replace it." value={thumb} onChange={(t) => set({ thumb: t })} frame="aspect-video w-full" sizes="420px" />
            <div className="min-w-0 space-y-4">
              <Field label="Title" hint={info.channel ? `By ${info.channel} on YouTube` : undefined}>
                <textarea value={title} onChange={(e) => set({ title: e.target.value.replace(/\n/g, " ") })} rows={2} maxLength={120} className={cn(field, "h-auto resize-none py-2.5 leading-relaxed")} />
              </Field>
              <div className="max-w-[220px]">
                <LengthField value={draft.length} onChange={(length) => set({ length })} hint="Optional, like 12:40" />
              </div>
            </div>
          </div>
        )}

        <div className="space-y-5 border-t border-white/[0.06] pt-5">
          <GroupPick kind="tutorial" groups={groups} value={draft.groupId} canAdd={canAddGroups} onPick={(groupId) => set({ groupId })} />
          <GroupPick kind="topic" groups={topics} value={draft.topicId} canAdd={canAddGroups} onPick={(topicId) => set({ topicId })} />
          <div className="max-w-md">
            <Group label="Level">
              <Segmented value={draft.level ?? ""} options={Object.entries(tutorialLevels)} onChange={(v) => set({ level: v as TutorialLevel })} />
            </Group>
          </div>
        </div>
      </div>

      <aside className="min-w-0 space-y-3 xl:sticky xl:top-[72px]">
        <div className="flex items-start gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 text-[12.5px] leading-relaxed text-white/60">
          <GraduationCap className="mt-0.5 size-4 shrink-0 text-accent-300" />
          The video stays on YouTube and plays inside L4. Nothing is uploaded to our storage.
        </div>
        <SaveBox live={direct} todo={todo} busy={busy} error={error} label="Publish tutorial" onSave={save} />
      </aside>
    </fieldset>
    </>
  );
}
