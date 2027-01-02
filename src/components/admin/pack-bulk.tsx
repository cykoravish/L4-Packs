"use client";

import { useEffect, useRef, useState } from "react";
import { Check, CircleAlert, LoaderCircle } from "lucide-react";
import { savePack } from "@/app/admin/upload/actions";
import { Field, primaryBtn, Segmented } from "@/components/site/form-bits";
import { typeLabel, typePlural } from "@/lib/catalog";
import { frameImage, ImageError, storeImage, type PickedImage } from "@/lib/image-tools";
import { autoTitle } from "@/lib/pack-meta";
import { packPreview, storePreview, within } from "@/lib/preview-maker";
import { belowMinimum, castName, formatLength, fpsOptions, originProblem, PACK_TITLE_MAX, parseLength, qualities, type PackKind, type Quality } from "@/lib/pack-rules";
import { forgetUploads, useUploads, type UploadItem } from "@/lib/uploader";
import { cn, countOf } from "@/lib/utils";
import { probeVideo, qualityOf, THUMB_W } from "@/lib/video-probe";
import { FileUploads } from "./file-uploads";
import { APPROVAL_NOTE, DEMO_NOTE, field, Group } from "./form-steps";
import { OriginField } from "./origin-field";
import type { Draft } from "./pack-form";
import { CharacterPick, MoreCharacters, SourcePick, storeExtras, storeNewPhoto, type PickedCharacter } from "./title-pick";

/**
 * Kai videos ek saath, har ek apna pack / intro (client §20, §31; "Upload in bulk" permission). Title, processing, fps sab ek baar;
 * character, naam, season har video ka apna. Ek-ek karke save hota hai: ek galat ho toh baaki phir bhi ja chuke hote hain.
 */

/** Haath se badla hua. `character` undefined = upar wala */
type Row = { character?: PickedCharacter | null; /** undefined = upar wale (character bhi upar wala ho tab) */ extras?: PickedCharacter[]; title?: string; season?: string; clips?: string; quality?: Quality; length?: string; allow?: boolean; note?: string };
type Seen = { seconds: number | null; quality: Quality | null; thumb: PickedImage };
type Problem = { message: string; duplicate: boolean };

// Doosre admin page pe jaake aao toh rows ki likhi cheezein wahin milein (files uploader mein rehti hain)
let keptRows: Record<string, Row> = {};

type Props = {
  draft: Draft;
  kind: PackKind;
  scope: string;
  owner: boolean;
  direct: boolean;
  onChange: (next: Partial<Draft>) => void;
  onDone: (title: string, text: string) => void;
};

export function PackBulk({ draft, kind, scope, owner, direct, onChange, onDone }: Props) {
  const files = useUploads(scope).items;
  const [rows, setRows] = useState<Record<string, Row>>(() => keptRows);
  const [seen, setSeen] = useState<ReadonlyMap<File, Seen>>(new Map());
  const [problems, setProblems] = useState<Record<string, Problem>>({});
  const [now, setNow] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [report, setReport] = useState<string | null>(null);
  /** Is baar ke liye kitne save ho chuke: kuch mein dikkat ho toh wahi list mein reh jaate hain */
  const [count, setCount] = useState({ live: 0, waiting: 0 });
  useEffect(() => {
    keptRows = rows;
  }, [rows]);
  const edit = (id: string, next: Row) => {
    setRows((r) => ({ ...r, [id]: { ...r[id], ...next } }));
    setProblems(({ [id]: _, ...rest }) => rest);
  };

  // Har video ek baar: length, resolution, thumbnail (video-probe khud do-do karke padhta hai)
  const asked = useRef(new WeakSet<File>());
  useEffect(() => {
    for (const { file } of files) {
      if (asked.current.has(file)) continue;
      asked.current.add(file);
      void packPreview(file); // chhota preview, upload chalte chalte banta hai
      probeVideo(file, THUMB_W).then((p) => setSeen((m) => new Map(m).set(file, { seconds: p.seconds, quality: qualityOf(p), thumb: p.frame && frameImage(p.frame) })));
    }
  }, [files]);

  const { source } = draft;
  // Har video mein kai clips / intros: ginti bhi likhni hai
  const counted = draft.format === "combined";
  const read = (item: UploadItem) => {
    const row = rows[item.id] ?? {};
    const video = seen.get(item.file);
    const typed = video !== undefined && video.seconds === null;
    const seconds = typed ? parseLength(row.length ?? "") : (video?.seconds ?? null);
    const character = row.character === undefined ? draft.character : row.character;
    const extras = row.extras ?? (row.character === undefined ? draft.extras : []);
    const quality = row.quality ?? video?.quality ?? draft.quality;
    const clips = Number(row.clips) || 0;
    const short = counted && !clips ? null : belowMinimum({ type: kind, format: counted ? "combined" : null, seconds, clips, youtube: false });
    const todo = [
      item.state === "error" ? "The upload failed" : item.state !== "done" && "Uploading",
      !video && "Reading the video",
      short,
      !character && (source?.people ? "Name the role or moment" : "Pick the character"),
      counted && !clips && (kind === "intro" ? "Type how many intros" : "Type the clip count"),
      typed && !seconds && "Type the length",
      video && !quality && "Choose the resolution",
    ].filter(Boolean) as string[];
    return { row, video, typed, seconds, character, extras, quality, clips, todo };
  };
  const list = files.map((item) => ({ item, ...read(item) }));
  const ready = list.filter((r) => !r.todo.length);
  const shared = [!source && "Pick the title", !draft.fps && "Choose the fps", owner && !draft.credit.trim() && "Type the credit", draft.origin && originProblem(draft.origin), !files.length && "Add the videos"].filter(Boolean) as string[];

  // Jo pehle se L4 pe hain: sab ke liye ek hi faisla (client, 29 Dec), har video pe alag se nahi
  const twins = ready.filter((r) => problems[r.item.id]?.duplicate);

  /** `twinsAs`: sirf duplicate wale, is faisle ke saath (owner: publish anyway, creator: ek wajah sab ke liye) */
  async function save(twinsAs?: Pick<Row, "allow" | "note">) {
    const batch = twinsAs ? twins.map((r) => ({ ...r, row: { ...r.row, ...twinsAs } })) : ready;
    if (busy || shared.length || !batch.length || !source || !draft.fps) return;
    setReport(null);
    let live = 0, waiting = 0, failed = 0;
    const photos = new Map<PickedCharacter, string | null>();
    const extrasOf = new Map<PickedCharacter[], PickedCharacter[]>(); // saare rows mein ek hi list: photo ek baar jaaye
    for (const [n, r] of batch.entries()) {
      setBusy(`Saving ${n + 1} of ${batch.length}`);
      setNow(r.item.id);
      try {
        const c = r.character!;
        if (!photos.has(c)) photos.set(c, await storeNewPhoto(c));
        if (!extrasOf.has(r.extras)) extrasOf.set(r.extras, await storeExtras(r.extras));
        const result = await savePack({
          bulk: true,
          youtube: null,
          origin: draft.origin,
          type: kind,
          title: r.row.title ?? "",
          scenepackType: draft.spType,
          customType: draft.customType,
          processing: draft.processing,
          format: counted ? "combined" : null,
          method: "upload",
          sourceId: source.id,
          characterId: c.id,
          newCharacter: c.name,
          newCharacterImage: photos.get(c) ?? null,
          extras: extrasOf.get(r.extras)!.filter((x) => x.name.toLowerCase() !== c.name.toLowerCase()).map(({ id, name, image }) => ({ id, name, image: id === null ? image : null })),
          season: r.row.season ?? draft.season,
          audio: draft.audio || null,
          quality: r.quality!,
          fps: draft.fps,
          clipCount: r.clips,
          description: draft.description,
          credit: draft.credit,
          thumb: (await storeImage(r.video!.thumb)) ?? "",
          preview: await storePreview(await within(packPreview(r.item.file), 60_000)),
          seconds: r.seconds,
          typedLength: r.typed,
          link: "",
          linkGb: 0,
          uploadId: r.item.uploadId,
          clips: [],
          allowDuplicate: r.row.allow === true,
          duplicateNote: r.row.note ?? "",
        });
        if (result.ok) {
          if (result.value!.status === "published") live++;
          else waiting++;
          forgetUploads([r.item.id]);
          setRows(({ [r.item.id]: _, ...rest }) => rest);
        } else {
          failed++;
          setProblems((p) => ({ ...p, [r.item.id]: { message: result.message, duplicate: /already on L4/.test(result.message) } }));
        }
      } catch (e) {
        failed++;
        setProblems((p) => ({ ...p, [r.item.id]: { message: e instanceof ImageError ? e.message : "Couldn't reach the server. Try this one again.", duplicate: false } }));
      }
    }
    setBusy(null);
    setNow(null);
    const total = { live: count.live + live, waiting: count.waiting + waiting };
    if (list.length === live + waiting) {
      setCount({ live: 0, waiting: 0 });
      const parts = [total.live && `${total.live} published`, total.waiting && `${total.waiting} sent for approval`].filter(Boolean).join(", ");
      return onDone(parts, `${source.title}. ${total.live ? DEMO_NOTE.replace("It is", "They are") : APPROVAL_NOTE.replace("It goes", "They go").replace("approves it", "approves them")}`);
    }
    setCount(total);
    setReport(`${live + waiting} saved${failed ? `, ${failed} not saved: see the reason on each one` : ""}. The rest stay in the list.`);
  }

  return (
    <fieldset disabled={busy !== null} className="min-w-0 space-y-5">
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <SourcePick use="pack" value={source} onPick={(s) => onChange({ source: s, character: null, extras: [], audio: "" })} />
        {source && (
          <div className="min-w-0">
            <CharacterPick key={source.id} use="pack" source={source} owner={owner} value={draft.character} onPick={(character) => onChange({ character })} />
            {draft.character && <MoreCharacters source={source} owner={owner} main={draft.character} value={draft.extras} onChange={(extras) => onChange({ extras })} />}
          </div>
        )}
        <Group label={draft.processing?.includes("interpolated") ? "Fps after interpolation" : "Fps"}>
          <Segmented value={String(draft.fps ?? "")} options={fpsOptions(draft.processing).map((f) => [String(f), String(f)])} onChange={(v) => onChange({ fps: Number(v) })} />
        </Group>
        {source?.categoryId === "anime" && (
          <Group label="Audio">
            <Segmented value={draft.audio} options={[["", "None"], ["sub", "Sub"], ["dub", "Dub"]]} onChange={(v) => onChange({ audio: v as Draft["audio"] })} />
          </Group>
        )}
        {owner && (
          <Field label="Credit">
            <input value={draft.credit} onChange={(e) => onChange({ credit: e.target.value })} maxLength={40} className={field} />
          </Field>
        )}
        <OriginField many value={draft.origin} onChange={(origin) => onChange({ origin })} className="sm:col-span-2" />
        <Field label="Description" className="sm:col-span-2" hint="Used for every video in the list.">
          <textarea value={draft.description} onChange={(e) => onChange({ description: e.target.value })} rows={2} maxLength={400} placeholder="Optional" className={cn(field, "h-auto resize-y py-2.5")} />
        </Field>
      </div>

      <div className="border-t border-white/[0.06] pt-5">
        <p className="text-[12.5px] font-medium text-white/75">Videos</p>
        <p className="mt-0.5 mb-2 text-[12px] text-white/50">The character above is used for all of them. Change it on a video if it is a different one.</p>
        <FileUploads
          scope={scope}
          kind="pack-video"
          multiple
          label="Choose or drop the videos"
          row={(item) => {
            const r = read(item);
            const problem = problems[item.id];
            const name = item.file.name;
            return {
              lead: <Thumb image={r.video?.thumb ?? null} busy={now === item.id} />,
              body: (
                <div className="space-y-2">
                  <div className={cn("grid items-start gap-2", counted ? "sm:grid-cols-[minmax(0,1fr)_110px_80px_110px]" : "sm:grid-cols-[minmax(0,1fr)_110px_110px]")}>
                    <input
                      aria-label={`Title of ${name}`}
                      value={r.row.title ?? ""}
                      onChange={(e) => edit(item.id, { title: e.target.value })}
                      maxLength={PACK_TITLE_MAX}
                      placeholder={r.character ? autoTitle(castName([r.character, ...r.extras].map((c) => c.name)), { type: kind, scenepackType: draft.spType ?? undefined, customType: draft.customType.trim() }) : "Title, optional"}
                      className={cn(field, "h-10")}
                    />
                    <input aria-label={`Season or episode of ${name}`} value={r.row.season ?? ""} onChange={(e) => edit(item.id, { season: e.target.value })} maxLength={24} placeholder="S1 EP2" className={cn(field, "h-10")} />
                    {counted && (
                      <input aria-label={`${kind === "intro" ? "Number of intros in" : "Clip count of"} ${name}`} inputMode="numeric" value={r.row.clips ?? ""} onChange={(e) => edit(item.id, { clips: e.target.value.replace(/\D/g, "").slice(0, 4) })} placeholder={kind === "intro" ? "Intros" : "Clips"} className={cn(field, "h-10")} />
                    )}
                    <select aria-label={`Resolution of ${name}`} value={r.quality ?? ""} onChange={(e) => edit(item.id, { quality: e.target.value as Quality })} className={cn(field, "h-10 px-2.5")}>
                      <option value="" disabled>
                        Quality
                      </option>
                      {qualities.map((q) => (
                        <option key={q}>{q}</option>
                      ))}
                    </select>
                  </div>
                  {source &&
                    (r.row.character === undefined && draft.character ? (
                      <p className="text-[12.5px] text-white/60">
                        {draft.character.name}{" "}
                        <button type="button" onClick={() => edit(item.id, { character: null })} className="ml-1 text-white underline underline-offset-2">
                          Change
                        </button>
                      </p>
                    ) : (
                      (r.row.character !== undefined || !draft.character) && <CharacterPick use="pack" source={source} owner={owner} value={r.row.character ?? null} optional onPick={(character) => edit(item.id, { character })} />
                    ))}
                  {source && r.character && <MoreCharacters source={source} owner={owner} main={r.character} value={r.extras} onChange={(extras) => edit(item.id, { extras })} />}
                  {r.typed && (
                    <label className="flex items-center gap-2.5 text-[12px] text-white/60">
                      <span className="w-20 shrink-0">
                        <input value={r.row.length ?? ""} onChange={(e) => edit(item.id, { length: e.target.value.replace(/[^\d:]/g, "").slice(0, 8) })} placeholder="8:27" aria-label={`Length of ${name}`} className={cn(field, "h-10")} />
                      </span>
                      Your browser can&apos;t read this video, so type its length.
                    </label>
                  )}
                  {problem ? (
                    <div role="alert" className="rounded-lg bg-rose-400/10 px-3 py-2 text-[12.5px] leading-snug text-rose-200">
                      {problem.message}
                      {problem.duplicate &&
                        (owner ? (
                          <button type="button" onClick={() => edit(item.id, { allow: true })} className="ml-2 text-white underline underline-offset-2">
                            Publish it anyway
                          </button>
                        ) : (
                          <DuplicateNote onSave={(note) => edit(item.id, { note })} />
                        ))}
                    </div>
                  ) : (
                    <p className={cn("flex items-center gap-1.5 text-[12px]", r.todo.length ? "text-amber-200/90" : "text-accent-300")}>
                      {r.todo.length ? <CircleAlert className="size-3.5 shrink-0" /> : <Check className="size-3.5 shrink-0" />}
                      {r.todo.length ? r.todo.join(". ") : [r.seconds && formatLength(r.seconds), r.row.allow || r.row.note ? "duplicate allowed" : "ready"].filter(Boolean).join(", ")}
                    </p>
                  )}
                </div>
              ),
            };
          }}
        />
      </div>

      <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5">
        {report && (
          <p role="status" className="mb-3 text-[13px] text-amber-100">
            {report}
          </p>
        )}
        {twins.length > 1 && busy === null && (
          <div className="mb-3 rounded-lg bg-rose-400/10 px-3 py-2.5 text-[13px] leading-snug text-rose-200">
            <p>{twins.length} of these are already on L4.</p>
            {owner ? (
              <button type="button" onClick={() => save({ allow: true })} className="mt-2 h-10 rounded-xl bg-white/[0.1] px-3.5 text-white hover:bg-white/[0.16]">
                Publish all {twins.length} anyway
              </button>
            ) : (
              <DuplicateNote label={`Send all ${twins.length}`} onSave={(note) => save({ note })} />
            )}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[12.5px] leading-snug text-white/60">
            {shared.length ? shared.join(". ") : `${ready.length} of ${countOf(files.length, "video")} ready${ready.length < files.length ? ". Only the ready ones are saved" : ""}`}
            {!owner && !(direct && source?.published) && <span className="block text-white/45">{APPROVAL_NOTE.replace("It goes", "They go").replace("approves it", "approves them")}</span>}
          </p>
          <button type="button" onClick={() => save()} disabled={busy !== null || shared.length > 0 || !ready.length} className={cn(primaryBtn, "h-11 max-sm:w-full")}>
            {busy ? (
              <>
                <LoaderCircle className="size-4 animate-spin" /> <span aria-live="polite">{busy}</span>
              </>
            ) : (
              `${owner || (direct && source?.published) ? "Publish" : "Send"} ${ready.length || ""} ${ready.length === 1 ? typeLabel[kind] : typePlural[kind]}`
            )}
          </button>
        </div>
      </div>
    </fieldset>
  );
}

/** Wajah poori likh ke "Use": har akshar pe problem box band na ho */
function DuplicateNote({ onSave, label = "Use" }: { onSave: (note: string) => void; label?: string }) {
  const [text, setText] = useState("");
  return (
    <span className="mt-2 flex gap-2">
      <input aria-label="Why should it be added too?" value={text} onChange={(e) => setText(e.target.value)} maxLength={300} placeholder={label === "Use" ? "Why should it be added too?" : "Why should they be added too? One reason for all"} className={cn(field, "h-10")} />
      <button type="button" disabled={text.trim().length < 5} onClick={() => onSave(text.trim())} className="h-10 shrink-0 rounded-xl bg-white/[0.08] px-3.5 text-[13px] text-white disabled:opacity-40">
        {label}
      </button>
    </span>
  );
}

function Thumb({ image, busy }: { image: PickedImage; busy: boolean }) {
  return (
    <span className="relative grid aspect-video w-20 place-items-center overflow-hidden rounded-lg bg-white/[0.06] sm:w-28">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {image?.kind === "file" && <img src={image.preview} alt="" className="size-full object-cover" />}
      {busy && (
        <span className="absolute inset-0 grid place-items-center bg-black/60">
          <LoaderCircle className="size-5 animate-spin text-accent-300" />
        </span>
      )}
    </span>
  );
}
