"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Check, CircleAlert, CloudUpload, Film, FileVideo, Image as ImageIcon, Layers, Link2, LoaderCircle, Scissors } from "lucide-react";
import Image from "next/image";
import { checkDuplicates, findUploadCharacters, findUploadSources, savePack } from "@/app/admin/upload/actions";
import { Field, input, primaryBtn, Segmented } from "@/components/site/form-bits";
import { ImageError, storeImage, type PickedImage } from "@/lib/image-tools";
import {
  formatLength,
  fpsOptions,
  kindName,
  linkHost,
  MAX_CLIPS,
  parseLength,
  processings,
  qualities,
  scenepackTypes,
  seasonKey,
  type ClipFormat,
  type DuplicatePack,
  type PackKind,
  type Processing,
  type Quality,
  type ScenepackType,
  type SourceMatches,
  type UploadCharacter,
  type UploadSource,
} from "@/lib/pack-rules";
import { forgetUploads, useUploads, type UploadItem } from "@/lib/uploader";
import { cn, formatSize } from "@/lib/utils";
import { probeVideo, qualityOf, randomFrame } from "@/lib/video-probe";
import { AdminLink as Link } from "./admin-link";
import { byName, FileUploads } from "./file-uploads";
import { Choice, Step } from "./form-steps";
import { ImageField, PickedPreview } from "./image-field";
import { PickBox, Picked, type PickItem } from "./pick-box";

/**
 * Pack upload form (client spec §5, docs/pack-system-spec.md): sirf wahi steps aur fields jo is pack pe lagte hain.
 * 1 kind → 2 type / processing → 3 (clip pack) combined ya separate → 4 upload ya Mega / Drive link → 5 details.
 * Files chunte hi upload shuru ho jaati hain (lib/uploader.ts), save karte waqt sirf unki ids jaati hain.
 */

type StepId = "kind" | "style" | "format" | "method" | "details";
type Method = "upload" | "link";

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
const VIDEO = "pack", CLIPS = "pack-clips";
const THUMB_W = 1280, CLIP_W = 480;
const field = cn(input, "text-[16px] sm:text-[14px]");

const start = {
  kind: null as PackKind | null,
  spType: null as ScenepackType | null,
  customType: "",
  processing: null as Processing | null,
  format: null as ClipFormat | null,
  method: null as Method | null,
  source: null as UploadSource | null,
  character: null as { id: number | null; name: string; image: string | null } | null,
  season: "",
  audio: "" as "sub" | "dub" | "",
  quality: null as Quality | null,
  fps: null as number | null,
  clipCount: "",
  description: "",
  credit: "L4 Team",
  link: "",
  linkGb: "",
  length: "",
  thumb: null as PickedImage,
  /** Kis file se apne aap bhare: file badle toh yeh bhi badlein. null = haath se chune, tab kabhi nahi badalte */
  thumbFrom: null as File | null,
  qualityFrom: null as File | null,
  allow: false,
  note: "",
};
type Draft = typeof start;

// Doosre admin page pe jaao toh upload chalta rehta hai, form bhi wahin ka wahin mile. Tab band / reload pe saaf.
let kept: Draft | null = null;

type Seen = { file: File; seconds: number | null };
type Saved = { status: "published" | "pending"; name: string; kind: string; source: UploadSource };

export function PackForm({ owner, canAddTitles }: { owner: boolean; canAddTitles: boolean }) {
  const [draft, setDraft] = useState<Draft>(() => kept ?? start);
  const [editing, setEditing] = useState<StepId | null>(null);
  const [seen, setSeen] = useState<Seen | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<Saved | null>(null);
  useEffect(() => {
    kept = draft;
  }, [draft]);
  const set = (next: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...next }));
    setError(null);
  };

  const { kind, source, character } = draft;
  const separate = kind === "clippack" && draft.format === "separate";
  const scope = separate ? CLIPS : VIDEO;
  const uploads = useUploads(scope).items;
  const files = draft.method === "upload" ? uploads : [];
  const video = separate ? null : (files[0]?.file ?? null);
  const host = linkHost(draft.link.trim());

  // ---------- Steps
  const styleDone = kind === "scenepack" ? draft.spType !== null && (draft.spType !== "custom" || draft.customType.trim().length > 1) : draft.processing !== null;
  const done: Record<StepId, boolean> = { kind: kind !== null, style: styleDone, format: draft.format !== null, method: draft.method !== null, details: false };
  const steps: StepId[] = !kind ? ["kind"] : kind === "clippack" ? ["kind", "style", "format", "method", "details"] : ["kind", "style", "method", "details"];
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
      setSeen({ file: sample, seconds: p.seconds });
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
  const readLength = video && seen?.file === video ? seen.seconds : null;
  const askLength = draft.method === "link" || (video !== null && seen?.file === video && seen.seconds === null);
  const seconds = separate ? null : askLength ? parseLength(draft.length) : readLength;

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
      const r = await checkDuplicates({ sourceId, characterId, newCharacter, type, scenepackType, customType, season, link }).catch(() => null);
      // Fail ho toh chup: save karte waqt server phir bhi check karta hai
      if (live && r?.ok) setChecked({ query, list: r.value ?? [] });
    }, 400);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [query, checkAgain]);
  const twins = checked && checked.query === query ? checked.list : [];
  const twinsOk = !twins.length || (owner ? draft.allow : draft.note.trim().length > 4);

  // ---------- Kya bacha hai
  const unsent = files.filter((f) => f.state !== "done");
  const total = files.reduce((n, f) => n + f.file.size, 0);
  const sent = files.reduce((n, f) => n + f.sent, 0);
  const missing = [
    !source && "Pick the title",
    source && !character && (source.people ? "Name the role or moment" : "Pick the character"),
    !twinsOk && (owner ? "Confirm the duplicate" : "Say why the duplicate should be added"),
    !draft.quality && "Choose the resolution",
    !draft.fps && "Choose the fps",
    kind === "clippack" && draft.format === "combined" && !(Number(draft.clipCount) > 0) && "Type the clip count",
    draft.method === "upload" && !files.length && (separate ? "Add the clip files" : "Add the video file"),
    separate && files.length > MAX_CLIPS && `Remove clips, the limit is ${MAX_CLIPS}`,
    unsent.some((f) => f.state === "error") && "Fix or remove the failed files",
    unsent.length > 0 && !unsent.some((f) => f.state === "error") && `Wait for the upload (${Math.floor((sent / total) * 100)}%)`,
    draft.method === "link" && !host && "Paste a Mega or Google Drive link",
    draft.method === "link" && !(Number(draft.linkGb) > 0) && "Type the size",
    askLength && !seconds && "Type the length",
    !draft.thumb && "Add a thumbnail",
    owner && !draft.credit.trim() && "Type the credit",
  ].filter(Boolean) as string[];
  const stepsDone = kind !== null && steps.slice(0, -1).every((s) => done[s]);
  const todo = !kind ? ["Choose what you are uploading"] : !stepsDone ? ["Finish the steps first"] : missing;

  async function save() {
    if (busy || todo.length || !kind || !source || !character || !draft.quality || !draft.fps || !draft.method) return;
    setError(null);
    setBusy("Saving");
    try {
      const thumb = await storeImage(draft.thumb);
      if (thumb) setDraft((d) => ({ ...d, thumb: { kind: "saved", src: thumb } })); // dobara save pe phir upload na ho
      const list = byName(files);
      const clips = separate ? await clipDetails(list, setBusy) : [];
      setBusy("Saving");
      const result = await savePack({
        type: kind,
        scenepackType: draft.spType,
        customType: draft.customType,
        processing: draft.processing,
        format: draft.format,
        method: draft.method,
        sourceId: source.id,
        characterId: character.id,
        newCharacter: character.name,
        season: draft.season,
        audio: draft.audio || null,
        quality: draft.quality,
        fps: draft.fps,
        clipCount: Number(draft.clipCount),
        description: draft.description,
        credit: draft.credit,
        thumb: thumb ?? "",
        seconds,
        link: draft.link,
        linkGb: Number(draft.linkGb),
        uploadId: separate ? null : (list[0]?.uploadId ?? null),
        clips,
        allowDuplicate: draft.allow,
        duplicateNote: draft.note,
      });
      if (result.ok) {
        forgetUploads(files.map((f) => f.id));
        setSaved({ status: result.value!.status, name: character.name, kind: styleName, source });
        // Agla pack aksar usi title ka hota hai: choices rehne do, sirf is pack ki cheezein saaf
        setDraft((d) => ({ ...d, character: null, season: "", clipCount: "", description: "", link: "", linkGb: "", length: "", thumb: null, thumbFrom: null, allow: false, note: "" }));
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
      <SavedCard
        saved={saved}
        onNext={(same) => {
          if (!same) setDraft(start);
          setSaved(null);
        }}
      />
    );

  return (
    <fieldset disabled={busy !== null} className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
      <ol className="min-w-0 space-y-3">
        <Step {...step("kind")} title="What are you uploading?" summary={kind === "scenepack" ? "Scenepack" : kind ? "Clip pack" : null}>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <Choice on={kind === "scenepack"} icon={<Film />} title="Scenepack" text="One complete video of a character's scenes. Always raw footage." onClick={() => choose({ kind: "scenepack", format: null, processing: null })} />
            <Choice on={kind === "clippack"} icon={<Scissors />} title="Clip pack" text="Short clips, raw or processed, as one video or as separate files." onClick={() => choose({ kind: "clippack", spType: null })} />
          </div>
        </Step>

        {reached("style") && (
          <Step {...step("style")} title={kind === "scenepack" ? "Scenepack type" : "Processing"} summary={kind === "scenepack" ? (draft.spType === "custom" ? draft.customType.trim() : scenepackTypes[draft.spType ?? "normal"]) : processings[draft.processing ?? "raw"]}>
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
          <Step {...step("format")} title="How are the clips delivered?" summary={separate ? "Separate clips" : "One combined video"}>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <Choice on={draft.format === "combined"} icon={<FileVideo />} title="One combined video" text="All clips in one file. Editors download the whole video." onClick={() => choose({ format: "combined" })} />
              <Choice on={separate} icon={<Layers />} title="Separate clips" text="Each clip is its own file. Editors pick clips, grab one, or get a ZIP." onClick={() => choose({ format: "separate", method: "upload" })} />
            </div>
          </Step>
        )}

        {reached("method") && (
          <Step {...step("method")} title="Where are the files?" summary={draft.method === "link" ? "Mega or Google Drive link" : "Upload to L4"}>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <Choice on={draft.method === "upload"} icon={<CloudUpload />} title="Upload to L4" text="Files go to our storage, in original quality." onClick={() => choose({ method: "upload" })} />
              <Choice
                on={draft.method === "link"}
                icon={<Link2 />}
                title="Mega or Google Drive link"
                text="The files stay where they are. Editors still go through our download page."
                disabled={separate}
                note={separate ? "Separate clips have to be on L4, so editors can pick them." : undefined}
                onClick={() => choose({ method: "link" })}
              />
            </div>
          </Step>
        )}

        {reached("details") && (
          <Step {...step("details")} title="Pack details">
            <div className="grid items-start gap-4 sm:grid-cols-2">
              <SourcePick value={source} canAddTitles={canAddTitles} onPick={(s) => set({ source: s, character: null, audio: "", allow: false, note: "" })} />
              {source && <CharacterPick key={source.id} source={source} owner={owner} value={character} onPick={(c) => set({ character: c, allow: false, note: "" })} />}
              <Field label="Season / episode" hint="Like S1 EP2, S2 or Chapter 3. Leave it empty for films." className="sm:col-start-1">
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
                <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_120px_120px]">
                  <Field label="Link" hint={draft.link && !host ? "Only Mega or Google Drive links work." : "Make sure anyone with the link can open it."}>
                    <input inputMode="url" value={draft.link} onChange={(e) => set({ link: e.target.value })} maxLength={500} placeholder="https://mega.nz/folder/…" className={cn(field, draft.link && !host && "border-rose-400/50")} />
                  </Field>
                  <Field label="Size (GB)">
                    <input inputMode="decimal" value={draft.linkGb} onChange={(e) => set({ linkGb: e.target.value.replace(",", ".").replace(/[^\d.]/g, "").slice(0, 7) })} placeholder="3.8" className={field} />
                  </Field>
                  <LengthField value={draft.length} onChange={(length) => set({ length })} />
                </div>
              ) : (
                <>
                  <p className="mb-1.5 text-[12.5px] font-medium text-white/75">{separate ? "Clip files" : "Video file"}</p>
                  {/* key: combined ↔ separate badle toh purane adhoore uploads ki list bhi badle */}
                  <FileUploads key={scope} scope={scope} kind={separate ? "clip" : "pack-video"} multiple={separate} label={separate ? "Choose or drop all the clips" : "Choose or drop the video"} />
                  {separate && <p className="mt-2 text-[11.5px] text-white/45">Clips are numbered by file name.</p>}
                  {askLength && (
                    <div className="mt-4 max-w-[220px]">
                      <LengthField value={draft.length} onChange={(length) => set({ length })} hint="Your browser can't read this video, so type it." />
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="mt-5 grid items-start gap-4 border-t border-white/[0.06] pt-5 sm:grid-cols-2">
              <Group label="Resolution">
                <Segmented value={draft.quality ?? ""} options={qualities.map((q) => [q, q])} onChange={(v) => set({ quality: v as Quality, qualityFrom: null })} />
              </Group>
              <Group label={draft.processing?.includes("interpolated") ? "Fps after interpolation" : "Fps"}>
                <Segmented value={String(draft.fps ?? "")} options={fpsOptions(draft.processing).map((f) => [String(f), String(f)])} onChange={(v) => set({ fps: Number(v) })} />
              </Group>
              {kind === "clippack" && !separate && (
                <Field label="Clip count">
                  <input inputMode="numeric" value={draft.clipCount} onChange={(e) => set({ clipCount: e.target.value.replace(/\D/g, "").slice(0, 4) })} placeholder="40" className={field} />
                </Field>
              )}
              {owner && (
                <Field label="Credit">
                  <input value={draft.credit} onChange={(e) => set({ credit: e.target.value })} maxLength={40} className={field} />
                </Field>
              )}
              <div className="sm:col-start-1">
                <ImageField label="Thumbnail" hint="Wide, 16:9. Filled in from the video when possible." value={draft.thumb} onChange={(thumb) => set({ thumb, thumbFrom: null })} frame="aspect-video w-full" sizes="420px" />
                {sample && <FrameButton file={sample} onFrame={(thumb) => set({ thumb, thumbFrom: sample })} />}
              </div>
              <Field label="Description">
                <textarea value={draft.description} onChange={(e) => set({ description: e.target.value })} rows={5} maxLength={400} placeholder="Optional. What is in it: the arc, the fights, no subtitles…" className={cn(field, "h-auto min-h-32 resize-y py-2.5 leading-relaxed")} />
              </Field>
            </div>
          </Step>
        )}
      </ol>

      <aside className="min-w-0 space-y-3 xl:sticky xl:top-[72px]">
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
            <p className="truncate text-[14.5px] font-semibold">{character?.name ?? "No character yet"}</p>
            <p className="truncate text-[12.5px] text-white/55">{[source?.title ?? "No title yet", draft.season.trim()].filter(Boolean).join(", ")}</p>
            <p className="mt-2.5 text-[12.5px] leading-relaxed text-white/60">
              {[
                styleName,
                draft.quality,
                draft.fps && `${draft.fps} fps`,
                separate ? files.length > 0 && `${files.length} separate clips` : Number(draft.clipCount) > 0 && kind === "clippack" && `${draft.clipCount} clips`,
                draft.method === "link" ? Number(draft.linkGb) > 0 && `${draft.linkGb} GB` : total > 0 && formatSize(total),
                seconds && formatLength(seconds),
              ]
                .filter(Boolean)
                .join(", ")}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
          {todo.length > 0 ? (
            <>
              <p className="text-[13px] font-medium text-white/85">Still to do</p>
              <ul className="mt-2 space-y-1.5 text-[12.5px] text-white/60">
                {todo.map((m) => (
                  <li key={m} className="flex gap-2">
                    <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-white/35" />
                    {m}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="flex items-center gap-2 text-[13px] font-medium text-accent-300">
              <Check className="size-4" /> {owner ? "Ready to publish" : "Ready to send"}
            </p>
          )}
          {error && (
            <p role="alert" className="mt-3 rounded-xl bg-rose-400/10 px-3 py-2.5 text-[12.5px] leading-relaxed text-rose-200">
              {error}
            </p>
          )}
          <button type="button" disabled={busy !== null || todo.length > 0} onClick={save} className={cn(primaryBtn, "mt-4 h-11 w-full")}>
            {busy ? (
              <>
                <LoaderCircle className="size-4 animate-spin" /> <span aria-live="polite">{busy}</span>
              </>
            ) : owner ? (
              "Publish pack"
            ) : (
              "Send for approval"
            )}
          </button>
          {!owner && <p className="mt-2 text-center text-[12px] text-white/50">It goes live when the owner approves it.</p>}
        </div>
      </aside>
    </fieldset>
  );
}

/* ---------------- Pieces ---------------- */

const frameImage = (blob: Blob): PickedImage => {
  const file = new File([blob], "frame", { type: blob.type });
  return { kind: "file", file, preview: URL.createObjectURL(file) };
};

// Ek baar bhej diya thumbnail dobara na jaaye (save fail hoke phir dabaya)
const sentThumbs = new WeakMap<File, string>();

/** Har clip ki length + chhota thumbnail. Jo browser na padh paaye uska null, pack phir bhi banta hai. */
async function clipDetails(list: UploadItem[], progress: (text: string) => void) {
  let read = 0;
  progress(`Reading clips: 0 of ${list.length}`);
  const probes = await Promise.all(
    list.map(async ({ file }) => {
      const p = await probeVideo(file, CLIP_W);
      progress(`Reading clips: ${++read} of ${list.length}`);
      return p;
    }),
  );
  const todo = list.flatMap(({ file }, i) => (probes[i].frame && !sentThumbs.has(file) ? [{ file, frame: probes[i].frame }] : []));
  for (let i = 0; i < todo.length; i += 20) {
    progress(`Saving previews: ${i} of ${todo.length}`);
    const group = todo.slice(i, i + 20);
    const form = new FormData();
    for (const { frame } of group) form.append("clip", frame, "clip");
    const res = await fetch("/api/admin/media", { method: "POST", body: form }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as { srcs?: string[]; message?: string } | null;
    if (body?.srcs?.length !== group.length) throw new ImageError(body?.message ?? "The clip previews didn't upload. Check your connection and try again.");
    group.forEach(({ file }, n) => sentThumbs.set(file, body.srcs![n]));
  }
  return list.map((i, n) => ({ uploadId: i.uploadId!, seconds: probes[n].seconds, thumb: sentThumbs.get(i.file) ?? null }));
}

/** Segmented ke liye: buttons ka group <label> ke andar nahi hona chahiye */
function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="mb-1.5 text-[12.5px] font-medium text-white/75">{label}</p>
      {children}
    </div>
  );
}

function LengthField({ value, onChange, hint = "Like 8:27" }: { value: string; onChange: (v: string) => void; hint?: string }) {
  return (
    <Field label="Length" hint={hint}>
      <input value={value} onChange={(e) => onChange(e.target.value.replace(/[^\d:]/g, "").slice(0, 8))} placeholder="8:27" className={cn(field, value && !parseLength(value) && "border-rose-400/50")} />
    </Field>
  );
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

const sourceItem = (s: UploadSource): PickItem => ({
  key: String(s.id),
  title: s.title,
  sub: [s.category, !s.people && s.year, !s.published && "hidden"].filter(Boolean).join(", "),
  image: s.poster,
});

function SourcePick({ value, canAddTitles, onPick }: { value: UploadSource | null; canAddTitles: boolean; onPick: (s: UploadSource | null) => void }) {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{ query: string; matches: SourceMatches; failed?: boolean } | null>(null);
  const [changing, setChanging] = useState(false);
  useEffect(() => {
    if (value) return;
    let live = true;
    const timer = setTimeout(async () => {
      const r = await findUploadSources(query).catch(() => null);
      if (live) setFound({ query, matches: (r?.ok && r.value) || { items: [], blocked: null }, failed: !r?.ok });
    }, query ? 250 : 0);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [query, value]);

  if (value)
    return (
      <Picked
        label="Title"
        item={sourceItem(value)}
        onChange={() => {
          setChanging(true);
          onPick(null);
        }}
      />
    );
  const matches = found?.matches;
  return (
    <PickBox
      label="Title"
      placeholder="Search a movie, series, anime, game…"
      query={query}
      onQuery={setQuery}
      autoFocus={changing}
      loading={found?.query !== query}
      items={(matches?.items ?? []).map(sourceItem)}
      empty={
        found?.failed ? (
          "The search didn't work. Type again."
        ) : matches?.blocked ? (
          `${matches.blocked.title} is in ${matches.blocked.category}. You don't have permission to upload there.`
        ) : canAddTitles ? (
          <>
            Not added yet.{" "}
            <Link href="/admin/sources/new" className="text-white underline underline-offset-2">
              Add the title
            </Link>{" "}
            first, this form stays as it is.
          </>
        ) : (
          "Not on L4 yet. Ask the owner to add the title."
        )
      }
      onPick={(key) => onPick(matches?.items.find((s) => String(s.id) === key) ?? null)}
    />
  );
}

function CharacterPick({ source, owner, value, onPick }: { source: UploadSource; owner: boolean; value: Draft["character"]; onPick: (c: Draft["character"]) => void }) {
  const [query, setQuery] = useState("");
  const [all, setAll] = useState<UploadCharacter[] | null>(null);
  const [failed, setFailed] = useState(false);
  // Title abhi chuna hai (ya Change dabaya): seedha likhna shuru. Page pe wapas aane pe character pehle se hota hai
  useEffect(() => {
    let live = true;
    findUploadCharacters(source.id)
      .catch(() => null)
      .then((r) => {
        if (!live) return;
        if (r?.ok) setAll(r.value ?? []);
        else setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [source.id]);

  const label = source.people ? "Role or moment" : "Character";
  if (value)
    return <Picked label={label} item={{ key: "", title: value.name, image: value.image, sub: value.id === null ? (owner ? "New, added when you publish" : "New, added when it's approved") : undefined }} onChange={() => onPick(null)} />;

  const typed = query.trim().replace(/\s+/g, " ");
  const q = typed.toLowerCase();
  const matches = (all ?? []).filter((c) => c.name.toLowerCase().includes(q));
  const items: PickItem[] = matches.map((c) => ({ key: String(c.id), title: c.name, image: c.image }));
  if (typed.length > 1 && all && !all.some((c) => c.name.toLowerCase() === q)) items.push({ key: "new", title: `Add “${typed}”`, sub: "Not in the list yet", add: true });
  return (
    <PickBox
      label={label}
      placeholder={source.people ? "Search or type a new one" : "Search or type a new name"}
      query={query}
      onQuery={setQuery}
      autoFocus
      loading={!all && !failed}
      items={items}
      empty={failed ? "The list didn't load. Pick the title again." : "Type a name to add it."}
      onPick={(key) => {
        const c = all?.find((x) => String(x.id) === key);
        onPick(c ?? { id: null, name: typed, image: null });
      }}
    />
  );
}

const statusName = { draft: "Draft", pending: "Waiting for approval", rejected: "Rejected", published: "Published", hidden: "Hidden" };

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

function SavedCard({ saved, onNext }: { saved: Saved; onNext: (sameTitle: boolean) => void }) {
  const live = saved.status === "published";
  return (
    <section className="flex flex-col items-center rounded-2xl border border-white/[0.07] bg-white/[0.02] px-5 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-accent-400 text-on-accent">
        <Check className="size-6" strokeWidth={3} />
      </span>
      <h2 className="mt-4 font-display text-[1.4rem] font-bold tracking-[-0.02em]">{live ? "Pack saved as published" : "Sent for approval"}</h2>
      <p className="mt-1.5 max-w-md text-[13.5px] leading-relaxed text-white/60">
        {saved.name}, {saved.source.title}. {saved.kind}.{" "}
        {live ? "The public pages still show demo packs, they switch to real ones in a later update." : "It goes live when the owner approves it."}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <button type="button" autoFocus onClick={() => onNext(true)} className={cn(primaryBtn, "min-h-10 py-2")}>
          Another pack for {saved.source.title}
        </button>
        <button type="button" onClick={() => onNext(false)} className="h-10 rounded-xl border border-white/12 px-4 text-[13.5px] text-white/85 transition-colors hover:border-white/30 hover:text-white">
          Different title
        </button>
      </div>
    </section>
  );
}
