"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeftRight, Image as ImageIcon, Pause, Play } from "lucide-react";
import { checkKitDuplicates, saveKit } from "@/app/admin/upload/actions";
import { Field, Segmented } from "@/components/site/form-bits";
import { probeAudio, type AudioProbe } from "@/lib/audio-probe";
import { ImageError, savedImage, storeImage } from "@/lib/image-tools";
import {
  groupName,
  kitCount,
  kits,
  MAX_KIT,
  titleFromFile,
  trackFromFile,
  trackOrders,
  type FileKit,
  type KitDuplicate,
  type KitGroup,
  type KitItem,
  type TrackOrder,
} from "@/lib/kit-rules";
import { formatLength, parseLength, type UploadSource } from "@/lib/pack-rules";
import { probePicture, type PictureProbe } from "@/lib/picture-probe";
import { forgetUploads, useUploads, type UploadItem } from "@/lib/uploader";
import { cn } from "@/lib/utils";
import { FileUploads } from "./file-uploads";
import { APPROVAL_NOTE, DEMO_NOTE, DoneCard, field, SaveBox } from "./form-steps";
import { GroupPick } from "./group-pick";
import { CharacterPick, SourcePick, storeNewPhoto, type PickedCharacter } from "./title-pick";

/**
 * Music, SFX, voice lines aur pictures ka upload. Common cheez (genre / folder / character) ek baar, phir kai files
 * ek saath: naam file ke naam se, length + waveform / picture size file se. Har naam badla ja sakta hai.
 */

/** Haath se badla hua. Jo na badla ho woh file se aata hai */
type Edit = { title?: string; artist?: string; length?: string };
const start = {
  groupId: null as string | null,
  source: null as UploadSource | null,
  character: null as PickedCharacter | null,
  artist: "",
  order: "title-first" as TrackOrder,
  credit: "L4 Team",
  edits: {} as Record<string, Edit>,
  allow: false,
  note: "",
};
type Draft = typeof start;

// Doosre admin page pe jaake aao toh form wahin mile (files uploader mein rehti hain)
const kept: Partial<Record<FileKit, Draft>> = {};

const labels: Record<FileKit, string> = {
  music: "Choose or drop the tracks",
  sfx: "Choose or drop the sounds",
  "voice-line": "Choose or drop the voice lines",
  picture: "Choose or drop the pictures",
};

/** Har file ek baar padho; jaise-jaise padhi jaaye list bharti hai */
function useProbes<T>(files: readonly UploadItem[], probe: (f: File) => Promise<T>) {
  const [read, setRead] = useState<ReadonlyMap<File, T>>(new Map());
  const asked = useRef(new WeakSet<File>());
  useEffect(() => {
    for (const { file } of files) {
      if (asked.current.has(file)) continue;
      asked.current.add(file);
      probe(file).then((r) => setRead((m) => new Map(m).set(file, r)));
    }
  }, [files, probe]);
  return read;
}

// Save fail hoke phir dabaya: jo preview ja chuka woh dobara na jaaye
const sentPreviews = new WeakMap<File, string>();

export function KitForm({ kind, owner, groups, canManage }: { kind: FileKit; owner: boolean; groups: KitGroup[]; canManage: boolean }) {
  const [draft, setDraft] = useState<Draft>(() => kept[kind] ?? start);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ title: string; text: string } | null>(null);
  const player = usePlayer();
  useEffect(() => {
    // Save ho gaya aur "Another…" dabaye bina chale gaye: wapas aao toh form khaali mile
    kept[kind] = saved ? undefined : draft;
  }, [kind, draft, saved]);
  const set = (next: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...next }));
    setError(null);
  };
  const edit = (id: string, next: Edit) => {
    setDraft((d) => ({ ...d, edits: { ...d.edits, [id]: { ...d.edits[id], ...next } } }));
    setError(null);
  };

  const scope = `kit-${kind}`;
  const files = useUploads(scope).items;
  const picture = kind === "picture";
  const grouped = kind === "music" || kind === "sfx" || kind === "picture" ? kind : null;
  const titled = kind === "voice-line" || kind === "picture" ? kind : null;
  const read = useProbes<AudioProbe | PictureProbe>(files, picture ? probePicture : probeAudio);
  const { source, character } = draft;

  // ---------- Har file ki details: haath ka likha, warna file se
  const rows = files.map((item) => {
    const e = draft.edits[item.id] ?? {};
    const probe = read.get(item.file);
    if (picture) {
      const size = probe as PictureProbe | undefined;
      // Camera / download ke naam (IMG_2034) bekaar hote hain: title ho toh usse naam banao, warna file ka naam
      const base = character?.name ?? source?.title;
      const auto = base ? `${base}${files.length > 1 ? ` ${files.indexOf(item) + 1}` : ""}` : titleFromFile(item.file.name);
      return { item, probed: probe !== undefined, size, title: e.title ?? auto, artist: "", seconds: null, peaks: null, askLength: false, length: "" };
    }
    const audio = probe as AudioProbe | undefined;
    const fromFile = kind === "music" ? trackFromFile(item.file.name, draft.order) : { title: titleFromFile(item.file.name), artist: "" };
    const askLength = audio !== undefined && audio.seconds === null;
    return {
      item,
      probed: probe !== undefined,
      size: undefined,
      title: e.title ?? fromFile.title,
      artist: e.artist ?? (fromFile.artist || draft.artist),
      seconds: askLength ? parseLength(e.length ?? "") : (audio?.seconds ?? null),
      peaks: audio?.peaks ?? null,
      askLength,
      length: e.length ?? "",
    };
  });
  const byId = new Map(rows.map((r) => [r.item.id, r]));

  // ---------- Duplicate check
  const query =
    rows.length && rows.length <= MAX_KIT
      ? JSON.stringify([draft.groupId, source?.id ?? null, character?.id ?? null, character?.name ?? "", rows.map((r) => [r.title.trim(), r.artist.trim(), r.item.state === "done" ? r.item.uploadId : ""])])
      : null;
  const [checked, setChecked] = useState<{ query: string; list: KitDuplicate[] } | null>(null);
  const [checkAgain, setCheckAgain] = useState(0);
  useEffect(() => {
    if (!query) return;
    let live = true;
    const [groupId, sourceId, characterId, newCharacter, items] = JSON.parse(query) as [string | null, number | null, number | null, string, [string, string, string][]];
    const timer = setTimeout(async () => {
      const r = await checkKitDuplicates({ kind, groupId, sourceId, characterId, newCharacter, items: items.map(([title, artist, uploadId]) => ({ title, artist, uploadId })) }).catch(() => null);
      // Fail ho toh chup: save karte waqt server phir bhi check karta hai
      if (live && r?.ok) setChecked({ query, list: r.value ?? [] });
    }, 500);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [kind, query, checkAgain]);
  // Naya jawab aane tak purana hi dikhe, warna har akshar pe warning jhapakti
  const twins = new Map((query && checked ? checked.list : []).flatMap((d) => (rows[d.item] ? [[rows[d.item].item.id, d] as const] : [])));
  const twinsOk = !twins.size || (owner ? draft.allow : draft.note.trim().length > 4);

  // ---------- Kya bacha hai
  const unsent = files.filter((f) => f.state !== "done");
  const failed = unsent.some((f) => f.state === "error");
  const total = files.reduce((n, f) => n + f.file.size, 0);
  const percent = total ? Math.floor((files.reduce((n, f) => n + f.sent, 0) / total) * 100) : 0;
  const todo = [
    grouped && !draft.groupId && `Choose the ${groupName[grouped].toLowerCase()}`,
    kind === "voice-line" && !source && "Pick the title",
    kind === "voice-line" && source && !character && (source.people ? "Name the role or moment" : "Pick the character"),
    !files.length && `Add the ${kits[kind].many}`,
    files.length > MAX_KIT && `Remove ${files.length - MAX_KIT}, you can save ${MAX_KIT} at once`,
    failed && "Fix or remove the failed files",
    unsent.length > 0 && !failed && `Wait for the upload (${percent}%)`,
    rows.some((r) => !r.probed) && !unsent.length && "Reading the files",
    rows.some((r) => r.size === null) && "Remove the pictures that can't be opened",
    rows.some((r) => !r.title.trim()) && `Name every ${kits[kind].one}`,
    kind === "music" && rows.some((r) => !r.artist.trim()) && "Type the artist of every track",
    rows.some((r) => r.askLength && !r.seconds) && "Type the missing lengths",
    !twinsOk && (owner ? "Confirm the duplicates" : "Say why the duplicates should be added"),
    owner && !draft.credit.trim() && "Type the credit",
  ].filter(Boolean) as string[];

  async function save() {
    if (busy || todo.length) return;
    player.stop();
    setError(null);
    setBusy("Saving");
    try {
      const items: KitItem[] = [];
      for (const r of rows) {
        let image = "";
        if (r.size) {
          setBusy(rows.length > 1 ? `Saving previews: ${items.length + 1} of ${rows.length}` : "Saving the preview");
          image = sentPreviews.get(r.item.file) ?? (await storeImage({ kind: "file", file: r.item.file, preview: "" })) ?? "";
          sentPreviews.set(r.item.file, image);
        }
        items.push({
          uploadId: r.item.uploadId!,
          title: r.title,
          artist: r.artist,
          seconds: r.seconds,
          peaks: r.peaks,
          picture: r.size ? { width: r.size.width, height: r.size.height, image } : null,
        });
      }
      setBusy("Saving");
      const photo = await storeNewPhoto(character);
      if (photo) setDraft((d) => ({ ...d, character: d.character && { ...d.character, photo: savedImage(photo) } }));
      const result = await saveKit({
        kind,
        groupId: draft.groupId,
        sourceId: source?.id ?? null,
        characterId: character?.id ?? null,
        newCharacter: character?.name ?? "",
        newCharacterImage: photo,
        credit: draft.credit,
        items,
        allowDuplicate: draft.allow,
        duplicateNote: draft.note,
      });
      if (result.ok) {
        forgetUploads(files.map((f) => f.id));
        const what = kitCount(kind, result.value!.count);
        const live = result.value!.status === "published";
        setSaved({ title: live ? `${what} saved as published` : `${what} sent for approval`, text: live ? DEMO_NOTE : items.length > 1 ? "They go live when the owner approves them." : APPROVAL_NOTE });
        // Agla batch aksar usi genre / character ka hota hai: woh rehne do
        setDraft((d) => ({ ...d, edits: {}, allow: false, note: "" }));
        setChecked(null);
        window.scrollTo({ top: 0 });
      } else {
        setError(result.message);
        setCheckAgain((n) => n + 1);
      }
    } catch (e) {
      setError(e instanceof ImageError ? e.message : "Couldn't reach the server. Check your connection and try again.");
    }
    setBusy(null);
  }

  if (saved)
    return (
      <DoneCard
        title={saved.title}
        text={saved.text}
        actions={[
          [`Add more ${kits[kind].many}`, () => setSaved(null)],
          [
            "Start fresh",
            () => {
              setDraft(start);
              setSaved(null);
            },
          ],
        ]}
      />
    );

  return (
    <fieldset disabled={busy !== null} className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-5 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 sm:p-5">
        {grouped && <GroupPick kind={grouped} groups={groups} value={draft.groupId} canAdd={canManage} onPick={(groupId) => set({ groupId, allow: false, note: "" })} />}
        {titled && (
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <SourcePick use={titled} optional={picture} value={source} onPick={(s) => set({ source: s, character: null, allow: false, note: "" })} />
            {source && (
              <CharacterPick key={source.id} use={titled} source={source} owner={owner} optional={picture} value={character} onPick={(c) => set({ character: c, ...(c?.name !== character?.name && { allow: false, note: "" }) })} />
            )}
          </div>
        )}
        {(kind === "music" || owner) && (
          <div className="grid items-start gap-4 sm:grid-cols-2">
            {kind === "music" && (
              <Field label="Artist" hint="Fills in tracks that have no artist in the file name.">
                <input value={draft.artist} onChange={(e) => set({ artist: e.target.value })} maxLength={80} placeholder="Optional" className={field} />
              </Field>
            )}
            {owner && (
              <Field label="Credit">
                <input value={draft.credit} onChange={(e) => set({ credit: e.target.value })} maxLength={40} className={field} />
              </Field>
            )}
          </div>
        )}

        <div className="border-t border-white/[0.06] pt-5">
          {kind === "music" && (
            <div className="mb-4 max-w-sm">
              <p className="mb-1.5 text-[12.5px] font-medium text-white/75">How are your files named?</p>
              <Segmented value={draft.order} options={Object.entries(trackOrders)} onChange={(v) => set({ order: v as TrackOrder })} />
            </div>
          )}
          <p className="mb-1.5 text-[12.5px] font-medium text-white/75">Files</p>
          <FileUploads
            scope={scope}
            kind={kind}
            multiple
            label={labels[kind]}
            row={(item) => {
              const r = byId.get(item.id);
              if (!r) return { body: null };
              const twin = twins.get(item.id);
              const name = item.file.name;
              return {
                lead: picture ? <Preview probe={r.size} /> : <PlayButton name={name} on={player.playing === item.id} onClick={() => player.toggle(item)} />,
                body: (
                  <>
                    <div className={cn("grid gap-2", kind === "music" && "sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]", picture && "sm:grid-cols-[minmax(0,1fr)_200px]")}>
                      <input
                        aria-label={`Name of ${name}`}
                        value={r.title}
                        onChange={(e) => edit(item.id, { title: e.target.value })}
                        maxLength={120}
                        placeholder={picture ? "Name" : kind === "voice-line" ? "The line they say" : "Name"}
                        className={cn(field, "h-10")}
                      />
                      {kind === "music" && (
                        <button
                          type="button"
                          onClick={() => edit(item.id, { title: r.artist, artist: r.title.slice(0, 80) })}
                          aria-label={`Swap song and artist of ${name}`}
                          title="Swap song and artist"
                          className="grid h-10 w-10 place-items-center rounded-lg text-white/50 transition-colors hover:bg-white/[0.06] hover:text-white"
                        >
                          <ArrowLeftRight className="size-4 max-sm:rotate-90" />
                        </button>
                      )}
                      {kind === "music" && (
                        <input aria-label={`Artist of ${name}`} value={r.artist} onChange={(e) => edit(item.id, { artist: e.target.value })} maxLength={80} placeholder="Artist" className={cn(field, "h-10")} />
                      )}
                    </div>
                    {r.askLength && (
                      <label className="mt-2 flex items-center gap-2.5 text-[12px] text-white/60">
                        <span className="w-20 shrink-0">
                          <input
                            value={r.length}
                            onChange={(e) => edit(item.id, { length: e.target.value.replace(/[^\d:]/g, "").slice(0, 8) })}
                            placeholder="2:05"
                            aria-label={`Length of ${name}`}
                            className={cn(field, "h-10")}
                          />
                        </span>
                        Your browser can&apos;t read this file, so type its length.
                      </label>
                    )}
                    {!r.askLength && r.seconds !== null && (
                      <p className="mt-2 flex items-center gap-3 text-[12px] text-white/55 tabular-nums">
                        {r.seconds < 10 ? `${r.seconds.toFixed(1)} s` : formatLength(r.seconds)}
                        {r.peaks && <Wave peaks={r.peaks} on={player.playing === item.id} />}
                      </p>
                    )}
                    {r.size && (
                      <p className="mt-2 text-[12px] text-white/55 tabular-nums">
                        {r.size.width} × {r.size.height}
                      </p>
                    )}
                    {r.size === null && <p className="mt-2 text-[12px] text-rose-200">This picture can&apos;t be opened. Remove it and try another file.</p>}
                    {twin && (
                      <p className="mt-2 text-[12px] leading-snug text-amber-200">
                        {twin.sameFile ? "The same file is already on L4" : "Already on L4"} as “{twin.title}”, by {twin.credit}, {twin.when}
                        {twin.status === "pending" && ", waiting for approval"}.
                      </p>
                    )}
                  </>
                ),
              };
            }}
          />
        </div>

        {twins.size > 0 && (
          <div role="status" className="rounded-xl bg-amber-300/[0.07] p-3.5">
            <p className="text-[13.5px] font-medium text-amber-100">{twins.size === 1 ? "One of these looks like a duplicate" : `${twins.size} of these look like duplicates`}</p>
            <p className="mt-0.5 text-[12.5px] text-white/60">Remove them from the list, or keep them on purpose.</p>
            {owner ? (
              <label className="mt-2 flex cursor-pointer items-center gap-2.5 py-1 text-[13px] text-white/90">
                <input type="checkbox" checked={draft.allow} onChange={(e) => set({ allow: e.target.checked })} className="size-4.5 accent-accent-400" />
                Publish {twins.size === 1 ? "it" : "them"} anyway
              </label>
            ) : (
              <Field label={`Why should ${twins.size === 1 ? "it" : "they"} be added too?`} hint="The owner reads this and decides." className="mt-3">
                <textarea value={draft.note} onChange={(e) => set({ note: e.target.value })} rows={2} maxLength={300} placeholder="Like: this version is cleaner, no music under it" className={cn(field, "h-auto resize-y py-2.5")} />
              </Field>
            )}
          </div>
        )}
      </div>

      <aside className="min-w-0 xl:sticky xl:top-[72px]">
        <SaveBox owner={owner} todo={todo} busy={busy} error={error} label={files.length ? `Publish ${kitCount(kind, files.length)}` : "Publish"} onSave={save} />
      </aside>
    </fieldset>
  );
}

/* ---------------- Pieces ---------------- */

/** Computer wali file hi bajti hai, server ki nahi. Ek waqt mein ek. */
function usePlayer() {
  const audio = useRef<{ el: HTMLAudioElement; url: string } | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const stop = () => {
    if (audio.current) {
      audio.current.el.pause();
      URL.revokeObjectURL(audio.current.url);
      audio.current = null;
    }
    setPlaying(null);
  };
  useEffect(
    () => () => {
      audio.current?.el.pause();
      if (audio.current) URL.revokeObjectURL(audio.current.url);
    },
    [],
  );
  const toggle = (item: UploadItem) => {
    const same = playing === item.id;
    stop();
    if (same) return;
    const url = URL.createObjectURL(item.file);
    const el = new Audio(url);
    audio.current = { el, url };
    setPlaying(item.id);
    el.onended = stop;
    el.play().catch(() => audio.current?.el === el && stop());
  };
  return { playing, toggle, stop };
}

function PlayButton({ name, on, onClick }: { name: string; on: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={`${on ? "Stop" : "Play"} ${name}`} className={cn("grid size-10 place-items-center rounded-full transition-colors", on ? "bg-accent-400 text-on-accent" : "bg-white/[0.07] text-white/80 hover:bg-white/[0.14]")}>
      {on ? <Pause className="size-4 fill-current" /> : <Play className="ml-0.5 size-4 fill-current" />}
    </button>
  );
}

function Wave({ peaks, on }: { peaks: number[]; on: boolean }) {
  return (
    <span aria-hidden className={cn("flex h-6 w-full max-w-60 items-center justify-between", on ? "text-accent-300" : "text-white/25")}>
      {peaks.map((p, n) => (
        <span key={n} className="w-[2px] rounded-full bg-current" style={{ height: `${Math.max(8, p)}%` }} />
      ))}
    </span>
  );
}

function Preview({ probe }: { probe: PictureProbe | undefined }) {
  return (
    <span className="grid size-16 place-items-center overflow-hidden rounded-lg bg-white/[0.06] text-white/30 sm:size-20">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {probe ? <img src={probe.preview} alt="" className="size-full object-cover" /> : <ImageIcon className="size-5" />}
    </span>
  );
}
