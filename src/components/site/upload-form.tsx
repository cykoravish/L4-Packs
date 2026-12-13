"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, CircleAlert, CloudUpload, Film, FileVideo, Image as ImageIcon, Layers, Link2, Pencil, Scissors, Sparkles, X } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { getCategory, sources, type ClipFormat, type ClipProcessing, type PackType, type Quality, type ScenepackType } from "@/lib/mock-data";
import { cn } from "@/lib/utils";
import { isTeam, useAccount } from "./account-shell";

/**
 * Pack upload form (client spec §5, docs/pack-system-spec.md): steps sirf wahi jo is pack pe lagte hain.
 * 1 kind → 2 scenepack type / clip processing → 3 (clip pack) combined ya separate → 4 upload ya Mega / Drive link → 5 details.
 * - Scenepack wale ko processing, clip count, multi-file upload kabhi nahi dikhta.
 * - Link wale ko video files nahi, sirf thumbnail + info. Separate clips sirf R2 pe (clip selection / ZIP).
 * - Ho chuke steps ek line ki summary ban jaate hain ("Change" se wapas khulte hain).
 * Abhi design demo: files browser mein hi rehti hain, kuch upload nahi hota. Asli: R2 multipart (Uppy) + server action, Phase D.
 */

type Method = "upload" | "link";
type StepId = "kind" | "style" | "format" | "method" | "details";

const spTypes: { id: ScenepackType; title: string; text: string }[] = [
  { id: "normal", title: "Normal", text: "Every scene of the character, in story order." },
  { id: "parallel", title: "Parallel", text: "Matching moments lined up side by side." },
  { id: "custom", title: "Custom", text: "Your own theme, like fight scenes or quiet moments." },
];
const processings: { id: ClipProcessing; title: string; text: string }[] = [
  { id: "raw", title: "Raw", text: "Straight from the source, nothing added." },
  { id: "upscaled", title: "Upscaled", text: "Resolution raised with an upscaler." },
  { id: "interpolated", title: "Interpolated", text: "Frames added for a higher fps." },
  { id: "upscaled-interpolated", title: "Upscaled + interpolated", text: "Both, for the cleanest slow motion." },
];
const qualities: Quality[] = ["4K", "2K", "1080p", "REMUX"];
const fpsOptions = [24, 25, 30, 50, 60];

const fmtSize = (bytes: number) => (bytes >= 1e9 ? `${(bytes / 1e9).toFixed(2)} GB` : `${Math.max(0.1, bytes / 1e6).toFixed(1)} MB`);
const fmtDuration = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
/** Sirf Mega aur Google Drive links (client spec §4) */
const hostOf = (url: string) => (/^https:\/\/(www\.)?mega\.(nz|io)\//i.test(url) ? "Mega" : /^https:\/\/drive\.google\.com\//i.test(url) ? "Google Drive" : null);

export function UploadForm() {
  const user = useAccount();
  const owner = user.role === "owner";

  // -------- Choices --------
  const [kind, setKind] = useState<PackType | null>(null);
  const [spType, setSpType] = useState<ScenepackType | null>(null);
  const [customType, setCustomType] = useState("");
  const [processing, setProcessing] = useState<ClipProcessing | null>(null);
  const [format, setFormat] = useState<ClipFormat | null>(null);
  const [method, setMethod] = useState<Method | null>(null);
  const [editing, setEditing] = useState<StepId | null>(null);

  // -------- Details --------
  const [sourceQuery, setSourceQuery] = useState("");
  const [character, setCharacter] = useState("");
  const [season, setSeason] = useState("");
  const [audio, setAudio] = useState<"sub" | "dub" | "">("");
  const [quality, setQuality] = useState<Quality | null>(null);
  const [fps, setFps] = useState<number | null>(null);
  const [clipCount, setClipCount] = useState("");
  const [description, setDescription] = useState("");
  const [link, setLink] = useState("");
  const [linkSize, setLinkSize] = useState("");
  const [linkDuration, setLinkDuration] = useState("");
  const [thumb, setThumb] = useState<string | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [videoSeconds, setVideoSeconds] = useState<number | null>(null);
  const [sent, setSent] = useState<"review" | "draft" | null>(null);

  const source = useMemo(() => sources.find((s) => s.title.toLowerCase() === sourceQuery.trim().toLowerCase()) ?? null, [sourceQuery]);
  const category = source ? getCategory(source.category) : null;
  const separate = kind === "clippack" && format === "separate";
  const host = hostOf(link.trim());

  // -------- Steps (sirf jo lagte hain) --------
  const styleDone = kind === "scenepack" ? spType !== null && (spType !== "custom" || customType.trim().length > 1) : processing !== null;
  const done: Record<StepId, boolean> = { kind: kind !== null, style: styleDone, format: format !== null, method: method !== null, details: false };
  const steps: StepId[] = kind === "clippack" ? ["kind", "style", "format", "method", "details"] : ["kind", "style", "method", "details"];
  const firstOpen = steps.find((s) => !done[s]) ?? "details";
  const open = editing ?? firstOpen;
  const reached = (s: StepId) => steps.indexOf(s) <= steps.indexOf(firstOpen) || done[s];

  // Ek choice ke baad editing band: agla adhoora step apne aap khulta hai
  const choose = (fn: () => void) => {
    fn();
    setEditing(null);
  };

  // Thumbnail / video ke object URLs saaf karo
  useEffect(() => () => void (thumb && URL.revokeObjectURL(thumb)), [thumb]);

  // Ek video ho toh uski length browser se padh lo (separate clips: count + total size kaafi)
  useEffect(() => {
    if (separate || files.length !== 1) return;
    const url = URL.createObjectURL(files[0]);
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => {
      setVideoSeconds(Number.isFinite(v.duration) ? v.duration : null);
      URL.revokeObjectURL(url);
    };
    v.src = url;
    return () => URL.revokeObjectURL(url);
  }, [files, separate]);

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const videos = [...list].filter((f) => f.type.startsWith("video/") || /\.(mp4|mov|mkv|webm)$/i.test(f.name));
    setVideoSeconds(null);
    setFiles(separate ? [...files, ...videos].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })) : videos.slice(0, 1));
  };
  const totalBytes = files.reduce((n, f) => n + f.size, 0);

  // -------- Kya bacha hai (checklist) --------
  const missing = [
    !source && "Pick the title",
    !character.trim() && "Name the character",
    !quality && "Choose the resolution",
    !fps && "Choose the fps",
    !thumb && "Add a thumbnail",
    kind === "clippack" && format === "combined" && !(Number(clipCount) > 0) && "Type the clip count",
    method === "upload" && files.length === 0 && (separate ? "Add the clip files" : "Add the video file"),
    method === "link" && !host && "Paste a Mega or Google Drive link",
    method === "link" && !(Number(linkSize) > 0) && "Type the size",
    method === "link" && !/^\d{1,3}:\d{2}$/.test(linkDuration.trim()) && "Type the length (m:ss)",
  ].filter(Boolean) as string[];
  const ready = steps.slice(0, -1).every((s) => done[s]) && missing.length === 0;

  if (!isTeam(user)) return <CreatorsOnly />;
  if (sent) return <Sent status={sent} owner={owner} again={() => location.reload()} />;

  const kindTitle = kind === "scenepack" ? "Scenepack" : kind === "clippack" ? "Clip pack" : null;
  const styleTitle = kind === "scenepack" ? (spType === "custom" ? customType.trim() || "Custom" : spTypes.find((t) => t.id === spType)?.title) : processings.find((p) => p.id === processing)?.title;

  return (
    <div>
      <Link href="/account/uploads" className="inline-flex items-center gap-1.5 text-[12.5px] text-white/50 transition-colors hover:text-white">
        <ArrowLeft className="size-3.5" /> My uploads
      </Link>
      <div className="mt-3 mb-6">
        <h2 className="font-display text-[1.5rem] font-bold tracking-[-0.025em]">Upload a pack</h2>
        <p className="mt-1 text-[13px] text-white/50">A few quick choices, then the details. You only see the fields your pack needs.</p>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <ol className="space-y-3">
          {/* 1. Kind */}
          <Step n={1} title="What are you uploading?" summary={kindTitle} open={open === "kind"} done={done.kind} onEdit={() => setEditing("kind")}>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <Choice
                on={kind === "scenepack"}
                icon={<Film />}
                title="Scenepack"
                text="One complete video of a character's scenes. Always raw footage."
                onClick={() =>
                  choose(() => {
                    setKind("scenepack");
                    setFormat(null);
                  })
                }
              />
              <Choice on={kind === "clippack"} icon={<Scissors />} title="Clip pack" text="Short clips, raw or processed, as one video or as separate files." onClick={() => choose(() => setKind("clippack"))} />
            </div>
          </Step>

          {/* 2. Scenepack type / clip processing */}
          {kind && (
            <Step n={2} title={kind === "scenepack" ? "Scenepack type" : "Processing"} summary={styleTitle} open={open === "style"} done={done.style} locked={!reached("style")} onEdit={() => setEditing("style")}>
              {kind === "scenepack" ? (
                <>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    {spTypes.map((t) => (
                      <Choice key={t.id} on={spType === t.id} title={t.title} text={t.text} onClick={() => (t.id === "custom" ? setSpType("custom") : choose(() => setSpType(t.id)))} />
                    ))}
                  </div>
                  {spType === "custom" && (
                    <div className="mt-3 flex flex-wrap items-end gap-2.5">
                      <Field label="Name your type" hint="Shown on the pack, like “Fight scenes”." className="min-w-[220px] flex-1">
                        <input value={customType} onChange={(e) => setCustomType(e.target.value)} maxLength={32} placeholder="Fight scenes" className={input} autoFocus />
                      </Field>
                      <button type="button" disabled={customType.trim().length < 2} onClick={() => setEditing(null)} className={cn(primaryBtn, "h-11")}>
                        Continue <ArrowRight className="size-4" />
                      </button>
                    </div>
                  )}
                  <p className="mt-3 text-[12px] text-white/40">Scenepacks are always raw: no upscaling, no frame interpolation.</p>
                </>
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {processings.map((p) => (
                    <Choice key={p.id} on={processing === p.id} title={p.title} text={p.text} onClick={() => choose(() => setProcessing(p.id))} />
                  ))}
                </div>
              )}
            </Step>
          )}

          {/* 3. Combined ya separate (sirf clip pack) */}
          {kind === "clippack" && (
            <Step n={3} title="How are the clips delivered?" summary={format === "separate" ? "Separate clips" : format === "combined" ? "One combined video" : null} open={open === "format"} done={done.format} locked={!reached("format")} onEdit={() => setEditing("format")}>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <Choice on={format === "combined"} icon={<FileVideo />} title="One combined video" text="All clips in one file. Editors preview and download the whole video." onClick={() => choose(() => setFormat("combined"))} />
                <Choice
                  on={format === "separate"}
                  icon={<Layers />}
                  title="Separate clips"
                  text="Each clip is its own file. Editors pick clips, grab one, or get a ZIP."
                  onClick={() =>
                    choose(() => {
                      setFormat("separate");
                      // Clip selection + ZIP sirf hamari storage se (spec §3): link wala option band
                      setMethod("upload");
                      setFiles([]);
                    })
                  }
                />
              </div>
            </Step>
          )}

          {/* 4. Upload ya link */}
          {kind && (
            <Step
              n={kind === "clippack" ? 4 : 3}
              title="Where are the files?"
              summary={method === "upload" ? "Upload to L4" : method === "link" ? "Mega or Google Drive link" : null}
              open={open === "method"}
              done={done.method}
              locked={!reached("method")}
              onEdit={() => setEditing("method")}
            >
              <div className="grid gap-2.5 sm:grid-cols-2">
                <Choice on={method === "upload"} icon={<CloudUpload />} title="Upload to L4" text="Files go to our storage. Fast downloads in original quality." onClick={() => choose(() => setMethod("upload"))} />
                <Choice
                  on={method === "link"}
                  icon={<Link2 />}
                  title="Mega or Google Drive link"
                  text="Keep the files where they are. Editors still go through our download page."
                  disabled={separate}
                  note={separate ? "Separate clips need L4 storage for picking clips and ZIPs." : undefined}
                  onClick={() =>
                    choose(() => {
                      setMethod("link");
                      setFiles([]);
                    })
                  }
                />
              </div>
            </Step>
          )}

          {/* 5. Details */}
          {kind && (
            <Step n={steps.length} title="Pack details" open={open === "details"} done={false} locked={!reached("details")} onEdit={() => setEditing("details")}>
              <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
                <Field label="Title" hint={category ? `${category.label} · ${source?.year}` : "Movie, series, anime, game or person."}>
                  <input
                    list="upload-sources"
                    value={sourceQuery}
                    onChange={(e) => {
                      setSourceQuery(e.target.value);
                      setCharacter("");
                    }}
                    placeholder="Start typing, e.g. The Batman"
                    className={cn(input, source && "border-accent-400/40")}
                  />
                  <datalist id="upload-sources">
                    {sources.map((s) => (
                      <option key={s.slug} value={s.title} />
                    ))}
                  </datalist>
                </Field>
                <Field label={category?.people ? "Moment or role" : "Character"} hint={source ? `${source.characters.length} on L4 already. A new name adds a new one.` : "Pick the title first."}>
                  <input list="upload-characters" value={character} onChange={(e) => setCharacter(e.target.value)} disabled={!source} placeholder={source?.characters[0] ?? "Character name"} className={input} />
                  <datalist id="upload-characters">
                    {source?.characters.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </Field>

                <Field label="Season / episode" hint="Optional. Like “S1 EP2”, “S2” or “Chapter 3”. Leave empty for films.">
                  <input value={season} onChange={(e) => setSeason(e.target.value)} maxLength={24} placeholder="S1 EP2" className={input} />
                </Field>
                {category?.id === "anime" ? (
                  <Field label="Audio" hint="Anime only.">
                    <Segmented value={audio} options={[["", "None"], ["sub", "Sub"], ["dub", "Dub"]]} onChange={(v) => setAudio(v as typeof audio)} />
                  </Field>
                ) : (
                  <span className="max-sm:hidden" />
                )}

                <Field label="Resolution">
                  <Segmented value={quality ?? ""} options={qualities.map((q) => [q, q])} onChange={(v) => setQuality(v as Quality)} />
                </Field>
                <Field label={kind === "clippack" && processing?.includes("interpolated") ? "Fps after interpolation" : "Original fps"}>
                  <Segmented value={String(fps ?? "")} options={fpsOptions.map((f) => [String(f), String(f)])} onChange={(v) => setFps(Number(v))} />
                </Field>

                {kind === "clippack" && format === "combined" && (
                  <Field label="Clip count" hint="How many clips are in the video.">
                    <input inputMode="numeric" value={clipCount} onChange={(e) => setClipCount(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="40" className={input} />
                  </Field>
                )}
              </div>

              {/* Files ya link */}
              <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_240px]">
                {method === "link" ? (
                  <div className="space-y-4">
                    <Field label="Link" hint={link && !host ? "Only Mega or Google Drive links." : host ? `${host} link. It opens after our download page.` : "Make sure anyone with the link can open it."}>
                      <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://mega.nz/folder/…" className={cn(input, link && (host ? "border-accent-400/40" : "border-red-400/50"))} />
                    </Field>
                    <div className="grid grid-cols-2 gap-4">
                      <Field label="Size (GB)">
                        <input inputMode="decimal" value={linkSize} onChange={(e) => setLinkSize(e.target.value.replace(/[^\d.]/g, "").slice(0, 6))} placeholder="3.8" className={input} />
                      </Field>
                      <Field label="Length" hint="m:ss">
                        <input value={linkDuration} onChange={(e) => setLinkDuration(e.target.value.slice(0, 6))} placeholder="8:27" className={input} />
                      </Field>
                    </div>
                  </div>
                ) : (
                  <FileDrop separate={separate} files={files} seconds={videoSeconds} totalBytes={totalBytes} onAdd={addFiles} onClear={() => setFiles([])} />
                )}
                <ThumbDrop thumb={thumb} onPick={(f) => setThumb(f ? URL.createObjectURL(f) : null)} />
              </div>

              <Field label="Description" hint="Optional. What is in it, and anything editors should know." className="mt-5">
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={400} placeholder="What is in it: the arc, the fights, no subtitles…" className={cn(input, "h-auto resize-none py-3")} />
              </Field>
            </Step>
          )}
        </ol>

        {/* -------- Right: preview + checklist + submit -------- */}
        <aside className="space-y-3 xl:sticky xl:top-[72px]">
          <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0c0d0e]">
            <div className="relative aspect-video bg-ink-800">
              {thumb ? (
                // eslint-disable-next-line @next/next/no-img-element -- browser ka object URL, next/image nahi chahiye
                <img src={thumb} alt="" className="absolute inset-0 size-full object-cover" />
              ) : (
                <span className="absolute inset-0 grid place-items-center text-white/25">
                  <ImageIcon className="size-7" />
                </span>
              )}
              {quality && <span className="absolute top-2 right-2 rounded-md bg-black/65 px-1.5 py-0.5 font-mono text-[10px] text-accent-300">{quality}</span>}
            </div>
            <div className="p-4">
              <p className="truncate text-[14.5px] font-semibold">{character.trim() || "Character"}</p>
              <p className="truncate text-[12.5px] text-white/50">
                {source?.title ?? "Title"}
                {season.trim() && ` · ${season.trim()}`}
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {[kindTitle, styleTitle, separate ? "Separate clips" : format === "combined" ? "One video" : null, audio ? audio.toUpperCase() : null, method === "link" && host ? `${host} link` : null]
                  .filter(Boolean)
                  .map((t) => (
                    <span key={t} className="rounded-md px-2 py-0.5 font-mono text-[10px] tracking-wide text-white/60 uppercase ring-1 ring-white/10">
                      {t}
                    </span>
                  ))}
              </div>
              <p className="mt-3 font-mono text-[11px] text-white/45">
                {[
                  fps && `${fps} fps`,
                  separate ? files.length > 0 && `${files.length} clips` : Number(clipCount) > 0 && `${clipCount} clips`,
                  method === "link" ? Number(linkSize) > 0 && `${linkSize} GB` : totalBytes > 0 && fmtSize(totalBytes),
                  method === "link" ? linkDuration.trim() : videoSeconds && fmtDuration(videoSeconds),
                ]
                  .filter(Boolean)
                  .join(" · ") || "Specs show up as you fill them in"}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4">
            {ready ? (
              <p className="flex items-center gap-2 text-[13px] font-medium text-accent-300">
                <Check className="size-4" /> Ready to {owner ? "publish" : "send for review"}
              </p>
            ) : (
              <>
                <p className="font-mono text-[10px] tracking-[0.14em] text-white/40 uppercase">Still to do</p>
                <ul className="mt-2 space-y-1.5 text-[12.5px] text-white/60">
                  {(kind ? (steps.slice(0, -1).some((s) => !done[s]) ? ["Finish the steps on the left"] : missing) : ["Choose what you are uploading"]).slice(0, 6).map((m) => (
                    <li key={m} className="flex gap-2">
                      <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-white/35" />
                      {m}
                    </li>
                  ))}
                </ul>
              </>
            )}
            <button type="button" disabled={!ready} onClick={() => setSent("review")} className={cn(primaryBtn, "mt-4 h-11 w-full")}>
              <Sparkles className="size-4" /> {owner ? "Publish pack" : "Send for review"}
            </button>
            <button type="button" disabled={!kind} onClick={() => setSent("draft")} className="mt-2 h-10 w-full rounded-xl text-[13px] text-white/60 transition-colors hover:text-white disabled:opacity-40">
              Save as draft
            </button>
            {!owner && <p className="mt-1 text-center text-[11.5px] text-white/35">The L4 team checks every pack before it goes live.</p>}
          </div>
        </aside>
      </div>
    </div>
  );
}

/* ---------------- Pieces ---------------- */

const input =
  "h-11 w-full rounded-xl border border-white/10 bg-[#0f1011] px-3.5 text-[14px] text-white outline-none transition-colors placeholder:text-white/30 focus:border-accent-400/60 disabled:opacity-40";
const primaryBtn =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-accent-400 px-4 text-[13.5px] font-semibold text-on-accent transition-colors hover:bg-accent-300 disabled:cursor-not-allowed disabled:bg-white/[0.07] disabled:text-white/35";

function Step({ n, title, summary, open, done, locked, onEdit, children }: { n: number; title: string; summary?: string | null; open: boolean; done: boolean; locked?: boolean; onEdit: () => void; children: React.ReactNode }) {
  if (locked) return null;
  return (
    <li className={cn("rounded-2xl border transition-colors", open ? "border-white/12 bg-[#0c0d0e]/90 p-4 sm:p-5" : "border-white/[0.07] bg-white/[0.015] px-4 py-3")}>
      <div className="flex items-center gap-3">
        <span className={cn("grid size-6 shrink-0 place-items-center rounded-full font-mono text-[11px]", done && !open ? "bg-accent-400/15 text-accent-300" : open ? "bg-accent-400 text-on-accent" : "bg-white/[0.06] text-white/50")}>
          {done && !open ? <Check className="size-3.5" /> : n}
        </span>
        <h3 className={cn("min-w-0 flex-1 truncate", open ? "text-[15px] font-semibold" : "text-[13.5px] text-white/55")}>
          {title}
          {!open && summary && <span className="ml-2 font-medium text-white">{summary}</span>}
        </h3>
        {!open && done && (
          <button type="button" onClick={onEdit} className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[12px] text-white/55 transition-colors hover:bg-white/[0.05] hover:text-white">
            <Pencil className="size-3" /> Change
          </button>
        )}
      </div>
      {open && <div className="mt-4">{children}</div>}
    </li>
  );
}

function Choice({ on, icon, title, text, note, disabled, onClick }: { on: boolean; icon?: React.ReactNode; title: string; text: string; note?: string; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "group flex h-full gap-3 rounded-xl border p-3.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45",
        on ? "border-accent-400/60 bg-accent-400/[0.07]" : "border-white/[0.08] bg-white/[0.02] enabled:hover:border-white/20",
      )}
    >
      {icon && (
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg [&>svg]:size-4.5", on ? "bg-accent-400 text-on-accent" : "bg-white/[0.05] text-white/70")}>{icon}</span>
      )}
      <span className="min-w-0">
        <span className="flex items-center gap-2 text-[14px] font-semibold text-white">
          {title}
          {on && <Check className="size-3.5 text-accent-300" />}
        </span>
        <span className="mt-0.5 block text-[12.5px] leading-snug text-white/50">{text}</span>
        {note && <span className="mt-1.5 block text-[11.5px] leading-snug text-amber-200/70">{note}</span>}
      </span>
    </button>
  );
}

function Field({ label, hint, className, children }: { label: string; hint?: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={cn("block min-w-0", className)}>
      <span className="mb-1.5 block text-[12.5px] font-medium text-white/75">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-[11.5px] leading-snug text-white/40">{hint}</span>}
    </label>
  );
}

function Segmented({ value, options, onChange }: { value: string; options: [value: string, label: string][]; onChange: (v: string) => void }) {
  return (
    <div role="radiogroup" className="flex h-11 gap-1 rounded-xl border border-white/10 bg-[#0f1011] p-1">
      {options.map(([v, l]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={cn("min-w-0 flex-1 rounded-lg px-2 text-[13px] whitespace-nowrap transition-colors", value === v ? "bg-accent-400 font-semibold text-on-accent" : "text-white/60 hover:bg-white/[0.05] hover:text-white")}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

function FileDrop({ separate, files, seconds, totalBytes, onAdd, onClear }: { separate: boolean; files: File[]; seconds: number | null; totalBytes: number; onAdd: (f: FileList | null) => void; onClear: () => void }) {
  const [over, setOver] = useState(false);
  return (
    <div className="min-w-0">
      <span className="mb-1.5 block text-[12.5px] font-medium text-white/75">{separate ? "Clip files" : "Video file"}</span>
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          onAdd(e.dataTransfer.files);
        }}
        className={cn("flex min-h-[150px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-6 text-center transition-colors", over ? "border-accent-400 bg-accent-400/[0.06]" : "border-white/15 bg-white/[0.015] hover:border-white/30")}
      >
        <input type="file" accept="video/*,.mkv" multiple={separate} className="sr-only" onChange={(e) => onAdd(e.target.files)} />
        <CloudUpload className="size-6 text-accent-300" />
        <span className="mt-2 text-[13.5px] font-medium text-white">{separate ? "Drop all the clips here" : "Drop the video here"}</span>
        <span className="mt-1 text-[12px] text-white/45">{separate ? "Each file becomes one numbered clip, sorted by file name." : "MP4, MOV or MKV in the original quality. No re-encoding."}</span>
      </label>
      {files.length > 0 && (
        <div className="mt-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
          <div className="flex items-center justify-between gap-3 text-[12.5px]">
            <span className="text-white/75">
              {separate ? `${files.length} clips` : files[0].name} · {fmtSize(totalBytes)}
              {!separate && seconds ? ` · ${fmtDuration(seconds)}` : ""}
            </span>
            <button type="button" onClick={onClear} aria-label="Remove files" className="grid size-7 place-items-center rounded-lg text-white/50 hover:bg-white/[0.06] hover:text-white">
              <X className="size-3.5" />
            </button>
          </div>
          {separate && (
            <ol className="mt-2 grid max-h-40 gap-x-4 gap-y-1 overflow-y-auto font-mono text-[11px] text-white/45 sm:grid-cols-2">
              {files.map((f, i) => (
                <li key={f.name + i} className="flex min-w-0 gap-2">
                  <span className="text-accent-300">{String(i + 1).padStart(2, "0")}</span>
                  <span className="truncate">{f.name}</span>
                  <span className="ml-auto shrink-0">{fmtSize(f.size)}</span>
                </li>
              ))}
            </ol>
          )}
          <p className="mt-2 text-[11.5px] text-white/35">{separate ? "Clip count, sizes and lengths are filled in for you." : "Size and length are filled in for you."} Files upload when you send the pack.</p>
        </div>
      )}
    </div>
  );
}

function ThumbDrop({ thumb, onPick }: { thumb: string | null; onPick: (f: File | null) => void }) {
  return (
    <div className="min-w-0">
      <span className="mb-1.5 block text-[12.5px] font-medium text-white/75">Thumbnail</span>
      <label className="relative block aspect-video cursor-pointer overflow-hidden rounded-xl border border-dashed border-white/15 bg-white/[0.015] transition-colors hover:border-white/30">
        <input type="file" accept="image/*" className="sr-only" onChange={(e) => onPick(e.target.files?.[0] ?? null)} />
        {thumb ? (
          // eslint-disable-next-line @next/next/no-img-element -- browser ka object URL
          <img src={thumb} alt="Thumbnail preview" className="absolute inset-0 size-full object-cover" />
        ) : (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-center">
            <ImageIcon className="size-5 text-white/40" />
            <span className="text-[12px] text-white/50">16:9 image</span>
          </span>
        )}
      </label>
      <span className="mt-1.5 block text-[11.5px] text-white/40">Shown on the pack row and as the preview poster.</span>
    </div>
  );
}

/** Sirf team (owner / staff) abhi; asli: creator = Discord user jise owner ne upload ki permission di */
function CreatorsOnly() {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/12 px-6 py-14 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-white/[0.05] text-white/60">
        <CloudUpload className="size-5" />
      </span>
      <h3 className="mt-5 text-[17px] font-semibold">Uploads are for approved creators</h3>
      <p className="mt-1.5 max-w-sm text-[13.5px] leading-relaxed text-white/50">Cut clean packs? Apply as a creator. Once L4 approves you, you can upload here.</p>
      <Link href="/creators/apply" className={cn(primaryBtn, "mt-6 h-10")}>
        Apply as a creator <ArrowRight className="size-4" />
      </Link>
    </div>
  );
}

function Sent({ status, owner, again }: { status: "review" | "draft"; owner: boolean; again: () => void }) {
  const title = status === "draft" ? "Saved as a draft" : owner ? "Pack published" : "Sent for review";
  const text =
    status === "draft"
      ? "Pick it up any time from My uploads."
      : owner
        ? "It is live on its title page and in Fresh drops."
        : "The L4 team checks it and you get a Discord ping when it goes live.";
  return (
    <div className="flex flex-col items-center rounded-2xl border border-white/10 bg-[#0c0d0e]/90 px-6 py-14 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-accent-400 text-on-accent">
        <Check className="size-6" strokeWidth={3} />
      </span>
      <h3 className="mt-5 font-display text-[1.4rem] font-bold tracking-[-0.02em]">{title}</h3>
      <p className="mt-1.5 max-w-sm text-[13.5px] leading-relaxed text-white/55">{text}</p>
      <p className="mt-1 text-[12px] text-white/35">Design preview: nothing was uploaded.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Link href="/account/uploads" className={cn(primaryBtn, "h-10")}>
          My uploads <ArrowRight className="size-4" />
        </Link>
        <button type="button" onClick={again} className="h-10 rounded-xl border border-white/10 px-4 text-[13.5px] text-white/75 hover:border-white/25 hover:text-white">
          Upload another
        </button>
      </div>
    </div>
  );
}
