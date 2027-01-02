"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Clapperboard, CloudUpload, Files, Film, FileVideo, Image as ImageIcon, Layers, Link2, MonitorPlay, Scissors } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { editPack } from "@/app/admin/uploads/actions";
import { checkDuplicates, savePack } from "@/app/admin/upload/actions";
import { Field, primaryBtn, Segmented } from "@/components/site/form-bits";
import { typeLabel, typePlural } from "@/lib/catalog";
import { frameImage, ImageError, savedImage, storeImage, type PickedImage } from "@/lib/image-tools";
import { autoTitle, clipNoun } from "@/lib/pack-meta";
import { clipPreview, montagePreview, packPreview, storePreview, within } from "@/lib/preview-maker";
import { youtubeId, youtubeUrl } from "@/lib/kit-rules";
import {
  belowMinimum,
  canBeFromYoutube,
  castName,
  formatLength,
  fpsOptions,
  kindName,
  linkHost,
  MAX_CLIPS,
  MAX_LINK_GB,
  MIN_INTRO_SECONDS,
  MIN_YOUTUBE_SECONDS,
  minimumClips,
  originProblem,
  PACK_TITLE_MAX,
  parseLength,
  processings,
  qualities,
  scenepackTypes,
  seasonKey,
  shortIntros,
  type ClipFormat,
  type DuplicatePack,
  type OriginInput,
  type PackEdit,
  type PackInput,
  type PackKind,
  type Processing,
  type Quality,
  type ScenepackType,
  type UploadSource,
} from "@/lib/pack-rules";
import { statusName } from "@/lib/review-rules";
import { addFiles, forgetUploads, removeUploads, useUploads, type UploadItem } from "@/lib/uploader";
import { uploadKinds } from "@/lib/upload-rules";
import { cn, countOf, formatGb, formatSize } from "@/lib/utils";
import { probeVideo, qualityOf, randomFrame, THUMB_W } from "@/lib/video-probe";
import { isYoutubeThumb } from "@/lib/youtube-thumb";
import { byName, FileUploads } from "./file-uploads";
import { APPROVAL_NOTE, Choice, DEMO_NOTE, DoneCard, field, Group, LengthField, SaveBox, Step } from "./form-steps";
import { ImageField, PickedPreview } from "./image-field";
import { PackBulk } from "./pack-bulk";
import { OriginField } from "./origin-field";
import { PackNotes } from "./upload-notes";
import { PreviewField } from "./preview-field";
import { CharacterPick, MoreCharacters, SourcePick, storeExtras, storeNewPhoto, type PickedCharacter } from "./title-pick";
import { noTrim, VideoTrim, type TrimState, type VideoFacts } from "./video-trim";
import { YoutubeLink, type YoutubeFound } from "./youtube-link";

/**
 * Pack upload form (client spec §5, docs/pack-system-spec.md): sirf wahi steps aur fields jo is pack pe lagte hain.
 * 1 kind → 2 type / processing → 3 combined ya separate (clip pack; intro mein "One intro" bhi) → 4 upload ya Mega / Drive link → 5 details.
 * Files chunte hi upload shuru ho jaati hain (lib/uploader.ts), save karte waqt sirf unki ids jaati hain.
 */

type StepId = "kind" | "style" | "format" | "method" | "details";
// "many": kai videos, har ek apna pack (pack-bulk.tsx). "youtube": link + original file, chaaho toh trim (client, 29 Dec)
type Method = "upload" | "link" | "many" | "youtube";

const spText: Record<ScenepackType, string> = {
  normal: "Every scene of the character, in story order.",
  parallel: "Matching moments lined up side by side.",
  custom: "Your own theme, like fight scenes or quiet moments.",
};
const procText: Record<Processing, string> = {
  raw: "Straight from the source, nothing added.",
  upscaled: "Resolution raised with an upscaler.",
  interpolated: "Frames added for a higher fps.",
  "upscaled-interpolated": "Both, for the cleanest slow motion.",
};

// "pack" = ek video, "pack-clips" = separate clips. Alag scope: format badalne pe files na milein
const VIDEO = "pack", CLIPS = "pack-clips", MANY = "pack-many", TUBE = "pack-youtube";
const CLIP_W = 480;

const start = {
  kind: null as PackKind | null,
  spType: null as ScenepackType | null,
  customType: "",
  title: "",
  processing: null as Processing | null,
  /** "single" = ek hi intro (server pe format null) */
  format: null as ClipFormat | "single" | null,
  method: null as Method | null,
  source: null as UploadSource | null,
  character: null as PickedCharacter | null,
  /** Usi video ke baaki characters */
  extras: [] as PickedCharacter[],
  season: "",
  audio: "" as "sub" | "dub" | "",
  quality: null as Quality | null,
  fps: null as number | null,
  clipCount: "",
  description: "",
  credit: "L4 Team",
  link: "",
  linkSize: "",
  linkUnit: "GB" as "MB" | "GB",
  length: "",
  thumb: null as PickedImage,
  /** Saved preview (edit). Naya upload wali file se khud banta hai; link wale pack mein `previewFile` se */
  preview: null as string | null,
  previewFile: null as File | null,
  /** Kis file se apne aap bhare: file badle toh yeh bhi badlein. null = haath se chune, tab kabhi nahi badalte */
  thumbFrom: null as File | null,
  qualityFrom: null as File | null,
  allow: false,
  note: "",
  /** Kisi aur ka content: asli creator ka credit (YouTube Clipper mein nahi, wahan channel hi credit hai) */
  origin: null as OriginInput | null,
  /** YouTube Clipper */
  ytLink: "",
  ytFound: null as YoutubeFound | null,
  ytRights: false,
  /** Chuni hui original file, trim se pehle. Jo upload hoti hai woh `facts.file` */
  ytFile: null as File | null,
  trim: noTrim as TrimState,
  facts: null as VideoFacts | null,
};
export type Draft = typeof start;

/** Link wale pack ka likha hua size, GB mein */
const linkGb = (d: Draft) => Number(d.linkSize) / (d.linkUnit === "MB" ? 1000 : 1);

const fromPack = (p: PackEdit): Draft => ({
  ...start,
  kind: p.type,
  spType: p.scenepackType,
  customType: p.customType,
  title: p.title,
  processing: p.processing,
  format: p.format ?? (p.type === "intro" ? "single" : null),
  method: p.youtube ? "youtube" : p.method,
  source: p.source,
  character: p.character,
  extras: p.extras,
  season: p.season,
  audio: p.audio ?? "",
  quality: p.quality,
  fps: p.fps,
  clipCount: p.clipCount ? String(p.clipCount) : "",
  description: p.description,
  credit: p.credit,
  link: p.link,
  linkSize: !p.linkGb ? "" : String(Number((p.linkGb < 1 ? p.linkGb * 1000 : p.linkGb).toFixed(3))),
  linkUnit: p.linkGb && p.linkGb < 1 ? "MB" : "GB",
  length: p.seconds ? formatLength(p.seconds) : "",
  thumb: savedImage(p.thumb),
  preview: p.preview,
  allow: p.allowDuplicate,
  note: p.duplicateNote,
  ytLink: p.youtube ? youtubeUrl(p.youtube.id) : "",
  ytFound: p.youtube && { info: p.youtube, thumb: savedImage(p.thumb) },
  ytRights: p.youtube !== null,
  origin: p.origin && { ...p.origin, link: p.origin.link ?? "", rights: true },
});

// Doosre admin page pe jaao toh upload chalta rehta hai, form bhi wahin ka wahin mile. Tab band / reload pe saaf.
let kept: Draft | null = null;

type Seen = { file: File; seconds: number | null; quality: Quality | null; size: string | null };
type Saved = { title: string; text: string; source: UploadSource };
/** `direct`: bina approval ke live ja sakta hai, `bulk`: ek saath kai videos */
export type UploadRights = { direct: boolean; bulk: boolean };

/** `edit`: maujooda pack badalna (My uploads, approvals). Files tab tak wahi jab tak "Replace" na dabao. */
export function PackForm({ owner, direct, bulk, edit, back = "/admin/uploads" }: UploadRights & { owner: boolean; edit?: PackEdit; back?: string }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(() => (edit ? fromPack(edit) : (kept ?? start)));
  const [replace, setReplace] = useState(false);
  const [editing, setEditing] = useState<StepId | null>(null);
  const [seen, setSeen] = useState<Seen | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<Saved | null>(null);
  useEffect(() => {
    // Save ho gaya aur "Another…" dabaye bina chale gaye: wapas aao toh form khaali mile
    if (!edit) kept = saved ? null : draft;
  }, [draft, edit, saved]);
  const set = (next: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...next }));
    setError(null);
  };

  const { kind, source, character } = draft;
  const format = draft.format === "single" ? null : draft.format;
  const separate = format === "separate";
  // Kai clips / intros ek pack mein: ginti lagti hai
  const counted = format !== null;
  const noun = kind ? clipNoun({ type: kind }) : "clip";
  // Separate clips link se: files unke folder mein hain, isliye ginti aur size likhne padte hain
  const folder = separate && draft.method === "link";
  // Edit ki files alag scope mein: naye pack ke form ki files se na milein
  const youtube = draft.method === "youtube";
  const scope = `${separate ? CLIPS : youtube ? TUBE : VIDEO}${edit ? `-${edit.ref}` : ""}`;
  const uploads = useUploads(scope).items;
  // Combined ↔ separate badla toh purani files kaam ki nahi, nayi chahiye
  const canKeep = edit?.method === "upload" && (youtube || draft.method === "upload") && separate === (edit.format === "separate");
  const keep = canKeep && !replace;
  const files = (youtube || draft.method === "upload") && !keep ? uploads : [];
  const video = separate ? null : (files[0]?.file ?? null);
  const host = linkHost(draft.link.trim());
  const canBulk = bulk && !edit && !separate;
  const fromTube = canBeFromYoutube({ type: kind, format });

  // ---------- Steps
  const styleDone = kind === "scenepack" ? draft.spType !== null && (draft.spType !== "custom" || draft.customType.trim().length > 1) : draft.processing !== null;
  const done: Record<StepId, boolean> = { kind: kind !== null, style: styleDone, format: draft.format !== null, method: draft.method !== null, details: false };
  const steps: StepId[] = !kind ? ["kind"] : kind === "scenepack" ? ["kind", "style", "method", "details"] : ["kind", "style", "format", "method", "details"];
  const firstOpen = steps.find((s) => !done[s]) ?? "details";
  const open = editing ?? firstOpen;
  const choose = (next: Partial<Draft>) => {
    set(next);
    setEditing(null); // agla adhoora step apne aap khulta hai
  };
  const step = (id: StepId) => ({ n: steps.indexOf(id) + 1, open: open === id, done: done[id], onEdit: () => setEditing(id) });
  const reached = (id: StepId) => steps.includes(id) && (done[id] || steps.indexOf(id) <= steps.indexOf(firstOpen));

  // ---------- Video se length, resolution aur thumbnail
  const sample = files.length ? (separate ? byName(files)[0].file : files[0].file) : null;
  useEffect(() => {
    if (!sample) return;
    let live = true;
    probeVideo(sample, separate ? CLIP_W : THUMB_W).then(async (p) => {
      // Clip ka apna thumbnail chhota hota hai, pack ke liye bada frame
      const frame = separate && p.frame ? ((await randomFrame(sample, THUMB_W)) ?? p.frame) : p.frame;
      if (!live) return;
      setSeen({ file: sample, seconds: p.seconds, quality: qualityOf(p), size: p.width ? `${p.width} × ${p.height}` : null });
      setDraft((d) => {
        const thumb = !d.thumb || (d.thumbFrom !== null && d.thumbFrom !== sample);
        const quality = !d.quality || (d.qualityFrom !== null && d.qualityFrom !== sample);
        const guess = qualityOf(p);
        return {
          ...d,
          ...(thumb && frame && { thumb: frameImage(frame), thumbFrom: sample }),
          ...(quality && guess && { quality: guess, qualityFrom: sample }),
        };
      });
    });
    return () => {
      live = false;
    };
  }, [sample, separate]);
  // ---------- Preview video: file chunte hi banna shuru, upload chalte chalte taiyaar ho jaata hai
  const sorted = separate ? byName(files) : files;
  const clipKey = separate ? sorted.map((f) => f.id).join() : "";
  useEffect(() => {
    if (clipKey) for (const f of byName(uploads)) void clipPreview(f.file);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sirf files badlein tab, upload ke har progress pe nahi
  }, [clipKey]);
  const previewFile = draft.method === "link" ? draft.previewFile : video;
  const previewJob = previewFile ? packPreview(previewFile) : separate && sorted.length ? montagePreview(sorted.map((f) => f.file)) : null;
  // YouTube wali file ki list hum khud padh chuke hain (lib/mp4-cut.ts): browser na chala paaye tab bhi length pata hai
  const facts = draft.facts && draft.facts.file === video ? draft.facts : null;
  const readLength = video && seen?.file === video ? (seen.seconds ?? facts?.seconds ?? null) : null;
  const typedLength = video !== null && seen?.file === video && readLength === null;
  // YouTube: resolution wahi jo file mein hai, haath se nahi (client §30: "no false 4K")
  const measured = youtube && video ? (facts ?? (seen?.file === video && seen.size ? { quality: seen.quality, size: seen.size } : null)) : null;
  const askLength = draft.method === "link" || typedLength;
  const seconds = keep ? edit.seconds : separate && !folder ? null : askLength ? parseLength(draft.length) : readLength;

  const fromFile = youtube && !keep && (measured !== null || seen?.file !== video || !video);
  // Save aur dikhana dono isi se: pehle haath se chuna "4K" file wali value ko na dabaye. YouTube video REMUX nahi hoti
  const quality = measured ? measured.quality : youtube && !keep && draft.quality === "REMUX" ? null : draft.quality;

  // ---------- Duplicate check
  const query =
    source && character && (kind === "clippack" ? host !== null : styleDone)
      ? JSON.stringify([source.id, character.id, character.name, kind, draft.spType, draft.spType === "custom" ? draft.customType.trim().toLowerCase() : "", seasonKey(draft.season), draft.method === "link" && host ? draft.link.trim() : ""])
      : null;
  const [checked, setChecked] = useState<{ query: string; list: DuplicatePack[] } | null>(null);
  const [checkAgain, setCheckAgain] = useState(0);
  useEffect(() => {
    if (!query) return;
    let live = true;
    const [sourceId, characterId, newCharacter, type, scenepackType, customType, season, link] = JSON.parse(query);
    const timer = setTimeout(async () => {
      const r = await checkDuplicates({ packId: edit?.id, sourceId, characterId, newCharacter, type, scenepackType, customType, season, link }).catch(() => null);
      // Fail ho toh chup: save karte waqt server phir bhi check karta hai
      if (live && r?.ok) setChecked({ query, list: r.value ?? [] });
    }, 400);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [query, checkAgain, edit?.id]);
  const twins = checked && checked.query === query ? checked.list : [];
  const twinsOk = !twins.length || (owner ? draft.allow : draft.note.trim().length > 4);

  // ---------- Client ke minimums (§31), server bhi yahi check karta hai. Purane pack ki wahi file ho toh nahi
  const clipCount = separate && !folder ? files.length : Number(draft.clipCount);
  const untouched = edit !== undefined && edit.type === kind && !(edit.youtube && !youtube) && (keep || (draft.method === "link" && draft.link.trim() === edit.link && seconds === edit.seconds && clipCount === edit.clipCount));
  const short = kind && !untouched && (!counted || clipCount > 0) ? belowMinimum({ type: kind, format, seconds, clips: clipCount, youtube }) : null;

  // ---------- Kahan jaayega: live ya approval. Jo hum khud check nahi kar sakte woh owner dekhta hai
  const checkBy = draft.method === "link" ? "The owner checks packs behind a link first." : typedLength ? "The owner checks the length first." : twins.length ? "The owner checks duplicates first." : source && !source.published ? "This title waits for the owner's approval." : null;
  const live = owner || (direct && !checkBy);

  // ---------- Kya bacha hai
  const unsent = files.filter((f) => f.state !== "done");
  const total = files.reduce((n, f) => n + f.file.size, 0);
  const sent = files.reduce((n, f) => n + f.sent, 0);
  const missing = [
    !source && "Pick the title",
    source && !character && (source.people ? "Name the role or moment" : "Pick the character"),
    !twinsOk && (owner ? "Confirm the duplicate" : "Say why the duplicate should be added"),
    !quality && !fromFile && "Choose the resolution",
    !draft.fps && "Choose the fps",
    counted && (folder || !separate) && !(Number(draft.clipCount) > 0) && (kind === "intro" ? "Type how many intros" : "Type the clip count"),
    youtube && (!draft.ytLink.trim() ? "Paste the YouTube link" : !youtubeId(draft.ytLink) ? "Fix the YouTube link" : draft.ytFound?.info.id !== youtubeId(draft.ytLink) && "Wait for the YouTube video, or use another link"),
    youtube && !draft.ytRights && "Confirm that you may use this video",
    youtube && !keep && draft.ytFile && !files.length && "Choose the full video or a cut",
    measured && !measured.quality && "Use a video in 1080p or higher",
    (draft.method === "upload" || (youtube && !draft.ytFile)) && !keep && !files.length && (separate ? `Add the ${noun} files` : youtube ? "Add the original video file" : "Add the video file"),
    separate && files.length > MAX_CLIPS && `Remove ${noun}s, the limit is ${MAX_CLIPS}`,
    unsent.some((f) => f.state === "error") && "Fix or remove the failed files",
    unsent.length > 0 && !unsent.some((f) => f.state === "error") && `Wait for the upload (${Math.floor((sent / total) * 100)}%)`,
    draft.method === "link" && !host && "Paste a Mega or Google Drive link",
    draft.method === "link" && (!(linkGb(draft) > 0) ? "Type the size" : linkGb(draft) > MAX_LINK_GB && `${formatGb(linkGb(draft))} is too big for one pack. Is it MB?`),
    video !== null && seen?.file !== video && "Reading the video",
    askLength && !seconds && (!folder || draft.length !== "") && (folder ? "Fix the length" : "Type the length"),
    short && (counted && clipCount < minimumClips(kind!) ? `Add at least ${minimumClips(kind!)} ${noun}s` : `Use a longer video, at least ${kind === "intro" ? `${MIN_INTRO_SECONDS} seconds` : youtube ? `${MIN_YOUTUBE_SECONDS} seconds` : "1 minute"}`),
    owner && !draft.credit.trim() && "Type the credit",
    !youtube && draft.origin && originProblem(draft.origin),
  ].filter(Boolean) as string[];
  const stepsDone = kind !== null && steps.slice(0, -1).every((s) => done[s]);
  const todo = !kind ? ["Choose what you are uploading"] : !stepsDone ? ["Finish the steps first"] : missing;

  async function save() {
    if (busy || todo.length || !kind || !source || !character || !quality || !draft.fps || !draft.method) return;
    setError(null);
    setBusy("Saving");
    try {
      const thumb = await storeImage(draft.thumb);
      if (thumb) setDraft((d) => ({ ...d, thumb: { kind: "saved", src: thumb } })); // dobara save pe phir upload na ho
      const photo = await storeNewPhoto(character);
      if (photo) setDraft((d) => ({ ...d, character: d.character && { ...d.character, photo: savedImage(photo) } }));
      const extras = await storeExtras(draft.extras);
      if (extras !== draft.extras) setDraft((d) => ({ ...d, extras }));
      const list = byName(files);
      const clips = separate && !folder ? await clipDetails(list, noun, setBusy) : [];
      if (previewJob) setBusy("Finishing the preview");
      const preview = previewJob ? await storePreview(await within(previewJob, 90_000)) : draft.preview;
      setBusy("Saving");
      const input: PackInput = {
        type: kind,
        title: draft.title,
        scenepackType: draft.spType,
        customType: draft.customType,
        processing: draft.processing,
        format,
        method: draft.method === "link" ? "link" : "upload",
        sourceId: source.id,
        characterId: character.id,
        newCharacter: character.name,
        newCharacterImage: photo,
        extras: extras.map(({ id, name, image }) => ({ id, name, image: id === null ? image : null })),
        season: draft.season,
        audio: draft.audio || null,
        quality,
        fps: draft.fps,
        clipCount: Number(draft.clipCount),
        description: draft.description,
        credit: draft.credit,
        thumb: thumb ?? "",
        preview,
        seconds,
        typedLength,
        link: draft.link,
        linkGb: linkGb(draft),
        uploadId: separate ? null : (list[0]?.uploadId ?? null),
        clips,
        allowDuplicate: draft.allow,
        duplicateNote: draft.note,
        youtube: youtube ? { link: draft.ytLink, rights: draft.ytRights } : null,
        origin: youtube ? null : draft.origin,
      };
      if (edit) {
        const r = await editPack({ ...input, edit: { id: edit.id, version: edit.version, keepFiles: keep } });
        if (r.ok) {
          forgetUploads(files.map((f) => f.id));
          return router.push(back);
        }
        setError(r.message);
        setCheckAgain((n) => n + 1);
        return setBusy(null);
      }
      const result = await savePack(input);
      if (result.ok) {
        forgetUploads(files.map((f) => f.id));
        const published = result.value!.status === "published";
        setSaved({ title: published ? "Pack saved as published" : "Sent for approval", text: `${castName([character, ...draft.extras].map((c) => c.name))}, ${source.title}. ${styleName}. ${published ? DEMO_NOTE : APPROVAL_NOTE}`, source });
        // Agla pack aksar usi title ka hota hai: choices rehne do, sirf is pack ki cheezein saaf (fps bhi: purana reh jaaye toh galat publish ho sakta hai)
        setDraft((d) => ({ ...d, character: null, extras: [], preview: null, previewFile: null, title: "", season: "", fps: null, clipCount: "", description: "", link: "", linkSize: "", length: "", thumb: null, thumbFrom: null, allow: false, note: "", ytLink: "", ytFound: null, ytRights: false, ytFile: null, trim: noTrim, facts: null, origin: null }));
        setSeen(null);
        window.scrollTo({ top: 0 });
      } else {
        setError(result.message);
        setCheckAgain((n) => n + 1); // isi beech kisi ne wahi pack daal diya ho
      }
    } catch (e) {
      setError(e instanceof ImageError ? e.message : "Couldn't reach the server. Check your connection and try again.");
    }
    setBusy(null);
  }

  const styleName = kind && styleDone ? kindName({ type: kind, scenepackType: draft.spType, customType: draft.customType.trim(), processing: draft.processing }) : "";

  if (saved)
    return (
      <DoneCard
        title={saved.title}
        text={saved.text}
        actions={[
          [`${kind === "intro" ? "More intros" : "Another pack"} for ${saved.source.title}`, () => setSaved(null)],
          [
            "Different title",
            () => {
              setDraft(start);
              setSaved(null);
            },
          ],
        ]}
      />
    );

  const many = draft.method === "many";
  return (
    <>
    <PackNotes kind={kind} format={draft.format} youtube={youtube} />
    <fieldset disabled={busy !== null} className={cn("grid min-w-0 items-start gap-4", !(many && open === "details") && "xl:grid-cols-[minmax(0,1fr)_300px]")}>
      <ol className="min-w-0 space-y-3">
        <Step {...step("kind")} title="What are you uploading?" summary={kind && typeLabel[kind]}>
          <div className="grid gap-2.5 sm:grid-cols-3">
            <Choice on={kind === "scenepack"} icon={<Film />} title="ScenePack" text="One complete video of a character's scenes. Always raw footage." onClick={() => choose({ kind: "scenepack", format: null, processing: null })} />
            <Choice on={kind === "clippack"} icon={<Scissors />} title="Clip Pack" text="Short clips, raw or processed, as one video or as separate files." onClick={() => choose({ kind: "clippack", spType: null, ...(draft.kind !== "clippack" && { method: null }), ...(draft.format === "single" && { format: null }) })} />
            <Choice on={kind === "intro"} icon={<Clapperboard />} title="Intro" text="Opening or intro videos, one or several. Raw, upscaled or interpolated." onClick={() => choose({ kind: "intro", spType: null, ...(youtube && { method: null }) })} />
          </div>
        </Step>

        {reached("style") && (
          <Step {...step("style")} title={kind === "scenepack" ? "ScenePack type" : "Processing"} summary={kind === "scenepack" ? (draft.spType === "custom" ? draft.customType.trim() : scenepackTypes[draft.spType ?? "normal"]) : processings[draft.processing ?? "raw"]}>
            {kind === "scenepack" ? (
              <>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {(Object.keys(scenepackTypes) as ScenepackType[]).map((t) => (
                    <Choice
                      key={t}
                      on={draft.spType === t}
                      title={scenepackTypes[t]}
                      text={spText[t]}
                      onClick={() => {
                        if (t !== "custom") return choose({ spType: t });
                        set({ spType: t });
                        setEditing("style"); // naam likhte hi step band na ho jaaye
                      }}
                    />
                  ))}
                </div>
                {draft.spType === "custom" && (
                  <div className="mt-3 flex flex-wrap items-end gap-2.5">
                    <Field label="Name your type" className="min-w-[200px] flex-1">
                      <input value={draft.customType} onChange={(e) => set({ customType: e.target.value })} onKeyDown={(e) => e.key === "Enter" && styleDone && setEditing(null)} maxLength={32} placeholder="Fight scenes" className={field} autoFocus />
                    </Field>
                    <button type="button" disabled={!styleDone} onClick={() => setEditing(null)} className={cn(primaryBtn, "h-11")}>
                      Continue <ArrowRight className="size-4" />
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {(Object.keys(processings) as Processing[]).map((p) => (
                  <Choice key={p} on={draft.processing === p} title={processings[p]} text={procText[p]} onClick={() => choose({ processing: p, ...(draft.fps && !fpsOptions(p).includes(draft.fps) && { fps: null }) })} />
                ))}
              </div>
            )}
          </Step>
        )}

        {reached("format") && (
          <Step {...step("format")} title={kind === "intro" ? "How many intros?" : "How are the clips delivered?"} summary={draft.format === "single" ? "One intro" : separate ? `Separate ${noun}s` : "One combined video"}>
            <div className={cn("grid gap-2.5 sm:grid-cols-2", kind === "intro" && "lg:grid-cols-3")}>
              {kind === "intro" && <Choice on={draft.format === "single"} icon={<Clapperboard />} title="One intro" text="One video with one intro." onClick={() => choose({ format: "single" })} />}
              <Choice on={draft.format === "combined"} icon={<FileVideo />} title="One combined video" text={`${kind === "intro" ? "Several intros" : "All clips"} in one file. Editors download the whole video.`} onClick={() => choose({ format: "combined" })} />
              <Choice on={separate} icon={<Layers />} title={`Separate ${noun}s`} text={`Each ${noun} is its own file, on L4 or in a Mega / Drive folder.`} onClick={() => choose({ format: "separate", ...((youtube || draft.method === "many") && { method: null }) })} />
            </div>
          </Step>
        )}

        {reached("method") && (
          <Step {...step("method")} title="Where are the files?" summary={draft.method === "link" ? "Mega or Google Drive link" : youtube ? "YouTube video, with the original file" : many ? "Several videos at once" : "Upload to L4"}>
            <div className={cn("grid gap-2.5 sm:grid-cols-2", canBulk !== fromTube && "lg:grid-cols-3")}>
              <Choice on={draft.method === "upload"} icon={<CloudUpload />} title="Upload to L4" text={separate ? `Editors pick ${noun}s on L4, grab one, or get a ZIP.` : "Files go to our storage, in original quality."} onClick={() => choose({ method: "upload" })} />
              <Choice
                on={draft.method === "link"}
                icon={<Link2 />}
                title="Mega or Google Drive link"
                text={separate ? "Editors get your folder link on our download page. No picker or ZIP on L4." : "The files stay where they are. Editors still go through our download page."}
                onClick={() => choose({ method: "link" })}
              />
              {fromTube && <Choice on={youtube} icon={<MonitorPlay />} title="YouTube video" text="Paste the link, add the original file, use all of it or trim it. The channel gets the credit." onClick={() => choose({ method: "youtube", ...(!edit && { quality: null, qualityFrom: null }) })} />}
              {canBulk && <Choice on={many} icon={<Files />} title="Several videos at once" text={`Each video becomes its own ${kind ? typeLabel[kind] : "pack"}, with its own character and name.`} onClick={() => choose({ method: "many" })} />}
            </div>
          </Step>
        )}

        {reached("details") && many && kind && (
          <Step {...step("details")} title={`${typePlural[kind]} and details`}>
            <PackBulk
              draft={draft}
              kind={kind}
              scope={MANY}
              owner={owner}
              direct={direct}
              onChange={set}
              onDone={(title, text) => {
                if (source) setSaved({ title, text, source });
                set({ origin: null }); // agli baar ke videos kisi aur ke ho sakte hain
                window.scrollTo({ top: 0 });
              }}
            />
          </Step>
        )}

        {reached("details") && !many && (
          <Step {...step("details")} title="Pack details">
            <div className="grid items-start gap-4 sm:grid-cols-2">
              <SourcePick use="pack" value={source} onPick={(s) => set({ source: s, character: null, extras: [], audio: "", allow: false, note: "" })} />
              {source && (
                <div className="min-w-0">
                  <CharacterPick key={source.id} use="pack" source={source} owner={owner} value={character} onPick={(c) => set({ character: c, ...(c?.name !== character?.name && { allow: false, note: "" }) })} />
                  {character && <MoreCharacters source={source} owner={owner} main={character} value={draft.extras} onChange={(extras) => set({ extras })} />}
                </div>
              )}
              {source && character && kind && (
                <Field label="Pack title" hint="Optional. Without one it is named like the example.">
                  <input value={draft.title} onChange={(e) => set({ title: e.target.value })} maxLength={PACK_TITLE_MAX} placeholder={autoTitle(castName([character, ...draft.extras].map((c) => c.name)), { type: kind, scenepackType: draft.spType ?? undefined, customType: draft.customType.trim() })} className={field} />
                </Field>
              )}
              <Field label="Season / episode" hint="Like S1 EP2, S2 or Chapter 3. Leave it empty for films.">
                <input value={draft.season} onChange={(e) => set({ season: e.target.value, allow: false, note: "" })} maxLength={24} placeholder="Optional" className={field} />
              </Field>
              {source?.categoryId === "anime" && (
                <Group label="Audio">
                  <Segmented value={draft.audio} options={[["", "None"], ["sub", "Sub"], ["dub", "Dub"]]} onChange={(v) => set({ audio: v as Draft["audio"] })} />
                </Group>
              )}
            </div>

            {twins.length > 0 && <Twins list={twins} owner={owner} allow={draft.allow} note={draft.note} onAllow={(allow) => set({ allow })} onNote={(note) => set({ note })} />}

            <div className="mt-5 border-t border-white/[0.06] pt-5">
              {draft.method === "link" ? (
                <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_160px_120px]">
                  <Field label={folder ? "Folder link" : "Link"} hint={draft.link && !host ? "Only Mega or Google Drive links work." : "Make sure anyone with the link can open it."}>
                    <input inputMode="url" value={draft.link} onChange={(e) => set({ link: e.target.value })} maxLength={500} placeholder="https://mega.nz/folder/…" className={cn(field, draft.link && !host && "border-rose-400/50")} />
                  </Field>
                  <Field label="Size">
                    <span className="grid grid-cols-[minmax(0,1fr)_72px] gap-1.5">
                      <input
                        inputMode="decimal"
                        value={draft.linkSize}
                        onChange={(e) => set({ linkSize: e.target.value.replace(",", ".").replace(/[^\d.]/g, "").slice(0, 7) })}
                        placeholder={draft.linkUnit === "MB" ? "700" : "3.8"}
                        className={field}
                      />
                      <select aria-label="MB or GB" value={draft.linkUnit} onChange={(e) => set({ linkUnit: e.target.value as Draft["linkUnit"] })} className={cn(field, "px-2")}>
                        <option>MB</option>
                        <option>GB</option>
                      </select>
                    </span>
                  </Field>
                  <LengthField value={draft.length} onChange={(length) => set({ length })} hint={folder ? "All clips, optional" : undefined} />
                </div>
              ) : (
                <>
                  {youtube && (
                    <div className="mb-5">
                      <YoutubeLink
                        link={draft.ytLink}
                        found={draft.ytFound}
                        rights={draft.ytRights}
                        onLink={(ytLink) => set({ ytLink, ...(youtubeId(ytLink) !== youtubeId(draft.ytLink) && { ytRights: false }) })}
                        onFound={(ytFound) =>
                          // Haath se chuna thumbnail nahi badalta; video ka frame ya pichhli YouTube wali tasveer badal jaati hai
                          setDraft((d) => ({ ...d, ytFound, ...((!d.thumb || d.thumbFrom || isYoutubeThumb(d.thumb)) && { thumb: ytFound.thumb, thumbFrom: null }) }))
                        }
                        onRights={(ytRights) => set({ ytRights })}
                      />
                    </div>
                  )}
                  <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[12.5px]">
                    <p className="font-medium text-white/75">{separate ? "Clip files" : youtube ? "Original video file" : "Video file"}</p>
                    {canKeep && replace && (
                      <button type="button" onClick={() => setReplace(false)} className="text-white/60 underline underline-offset-2 hover:text-white">
                        Keep the current {separate ? "clips" : "file"}
                      </button>
                    )}
                  </div>
                  {keep && (
                    <div className="flex items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] py-2.5 pr-2.5 pl-3.5">
                      {separate ? <Layers className="size-4 shrink-0 text-accent-300" /> : <FileVideo className="size-4 shrink-0 text-accent-300" />}
                      <p className="min-w-0 flex-1 text-[13px] text-white/90">
                        {separate ? `${edit.clipCount} clips` : "Current video"}
                        <span className="text-white/55">, {[formatSize(edit.size), edit.seconds && formatLength(edit.seconds)].filter(Boolean).join(", ")}</span>
                      </p>
                      <button type="button" onClick={() => setReplace(true)} className="h-9 shrink-0 rounded-lg border border-white/12 px-3 text-[12.5px] text-white/85 transition-colors hover:border-white/30 hover:text-white">
                        Replace
                      </button>
                    </div>
                  )}
                  {/* key: combined ↔ separate badle toh purane adhoore uploads ki list bhi badle */}
                  {!keep && youtube && !files.length ? (
                    draft.ytFile && kind ? (
                      <VideoTrim
                        file={draft.ytFile}
                        kind={kind}
                        value={draft.trim}
                        onChange={(trim) => set({ trim })}
                        onUse={(file, facts) => {
                          set({ facts, ...(facts?.quality && { quality: facts.quality, qualityFrom: file }), ...(facts?.fps && fpsOptions(draft.processing).includes(facts.fps) && { fps: facts.fps }) });
                          addFiles(scope, "pack-video", [file]);
                        }}
                        onRemove={() => set({ ytFile: null, trim: noTrim, facts: null })}
                      />
                    ) : (
                      <PickVideo onPick={(ytFile) => set({ ytFile, trim: noTrim, facts: null })} />
                    )
                  ) : null}
                  {!keep && youtube && files.length > 0 && draft.ytFile && (
                    <button type="button" onClick={() => removeUploads(files.map((f) => f.id))} className="mb-2 text-[12.5px] text-white/60 underline underline-offset-2 hover:text-white">
                      Change the cut or the file
                    </button>
                  )}
                  {!keep && (!youtube || files.length > 0) && <FileUploads key={scope} scope={scope} kind={separate ? "clip" : "pack-video"} multiple={separate} label={separate ? "Choose or drop all the clips" : "Choose or drop the video"} />}
                  {!keep && separate && <p className="mt-2 text-[11.5px] text-white/45">{canKeep ? "The new clips take the place of all the old ones. " : ""}Clips are numbered by file name.</p>}
                  {askLength && (
                    <div className="mt-4 max-w-[220px]">
                      <LengthField value={draft.length} onChange={(length) => set({ length })} hint="Your browser can't read this video, so type it." />
                    </div>
                  )}
                </>
              )}
              {short && !(youtube && !files.length) && (
                <p role="alert" className="mt-3 rounded-xl bg-rose-400/10 px-3 py-2.5 text-[12.5px] leading-relaxed text-rose-200">
                  {short}
                </p>
              )}
            </div>

            <div className="mt-5 grid items-start gap-4 border-t border-white/[0.06] pt-5 sm:grid-cols-2">
              <Group label="Resolution">
                {fromFile ? (
                  <p className={cn("flex h-11 items-center rounded-xl border border-white/10 bg-[#0f1011] px-3.5 text-[13.5px]", measured && !measured.quality && "border-rose-400/50 text-rose-200")}>
                    {measured && (measured.quality ?? "Too small")}
                    <span className={cn("text-white/50", measured && "ml-1.5")}>{measured ? `(${measured.size}, from the file)` : "Read from your file"}</span>
                  </p>
                ) : (
                  <Segmented value={quality ?? ""} options={qualities.filter((q) => !youtube || q !== "REMUX").map((q) => [q, q])} onChange={(v) => set({ quality: v as Quality, qualityFrom: null })} />
                )}
              </Group>
              <Group label={draft.processing?.includes("interpolated") ? "Fps after interpolation" : "Fps"}>
                <Segmented value={String(draft.fps ?? "")} options={fpsOptions(draft.processing).map((f) => [String(f), String(f)])} onChange={(v) => set({ fps: Number(v) })} />
              </Group>
              {counted && (folder || !separate) && (
                <Field label={kind === "intro" ? "Number of intros" : "Clip count"}>
                  <input inputMode="numeric" value={draft.clipCount} onChange={(e) => set({ clipCount: e.target.value.replace(/\D/g, "").slice(0, 4) })} placeholder={kind === "intro" ? "5" : "40"} className={field} />
                </Field>
              )}
              {owner && (
                <Field label="Credit">
                  <input value={draft.credit} onChange={(e) => set({ credit: e.target.value })} maxLength={40} className={field} />
                </Field>
              )}
              {!youtube && <OriginField value={draft.origin} onChange={(origin) => set({ origin })} className="sm:col-span-2" />}
              <div className="sm:col-start-1">
                <ImageField label="Thumbnail (optional)" hint="Wide, 16:9. Filled in from the video when possible, else the title's own picture is used." value={draft.thumb} onChange={(thumb) => set({ thumb, thumbFrom: null })} frame="aspect-video w-full" sizes="420px" />
                {sample && <FrameButton file={sample} onFrame={(thumb) => set({ thumb, thumbFrom: sample })} />}
                <PreviewField job={previewJob} saved={draft.preview} onPick={draft.method === "link" ? (previewFile) => set({ previewFile }) : undefined} />
              </div>
              <Field label="Description">
                <textarea value={draft.description} onChange={(e) => set({ description: e.target.value })} rows={5} maxLength={400} placeholder="Optional. What is in it: the arc, the fights, no subtitles…" className={cn(field, "h-auto min-h-32 resize-y py-2.5 leading-relaxed")} />
              </Field>
            </div>
          </Step>
        )}
      </ol>

      <aside className={cn("min-w-0 space-y-3 xl:sticky xl:top-[72px]", many && open === "details" && "hidden")}>
        <div className="overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02]">
          <div className="relative aspect-video bg-white/[0.04] max-xl:hidden">
            {draft.thumb ? (
              <PickedPreview image={draft.thumb} sizes="300px" />
            ) : (
              <span className="absolute inset-0 grid place-items-center text-white/25">
                <ImageIcon className="size-7" />
              </span>
            )}
          </div>
          <div className="p-4">
            <p className="truncate text-[14.5px] font-semibold">{character ? castName([character, ...draft.extras].map((c) => c.name)) : "No character yet"}</p>
            <p className="truncate text-[12.5px] text-white/55">{[source?.title ?? "No title yet", draft.season.trim()].filter(Boolean).join(", ")}</p>
            <p className="mt-2.5 text-[12.5px] leading-relaxed text-white/60">
              {[
                styleName,
                quality,
                draft.fps && `${draft.fps} fps`,
                separate && !folder
                  ? (keep ? edit.clipCount : files.length) > 0 && countOf(keep ? edit.clipCount : files.length, `separate ${noun}`)
                  : Number(draft.clipCount) > 0 && counted && countOf(Number(draft.clipCount), `${folder ? "separate " : ""}${noun}`),
                draft.method === "link" ? linkGb(draft) > 0 && formatGb(linkGb(draft)) : (keep ? edit.size : total) > 0 && formatSize(keep ? edit.size : total),
                seconds && formatLength(seconds),
              ]
                .filter(Boolean)
                .join(", ")}
            </p>
          </div>
        </div>

        <SaveBox live={live} note={direct && checkBy ? checkBy : undefined} todo={todo} busy={busy} error={error} label={edit ? "Save changes" : `Publish ${kind === "intro" ? "intro" : "pack"}`} ready={edit && owner ? "Ready to save" : undefined} onSave={save} />
      </aside>
    </fieldset>
    </>
  );
}

/* ---------------- Pieces ---------------- */

/** YouTube Clipper: file chunte hi upload nahi hoti, pehle trim ka mauka */
function PickVideo({ onPick }: { onPick: (f: File) => void }) {
  const [wrong, setWrong] = useState(false);
  const { types } = uploadKinds["pack-video"];
  const pick = (f: File | undefined) => {
    if (!f) return;
    const ok = (types as readonly string[]).includes(f.name.split(".").pop()!.toLowerCase());
    setWrong(!ok);
    if (ok) onPick(f);
  };
  return (
    <label
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        pick(e.dataTransfer.files[0]);
      }}
      className="flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-white/[0.015] px-4 py-6 text-center transition-colors focus-within:border-accent-400/60 hover:border-white/30"
    >
      <input
        type="file"
        accept={types.map((t) => `.${t}`).join(",")}
        className="sr-only"
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <CloudUpload className="mb-2 size-6 text-accent-300" />
      <span className="text-[13.5px] font-medium text-white">Choose or drop the original video</span>
      <span className={cn("mt-1 text-[12px]", wrong ? "text-rose-200" : "text-white/50")}>{wrong ? `Use ${types.map((t) => t.toUpperCase()).join(", ")}.` : "Nothing uploads until you pick the full video or a cut."}</span>
    </label>
  );
}

// Ek baar bhej diya thumbnail dobara na jaaye (save fail hoke phir dabaya)
const sentThumbs = new WeakMap<File, string>();

/** Har clip ki length + chhota thumbnail. Jo browser na padh paaye uska null, pack phir bhi banta hai. */
async function clipDetails(list: UploadItem[], noun: string, progress: (text: string) => void) {
  let read = 0;
  progress(`Reading ${noun}s: 0 of ${list.length}`);
  const probes = await Promise.all(
    list.map(async ({ file }) => {
      const p = await probeVideo(file, CLIP_W);
      progress(`Reading ${noun}s: ${++read} of ${list.length}`);
      return p;
    }),
  );
  // Chhota intro yahin rok do, previews banane se pehle (server bhi yahi check karta hai)
  const tooShort = noun === "intro" ? shortIntros(list.map(({ file }, i) => ({ name: file.name, seconds: probes[i].seconds }))) : null;
  if (tooShort) throw new ImageError(tooShort);
  const todo = list.flatMap(({ file }, i) => (probes[i].frame && !sentThumbs.has(file) ? [{ file, frame: probes[i].frame }] : []));
  for (let i = 0; i < todo.length; i += 20) {
    progress(`Saving previews: ${i} of ${todo.length}`);
    const group = todo.slice(i, i + 20);
    const form = new FormData();
    for (const { frame } of group) form.append("clip", frame, "clip");
    const res = await fetch("/api/admin/media", { method: "POST", body: form }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as { srcs?: string[]; message?: string } | null;
    if (body?.srcs?.length !== group.length) throw new ImageError(body?.message ?? "The previews didn't upload. Check your connection and try again.");
    group.forEach(({ file }, n) => sentThumbs.set(file, body.srcs![n]));
  }
  // Clip previews: jo 90 second mein taiyaar na hon woh reh jaate hain (All content → Make previews)
  const end = Date.now() + 90_000;
  const previews: (string | null)[] = list.map(() => null);
  let ready = 0, next = 0;
  progress(`Finishing previews: 0 of ${list.length}`);
  await Promise.all(
    [0, 1, 2, 3].map(async () => {
      while (next < list.length) {
        const n = next++;
        previews[n] = await storePreview(await within(clipPreview(list[n].file), Math.max(0, end - Date.now())));
        progress(`Finishing previews: ${++ready} of ${list.length}`);
      }
    }),
  );
  return list.map((i, n) => ({ uploadId: i.uploadId!, seconds: probes[n].seconds, thumb: sentThumbs.get(i.file) ?? null, preview: previews[n] }));
}

function FrameButton({ file, onFrame }: { file: File; onFrame: (i: PickedImage) => void }) {
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  if (state === "failed") return <p className="mt-2 text-[12px] text-white/50">This video can&apos;t be read here. Choose an image.</p>;
  return (
    <button
      type="button"
      disabled={state === "busy"}
      onClick={async () => {
        setState("busy");
        const frame = await randomFrame(file, THUMB_W);
        setState(frame ? "idle" : "failed");
        if (frame) onFrame(frameImage(frame));
      }}
      className="mt-2 h-9 rounded-lg border border-white/12 px-3 text-[12.5px] text-white/85 transition-colors hover:border-white/30 hover:text-white disabled:opacity-60"
    >
      {state === "busy" ? "Taking a frame…" : "Use another frame"}
    </button>
  );
}

/** Yahi pack pehle se hai. Owner khud allow karta hai; creator wajah likhta hai, faisla owner ka. */
function Twins({ list, owner, allow, note, onAllow, onNote }: { list: DuplicatePack[]; owner: boolean; allow: boolean; note: string; onAllow: (v: boolean) => void; onNote: (v: string) => void }) {
  return (
    <div role="status" className="mt-4 rounded-xl bg-amber-300/[0.07] p-3.5">
      <p className="text-[13.5px] font-medium text-amber-100">This looks like a duplicate</p>
      <ul className="mt-2.5 space-y-2">
        {list.map((p) => (
          <li key={p.id} className="flex items-center gap-3">
            <span className="relative aspect-video w-20 shrink-0 overflow-hidden rounded-md bg-white/[0.06]">{p.thumb && <Image src={p.thumb} alt="" fill sizes="80px" className="object-cover" />}</span>
            <span className="min-w-0 text-[12.5px] leading-snug">
              <span className="block text-white/90">{[p.quality, p.fps && `${p.fps} fps`, p.season, p.size && formatSize(p.size)].filter(Boolean).join(", ")}</span>
              <span className="block text-white/55">
                {statusName[p.status]}, by {p.credit}, {p.when}
              </span>
            </span>
          </li>
        ))}
      </ul>
      {owner ? (
        <label className="mt-3 flex cursor-pointer items-center gap-2.5 py-1 text-[13px] text-white/90">
          <input type="checkbox" checked={allow} onChange={(e) => onAllow(e.target.checked)} className="size-4.5 accent-accent-400" />
          Publish it anyway
        </label>
      ) : (
        <Field label="Why should it be added too?" hint="The owner reads this and decides." className="mt-3">
          <textarea value={note} onChange={(e) => onNote(e.target.value)} rows={2} maxLength={300} placeholder="Like: this one is 4K, the other is 1080p" className={cn(field, "h-auto resize-y py-2.5")} />
        </Field>
      )}
    </div>
  );
}
