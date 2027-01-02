"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeftRight, Image as ImageIcon, ImagePlus, Pause, Play, X } from "lucide-react";
import { checkKitDuplicates, saveKit } from "@/app/admin/upload/actions";
import { Field, Segmented } from "@/components/site/form-bits";
import { probeAudio, type AudioProbe } from "@/lib/audio-probe";
import { folderKey, folderOf } from "@/lib/file-folders";
import { checkFile, frameImage, ImageError, savedImage, storeImage, type PickedImage } from "@/lib/image-tools";
import {
  groupName,
  isGroupedKit,
  kitCount,
  kits,
  MAX_KIT,
  titleFromFile,
  trackOrders,
  type FileKit,
  type KitDuplicate,
  type KitGroup,
  type KitInput,
  type KitItem,
  type TrackOrder,
} from "@/lib/kit-rules";
import { formatLength, parseLength, type UploadSource } from "@/lib/pack-rules";
import { dropEnding, findSong, nameToSong, readTrackName, retrySongs, sharedEnding, type Song, type TrackName } from "@/lib/song-lookup";
import { probeOverlay, probePicture, type PictureProbe } from "@/lib/picture-probe";
import { forgetUploads, useUploads, type UploadItem } from "@/lib/uploader";
import { cn } from "@/lib/utils";
import { FileUploads } from "./file-uploads";
import { FolderMap, GroupOfFile } from "./folder-map";
import { APPROVAL_NOTE, DEMO_NOTE, DoneCard, field, SaveBox } from "./form-steps";
import { GroupPick } from "./group-pick";
import { CharacterPick, SourcePick, storeNewPhoto, type PickedCharacter } from "./title-pick";
import { KitNotes } from "./upload-notes";

/**
 * Music, SFX, voice lines, pictures aur overlays ka upload. Common cheez (genre / folder / character) ek baar, phir kai files
 * ek saath ("bulk" permission, ginti ki koi had nahi): naam file ke andar se ya file ke naam se, length + waveform / size file se.
 * Har naam badla ja sakta hai. Save hisson mein hota hai: jo file fail ho sirf wahi list mein bachti hai, wajah ke saath.
 */

/** Haath se badla hua. Jo na badla ho woh file se aata hai */
type Edit = {
  title?: string;
  /** Sirf is file ka folder / genre */
  groupId?: string;
  artist?: string;
  length?: string;
  /** Music ka cover, ya us overlay ka preview jo browser nahi khol paaya. null = hata diya */
  image?: PickedImage;
  width?: number;
  height?: number;
  transparent?: boolean;
};
/** Ek request mein itni files */
const CHUNK = 20;
const start = {
  groupId: null as string | null,
  /** Computer ka folder → site ka folder, haath se chuna ya abhi banaya */
  folders: {} as Record<string, string>,
  source: null as UploadSource | null,
  character: null as PickedCharacter | null,
  artist: "",
  /** null = khud pehchano */
  order: null as TrackOrder | null,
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
  overlay: "Choose or drop the overlays",
};

/** Har file ek baar padho; jaise-jaise padhi jaaye list bharti hai */
function useProbes<T>(files: readonly UploadItem[], probe: (f: File) => Promise<T>) {
  const [read, setRead] = useState<ReadonlyMap<File, T>>(new Map());
  const asked = useRef(new WeakSet<File>());
  /** Padhi ja chuki, par abhi dikhayi nahi: har file pe alag render se hazaaron files mein page rukta tha */
  const fresh = useRef<[File, T][]>([]);
  useEffect(() => {
    for (const { file } of files) {
      if (asked.current.has(file)) continue;
      asked.current.add(file);
      probe(file).then((r) => {
        if (fresh.current.push([file, r]) > 1) return;
        setTimeout(() => {
          const list = fresh.current;
          fresh.current = [];
          setRead((m) => new Map([...m, ...list]));
        }, 200);
      });
    }
  }, [files, probe]);
  return read;
}

/** Har gaane ka naam, artist, cover online (lib/song-lookup.ts). undefined = abhi dhoondh rahe hain, null = nahi mila */
function useSongs(tracks: readonly TrackName[]) {
  const [found, setFound] = useState<ReadonlyMap<string, Song | null>>(new Map());
  const asked = useRef(new Set<string>());
  const wanted = JSON.stringify(tracks);
  useEffect(() => {
    for (const t of JSON.parse(wanted) as TrackName[]) {
      const key = JSON.stringify(t);
      if (asked.current.has(key)) continue;
      if (!asked.current.size) retrySongs();
      asked.current.add(key);
      findSong(t).catch(() => null).then((song) => setFound((m) => new Map(m).set(key, song)));
    }
  }, [wanted]);
  return (t: TrackName) => found.get(JSON.stringify(t));
}

// Save fail hoke phir dabaya: jo preview ja chuka woh dobara na jaaye
const sentPreviews = new WeakMap<Blob, string>();
async function sendOnce(image: PickedImage) {
  const key = image?.kind === "file" ? image.file : null;
  const old = key && sentPreviews.get(key);
  if (old) return old;
  const src = await storeImage(image);
  if (key && src) sentPreviews.set(key, src);
  return src;
}
// Tag se nikle cover ki image ek hi baar bane, warna har render pe naya URL
const covers = new WeakMap<Blob, PickedImage>();
function coverImage(cover: Blob | null | undefined): PickedImage {
  if (!cover) return null;
  const old = covers.get(cover);
  if (old) return old;
  const image = frameImage(cover);
  covers.set(cover, image);
  return image;
}

export function KitForm({ kind, owner, direct, bulk, groups, canManage }: { kind: FileKit; owner: boolean; /** Bina approval ke live */ direct: boolean; bulk: boolean; groups: KitGroup[]; canManage: boolean }) {
  const [draft, setDraft] = useState<Draft>(() => kept[kind] ?? start);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ title: string; text: string } | null>(null);
  /** Save nahi hui files, wajah ke saath */
  const [refused, setRefused] = useState<Record<string, string>>({});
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
    setRefused(({ [id]: _, ...rest }) => rest);
    setDraft((d) => ({ ...d, edits: { ...d.edits, [id]: { ...d.edits[id], ...next } } }));
    setError(null);
  };

  const scope = `kit-${kind}`;
  const files = useUploads(scope).items;
  const overlay = kind === "overlay";
  const picture = kind === "picture" || overlay;
  const grouped = isGroupedKit(kind) ? kind : null;
  const titled = kind === "voice-line" || kind === "picture" ? kind : null;
  const read = useProbes<AudioProbe | PictureProbe>(files, overlay ? probeOverlay : picture ? probePicture : probeAudio);
  const { source, character } = draft;

  // ---------- Kaunsi file kis folder mein: file ka apna, phir uska computer wala folder, phir upar chuna hua
  const [made, setMade] = useState<KitGroup[]>([]);
  const allGroups = [...groups, ...made.filter((m) => !groups.some((g) => g.id === m.id))];
  const byKey = new Map(allGroups.map((g) => [folderKey(g.label), g.id]));
  const groupOfFolder = (folder: string) => draft.folders[folder] ?? byKey.get(folderKey(folder)) ?? null;
  const groupOf = (item: UploadItem) => {
    if (!grouped) return null;
    const folder = folderOf(item.file);
    return draft.edits[item.id]?.groupId ?? (folder ? groupOfFolder(folder) : draft.groupId);
  };
  const counts = new Map<string, number>();
  if (grouped) for (const f of files) if (folderOf(f.file)) counts.set(folderOf(f.file), (counts.get(folderOf(f.file)) ?? 0) + 1);
  const found = [...counts].map(([folder, count]) => ({ folder, count, groupId: groupOfFolder(folder) })).sort((a, b) => a.folder.localeCompare(b.folder, undefined, { numeric: true }));
  /** Har file folder se aayi: upar ka ek folder chunna bekaar */
  const allFromFolders = files.length > 0 && [...counts.values()].reduce((n, c) => n + c, 0) === files.length;

  // ---------- Music: file ke andar sab likha ho toh wahi, warna naam ke hisson se online dhoondo
  const names = kind === "music" ? files.map((f) => readTrackName(titleFromFile(f.file.name))) : [];
  const ending = sharedEnding(names);
  const tracks = new Map<string, TrackName>();
  const lookups: TrackName[] = [];
  files.forEach((f, n) => {
    if (kind !== "music") return;
    const own = dropEnding(names[n], ending);
    tracks.set(f.id, own);
    const tags = (read.get(f.file) as AudioProbe | undefined)?.tags;
    if (!tags || (tags.title && tags.artist && tags.cover)) return;
    const asked = tags.title && tags.artist ? { ...readTrackName(tags.title), parts: [tags.artist, readTrackName(tags.title).parts.join(" - ")] } : own;
    if (asked.parts.length < 2) return;
    tracks.set(f.id, asked);
    lookups.push(asked);
  });
  const songOf = useSongs(lookups);
  const [skip, setSkip] = useState(false);
  const looking = lookups.filter((t) => songOf(t) === undefined).length;
  // Jo gaane mile unse pata chala ki is batch ke naam kaise likhe hain: baaki pe wahi order
  const votes = lookups.reduce((n, t) => n + (songOf(t)?.order === "title-first" ? 1 : songOf(t)?.order === "artist-first" ? -1 : 0), 0);
  const order: TrackOrder = draft.order ?? (votes > 0 ? "title-first" : "artist-first");

  // ---------- Har file ki details: haath ka likha, warna file se
  const rows = files.map((item, n) => {
    const e = draft.edits[item.id] ?? {};
    const probe = read.get(item.file);
    if (picture) {
      const p = probe as PictureProbe | undefined;
      // Browser video na khol paaya (ProRes MOV): khud chuni picture hi preview aur size deti hai
      const size = p === null && e.image && e.width && e.height ? { width: e.width, height: e.height, preview: preview(e.image), alpha: false, seconds: null, frame: null } : p;
      // Camera / download ke naam (IMG_2034) bekaar hote hain: title ho toh usse naam banao, warna file ka naam
      const base = character?.name ?? source?.title;
      const auto = base ? `${base}${files.length > 1 ? ` ${n + 1}` : ""}` : titleFromFile(item.file.name);
      const image: PickedImage = e.image ?? (size?.frame ? coverImage(size.frame) : { kind: "file", file: item.file, preview: "" });
      return { item, probed: probe !== undefined, size, image, title: e.title ?? auto, artist: "", seconds: size?.seconds ?? null, peaks: null, look: p === null, askLength: false, length: "", transparent: e.transparent ?? size?.alpha ?? false, tagged: false };
    }
    const audio = probe as AudioProbe | undefined;
    const fromFile = kind === "music" ? nameToSong(dropEnding(readTrackName(titleFromFile(item.file.name)), ending), order) : { title: titleFromFile(item.file.name), artist: "" };
    // Pehle file ke andar ke tags, phir file ka naam (client, 27 Dec)
    const tags = kind === "music" ? audio?.tags : undefined;
    const track = tracks.get(item.id);
    const song = track && audio ? songOf(track) : undefined;
    const askLength = audio !== undefined && audio.seconds === null;
    return {
      item,
      probed: probe !== undefined,
      size: undefined,
      image: e.image !== undefined ? e.image : coverImage(tags?.cover ?? song?.cover),
      title: e.title ?? (tags?.title || song?.title || fromFile.title),
      artist: e.artist ?? (tags?.artist || song?.artist || fromFile.artist || draft.artist),
      transparent: false,
      tagged: Boolean(tags?.title || tags?.artist),
      online: song,
      seconds: askLength ? parseLength(e.length ?? "") : (audio?.seconds ?? null),
      peaks: audio?.peaks ?? null,
      askLength,
      /** Haath se kuch bharna hai: lambi list mein upar */
      look: askLength || (kind === "music" && audio !== undefined && !(tags?.artist || song?.artist || fromFile.artist || draft.artist)),
      length: e.length ?? "",
    };
  });
  const byId = new Map(rows.map((r) => [r.item.id, r]));

  // ---------- Duplicate check
  // Bahut saari files: upload poora hone pe ek hi baar, warna har pahunchi file pe saari dobara poochhi jaati
  const settled = rows.length <= MAX_KIT || files.every((f) => f.state === "done" || f.state === "error" || f.state === "paused");
  const query =
    rows.length && settled && (!looking || skip)
      ? JSON.stringify([source?.id ?? null, character?.id ?? null, character?.name ?? "", rows.map((r) => [r.title.trim(), r.artist.trim(), r.item.state === "done" ? r.item.uploadId : "", groupOf(r.item)])])
      : null;
  const [checked, setChecked] = useState<{ query: string; list: (KitDuplicate & { inList?: boolean })[] } | null>(null);
  const [checkAgain, setCheckAgain] = useState(0);
  /** Jawab yaad: ek naam badalne pe sirf wahi file dobara poochhi jaaye */
  const answers = useRef(new Map<string, KitDuplicate | null>());
  useEffect(() => {
    if (!query) return;
    let live = true;
    const [sourceId, characterId, newCharacter, items] = JSON.parse(query) as [number | null, number | null, string, [string, string, string, string | null][]];
    const timer = setTimeout(async () => {
      const keys = items.map((i) => JSON.stringify([kind, sourceId, characterId, newCharacter, ...i]));
      const known = answers.current;
      // Ek sawaal mein ek hi folder: naam ka duplicate folder ke andar dekha jaata hai
      const asks = [...new Set(items.map((i) => i[3]))].flatMap((groupId) => {
        const mine = items.flatMap((i, n) => (i[3] === groupId && !known.has(keys[n]) ? [n] : []));
        return Array.from({ length: Math.ceil(mine.length / MAX_KIT) }, (_, n) => ({ groupId, mine: mine.slice(n * MAX_KIT, (n + 1) * MAX_KIT) }));
      });
      for (const { groupId, mine } of asks) {
        if (!live) return;
        const part = mine.map((n) => ({ title: items[n][0], artist: items[n][1], uploadId: items[n][2] }));
        const r = await checkKitDuplicates({ kind, groupId, sourceId, characterId, newCharacter, items: part }).catch(() => null);
        // Fail ho toh chup: save karte waqt server phir bhi check karta hai
        if (!r?.ok) return;
        for (const n of mine) known.set(keys[n], null);
        for (const d of r.value ?? []) known.set(keys[mine[d.item]], d);
      }
      if (!live) return;
      // Isi list mein wahi naam do baar (client, 2 Jan: "Song (audio).mp3" aur "Song (audio) (1).mp3"). Pehli wali theek, baaki duplicate
      const names = new Set<string>();
      const list = items.flatMap(([title, artist, , groupId], n) => {
        const d = known.get(keys[n]);
        const name = JSON.stringify([title.toLowerCase(), artist.toLowerCase(), kind === "sfx" ? groupId : null]);
        const again = !picture && title !== "" && names.has(name);
        names.add(name);
        return d ? [{ ...d, item: n }] : again ? [{ item: n, inList: true, sameFile: false, title, status: "pending" as const, credit: "", when: "" }] : [];
      });
      setChecked({ query, list });
    }, 500);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [kind, picture, query, checkAgain]);
  // Naya jawab aane tak purana hi dikhe, warna har akshar pe warning jhapakti
  const twins = new Map((query && checked ? checked.list : []).flatMap((d) => (rows[d.item] ? [[rows[d.item].item.id, d] as const] : [])));
  const twinsOk = !twins.size || (owner ? draft.allow : draft.note.trim().length > 4);

  // ---------- Kya bacha hai
  const unsent = files.filter((f) => f.state !== "done");
  const failed = unsent.some((f) => f.state === "error");
  const total = files.reduce((n, f) => n + f.file.size, 0);
  const percent = total ? Math.floor((files.reduce((n, f) => n + f.sent, 0) / total) * 100) : 0;
  const todo = [
    grouped && (files.length ? files.some((f) => !groupOf(f)) : !draft.groupId) && (counts.size ? `Choose the ${groupName[grouped].toLowerCase()} of every file` : `Choose the ${groupName[grouped].toLowerCase()}`),
    kind === "voice-line" && !source && "Pick the title",
    kind === "voice-line" && source && !character && (source.people ? "Name the role or moment" : "Pick the character"),
    !files.length && `Add the ${kits[kind].many}`,
    !bulk && files.length > 1 && `Keep one file, you can add one ${kits[kind].one} at a time`,
    failed && "Fix or remove the failed files",
    unsent.length > 0 && !failed && `Wait for the upload (${percent}%)`,
    rows.some((r) => !r.probed) && !unsent.length && "Reading the files",
    looking > 0 && !skip && `Finding the song details (${lookups.length - looking} of ${lookups.length})`,
    rows.some((r) => r.size === null) && (overlay ? "Add a preview picture where the file can't be opened" : "Remove the pictures that can't be opened"),
    rows.some((r) => !r.title.trim()) && `Name every ${kits[kind].one}`,
    kind === "music" && rows.some((r) => !r.artist.trim()) && "Type the artist of every track",
    rows.some((r) => r.askLength && !r.seconds) && "Type the missing lengths",
    !twinsOk && (owner ? "Confirm the duplicates" : "Say why the duplicates should be added"),
    owner && !draft.credit.trim() && "Type the credit",
  ].filter(Boolean) as string[];

  // Duplicate wali files (creator) alag hisse mein: unki wajah se baaki files approval mein na atkein
  const toOwner = !direct || source?.published === false;
  const heldBack = !toOwner && !owner ? twins.size : 0;

  async function save() {
    if (busy || todo.length) return;
    player.stop();
    setSkip(false);
    setError(null);
    setRefused({});
    setBusy("Saving");
    const done = { published: 0, pending: 0 };
    const failedRows: Record<string, string> = {};
    let stopped = false;
    const count = () => done.published + done.pending;
    try {
      const photo = await storeNewPhoto(character);
      if (photo) setDraft((d) => ({ ...d, character: d.character && { ...d.character, photo: savedImage(photo) } }));
      const common: Omit<KitInput, "items" | "groupId"> = {
        kind,
        sourceId: source?.id ?? null,
        characterId: character?.id ?? null,
        newCharacter: character?.name ?? "",
        newCharacterImage: photo,
        credit: draft.credit,
        allowDuplicate: draft.allow,
        duplicateNote: draft.note,
      };
      const send = async (part: { row: (typeof rows)[number]; item: KitItem }[]) => {
        const r = await saveKit({ ...common, groupId: groupOf(part[0].row.item), items: part.map((p) => p.item) });
        if (!r.ok) return r.message;
        done[r.value!.status] += r.value!.count;
        forgetUploads(part.map((p) => p.row.item.id));
        return null;
      };

      // Har hissa ek hi folder ka (server ek request mein ek folder leta hai)
      const perGroup = (list: typeof rows) => [...new Set(list.map((r) => groupOf(r.item)))].map((g) => list.filter((r) => groupOf(r.item) === g));
      const parts = [rows.filter((r) => !twins.has(r.item.id)), rows.filter((r) => twins.has(r.item.id))].flatMap(perGroup).flatMap((list) =>
        Array.from({ length: Math.ceil(list.length / CHUNK) }, (_, n) => list.slice(n * CHUNK, (n + 1) * CHUNK)),
      );
      let prepared = 0;
      for (const part of parts) {
        const ready: { row: (typeof rows)[number]; item: KitItem }[] = [];
        for (const row of part) {
          prepared++;
          setBusy(rows.length > 1 ? `Saving ${prepared} of ${rows.length}` : "Saving");
          try {
            const image = row.image ? await sendOnce(row.image) : null;
            ready.push({
              row,
              item: {
                uploadId: row.item.uploadId!,
                title: row.title,
                artist: row.artist,
                seconds: row.seconds,
                peaks: row.peaks,
                picture: row.size ? { width: row.size.width, height: row.size.height, image: image ?? "" } : null,
                cover: picture ? null : image,
                transparent: row.transparent,
              },
            });
          } catch (e) {
            if (!(e instanceof ImageError)) throw e;
            failedRows[row.item.id] = e.message;
          }
        }
        if (!ready.length) continue;
        const message = await send(ready);
        if (!message) continue;
        // Ek file ki galti se poora hissa rukta hai: ek ek karke bhejo, sirf galat wali bachegi
        if (ready.length === 1) failedRows[ready[0].row.item.id] = message;
        else
          for (const one of ready) {
            const why = await send([one]);
            if (why) failedRows[one.row.item.id] = why;
          }
      }
    } catch (e) {
      stopped = true;
      setError(e instanceof ImageError ? e.message : `Couldn't reach the server${count() ? ` after ${kitCount(kind, count())}` : ""}. Check your connection and save again.`);
    }

    const left = Object.keys(failedRows).length;
    // Bachi hui files ke naam wahi rahein (picture ke auto naam ginti se bante hain)
    const kept = Object.fromEntries(rows.filter((r) => failedRows[r.item.id]).map((r) => [r.item.id, { ...draft.edits[r.item.id], title: r.title }]));
    const text = [done.published && `${kitCount(kind, done.published)} ${done.published === 1 ? "is" : "are"} live on the site`, done.pending && `${kitCount(kind, done.pending)} sent for approval`].filter(Boolean).join(", ");
    if (count() === rows.length) {
      setSaved({ title: done.pending ? (done.published ? "Saved" : `${kitCount(kind, done.pending)} sent for approval`) : `${kitCount(kind, done.published)} published`, text: done.published && done.pending ? `${text}.` : done.published ? DEMO_NOTE : done.pending > 1 ? "They go live when the owner approves them." : APPROVAL_NOTE });
      // Agla batch aksar usi genre / character ka hota hai: woh rehne do
      setDraft((d) => ({ ...d, edits: {}, allow: false, note: "" }));
      setChecked(null);
      answers.current.clear();
      window.scrollTo({ top: 0 });
    } else if (left) {
      setDraft((d) => ({ ...d, edits: { ...d.edits, ...kept } }));
      setRefused(failedRows);
      if (!stopped) setError(`${text ? `${text}. ` : ""}${left === 1 ? "1 file wasn't saved" : `${left} files weren't saved`}, the reason is in the list.`);
      answers.current.clear();
      setCheckAgain((n) => n + 1);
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
    <>
    <KitNotes kind={kind} bulk={bulk} />
    <fieldset disabled={busy !== null} className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-5 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 sm:p-5">
        {grouped && !allFromFolders && <GroupPick kind={grouped} groups={allGroups} value={draft.groupId} canAdd={canManage} onPick={(groupId) => set({ groupId, allow: false, note: "" })} />}
        {titled && (
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <SourcePick use={titled} optional={picture} value={source} onPick={(s) => set({ source: s, character: null, allow: false, note: "" })} />
            {source && (
              <CharacterPick key={source.id} use={titled} source={source} owner={direct} optional={picture} value={character} onPick={(c) => set({ character: c, ...(c?.name !== character?.name && { allow: false, note: "" }) })} />
            )}
          </div>
        )}
        {(kind === "music" || owner) && (
          <div className="grid items-start gap-4 sm:grid-cols-2">
            {kind === "music" && (
              <Field label="Artist" hint="Fills in tracks where the file doesn't say it.">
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
              <p className="mb-1.5 text-[12.5px] font-medium text-white/75">How are your files named? Used when a track isn&apos;t found.</p>
              <Segmented value={draft.order ?? "auto"} options={[["auto", "Detect"], ...Object.entries(trackOrders)]} onChange={(v) => set({ order: v === "auto" ? null : (v as TrackOrder) })} />
            </div>
          )}
          <p className="mb-1.5 text-[12.5px] font-medium text-white/75">Files</p>
          {looking > 0 && !skip && (
            <p role="status" className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-white/60">
              Finding names, artists and covers: {lookups.length - looking} of {lookups.length} done. You can type while it runs.
              <button type="button" onClick={() => setSkip(true)} className="min-h-9 text-white/85 underline-offset-2 hover:underline">
                Save without waiting
              </button>
            </p>
          )}
          <FileUploads
            scope={scope}
            kind={kind}
            multiple={bulk}
            label={labels[kind]}
            folders={grouped !== null}
            first={(item) => Boolean(refused[item.id]) || twins.has(item.id) || (byId.get(item.id)?.look ?? false)}
            between={
              grouped &&
              found.length > 0 && (
                <FolderMap
                  kind={grouped}
                  found={found}
                  groups={allGroups}
                  canAdd={canManage}
                  onPick={(picks) => {
                    setMade((m) => [...m, ...picks.flatMap((p) => p.group ?? [])]);
                    setDraft((d) => {
                      const next = { ...d.folders };
                      for (const { folder, group } of picks) {
                        if (group) next[folder] = group.id;
                        else delete next[folder];
                      }
                      return { ...d, folders: next, allow: false, note: "" };
                    });
                    setError(null);
                  }}
                />
              )
            }
            row={(item) => {
              const r = byId.get(item.id);
              if (!r) return { body: null };
              const twin = twins.get(item.id);
              const name = item.file.name;
              return {
                lead: picture ? (
                  <Preview src={r.size?.preview} checker={r.transparent} />
                ) : kind === "music" ? (
                  <Cover image={r.image} name={name} playing={player.playing === item.id} onPlay={() => player.toggle(item)} />
                ) : (
                  <PlayButton name={name} on={player.playing === item.id} onClick={() => player.toggle(item)} />
                ),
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
                    {kind === "music" && r.probed && (
                      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-white/50">
                        <ImagePick label={r.image ? "Change cover" : "Add a cover"} onPick={(image) => edit(item.id, { image })} />
                        {r.image && (
                          <button type="button" onClick={() => edit(item.id, { image: null })} className="inline-flex items-center gap-1 hover:text-white">
                            <X className="size-3.5" /> Remove cover
                          </button>
                        )}
                        {r.tagged ? (
                          <span>Song details read from the file</span>
                        ) : r.online ? (
                          <span>Found on MusicBrainz, check that it&apos;s right</span>
                        ) : r.online === null ? (
                          <span>Not found online, so the name comes from the file</span>
                        ) : null}
                      </p>
                    )}
                    {r.size && !(overlay && r.seconds !== null) && (
                      <p className="mt-2 text-[12px] text-white/55 tabular-nums">
                        {r.size.width} × {r.size.height}
                      </p>
                    )}
                    {r.size === null && !overlay && <p className="mt-2 text-[12px] text-rose-200">This picture can&apos;t be opened. Remove it and try another file.</p>}
                    {r.size === null && overlay && (
                      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-amber-200">
                        Your browser can&apos;t open this file, so add a picture that shows it.
                        <ImagePick label="Choose a preview" onPick={(image, width, height) => edit(item.id, { image, width, height })} />
                      </p>
                    )}
                    {overlay && r.size && (
                      <label className="mt-1.5 flex w-fit cursor-pointer items-center gap-2 py-1 text-[12.5px] text-white/75">
                        <input type="checkbox" checked={r.transparent} onChange={(e) => edit(item.id, { transparent: e.target.checked })} className="size-4 accent-accent-400" />
                        Transparent background
                      </label>
                    )}
                    {grouped && files.length > 1 && <GroupOfFile kind={grouped} name={name} groups={allGroups} value={groupOf(item)} onPick={(groupId) => edit(item.id, { groupId })} />}
                    {refused[item.id] && (
                      <p role="alert" className="mt-2 text-[12px] leading-snug text-rose-200">
                        Not saved: {refused[item.id]}
                      </p>
                    )}
                    {twin && (
                      <p className="mt-2 text-[12px] leading-snug text-amber-200">
                        {twin.inList ? (
                          "The same name is in this list twice."
                        ) : (
                          <>
                            {twin.sameFile ? "The same file is already on L4" : "Already on L4"} as “{twin.title}”, by {twin.credit}, {twin.when}
                            {twin.status === "pending" && ", waiting for approval"}.
                          </>
                        )}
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
        <SaveBox
          live={!toOwner && heldBack < Math.max(1, files.length)}
          note={heldBack ? "Duplicates go to the owner first." : direct && toOwner ? "This title is new, so the owner checks it first." : undefined}
          todo={todo} busy={busy} error={error} label={files.length ? `Publish ${kitCount(kind, files.length)}` : "Publish"} onSave={save} />
      </aside>
    </fieldset>
    </>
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

const preview = (image: PickedImage) => (!image ? "" : image.kind === "file" ? image.preview : image.kind === "saved" ? image.src : image.url);

/** Chuni picture ki asli size bhi (overlay ko chahiye) */
function ImagePick({ label, onPick }: { label: string; onPick: (image: PickedImage, width: number, height: number) => void }) {
  const [error, setError] = useState<string | null>(null);
  return (
    <label className="inline-flex cursor-pointer items-center gap-1 text-white/75 underline-offset-2 focus-within:underline hover:text-white">
      <ImagePlus className="size-3.5" /> {label}
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        className="sr-only"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          const wrong = checkFile(file);
          const size = wrong ? null : await createImageBitmap(file).catch(() => null);
          setError(wrong ?? (size ? null : "That picture can't be opened."));
          if (!size) return;
          const { width, height } = size;
          size.close();
          onPick({ kind: "file", file, preview: URL.createObjectURL(file) }, width, height);
        }}
      />
      {error && <span className="text-rose-200">{error}</span>}
    </label>
  );
}

/** Music: cover pe hi play button */
function Cover({ image, name, playing, onPlay }: { image: PickedImage; name: string; playing: boolean; onPlay: () => void }) {
  return (
    <button type="button" onClick={onPlay} aria-label={`${playing ? "Stop" : "Play"} ${name}`} className="relative grid size-16 place-items-center overflow-hidden rounded-lg bg-white/[0.06]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {image && <img src={preview(image)} alt="" className="absolute inset-0 size-full object-cover" />}
      <span className={cn("relative grid size-8 place-items-center rounded-full", playing ? "bg-accent-400 text-on-accent" : "bg-black/60 text-white")}>
        {playing ? <Pause className="size-3.5 fill-current" /> : <Play className="ml-0.5 size-3.5 fill-current" />}
      </span>
    </button>
  );
}

function Preview({ src, checker }: { src: string | undefined; checker: boolean }) {
  return (
    <span className={cn("grid size-16 place-items-center overflow-hidden rounded-lg text-white/30 sm:size-20", checker ? "checker" : "bg-white/[0.06]")}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" className="size-full object-cover" /> : <ImageIcon className="size-5" />}
    </span>
  );
}
