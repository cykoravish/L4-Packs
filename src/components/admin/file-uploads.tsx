"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, CircleAlert, CloudUpload, FolderUp, Pause, Play, RotateCcw, X } from "lucide-react";
import { fromDrop, fromPicker } from "@/lib/file-folders";
import { uploadKinds, type UnfinishedUpload, type UploadKind } from "@/lib/upload-rules";
import { addFiles, pauseUploads, removeUploads, resumeUploads, useUploads, type UploadItem } from "@/lib/uploader";
import { cn, formatSize } from "@/lib/utils";

/** "clip 2" pehle, "clip 10" baad mein */
export const byName = (items: readonly UploadItem[]) => [...items].sort((a, b) => a.file.name.localeCompare(b.file.name, undefined, { numeric: true }));

/**
 * Files chunna + progress, har upload form ke liye. Form `useUploads(scope)` se dekhta hai ki sab "done" hain,
 * aur save karte waqt `uploadId` bhejta hai.
 */
type FileUploadsProps = {
  scope: string;
  kind: UploadKind;
  multiple?: boolean;
  label: string;
  /** Har file ke saath form ki apni cheezein: `lead` baayin taraf (play button, preview), `body` neeche (naam…) */
  row?: (item: UploadItem) => { lead?: React.ReactNode; body: React.ReactNode };
  /** Poora folder bhi chuna / drop kiya ja sakta hai; kaunsi file kis folder ki thi: folderOf() */
  folders?: boolean;
  /** Dropzone aur list ke beech */
  between?: React.ReactNode;
  /** Lambi list mein yeh files sabse upar: jinme kuch karna hai */
  first?: (item: UploadItem) => boolean;
};
/** Ek baar mein itni rows. 2,500 sounds ki saari rows bante hi page jam jaata tha */
const SHOW = 50;

export function FileUploads({ scope, kind, multiple = false, label, row, folders = false, between, first }: FileUploadsProps) {
  const { items: added, speed } = useUploads(scope);
  // Clips ka number naam ke order se banta hai (byName), list bhi wahi dikhaye
  const items = useMemo(() => (kind === "clip" ? byName(added) : added), [added, kind]);
  const [over, setOver] = useState(false);
  const { types } = uploadKinds[kind];
  const [shown, setShown] = useState(SHOW);
  const top = (i: UploadItem) => i.state === "error" || (first?.(i) ?? false);
  const list = items.length <= shown ? items : [...items.filter(top), ...items.filter((i) => !top(i))].slice(0, shown);
  const add = (list: FileList | null) => {
    const files = [...(list ?? [])];
    if (files.length) addFiles(scope, kind, multiple ? files : files.slice(0, 1));
  };
  const [empty, setEmpty] = useState(false);
  const addFolder = (files: File[]) => {
    setEmpty(!files.length);
    if (files.length) addFiles(scope, kind, files);
  };

  return (
    <div className="min-w-0">
      {(multiple || !items.length) && (
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            const inside = folders && multiple ? fromDrop(e.dataTransfer, types) : null;
            if (inside) inside.then(addFolder, () => setEmpty(true));
            else add(e.dataTransfer.files);
          }}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 text-center transition-colors focus-within:border-accent-400/60",
            items.length ? "py-4" : "min-h-36 py-6",
            over ? "border-accent-400 bg-accent-400/[0.06]" : "border-white/15 bg-white/[0.015] hover:border-white/30",
          )}
        >
          <input
            type="file"
            aria-label={label}
            accept={types.map((t) => `.${t}`).join(",")}
            multiple={multiple}
            className="sr-only"
            onChange={(e) => {
              add(e.target.files);
              e.target.value = "";
            }}
          />
          {!items.length && <CloudUpload className="mb-2 size-6 text-accent-300" />}
          <span className="text-[13.5px] font-medium text-white">{items.length ? "Add more files" : label}</span>
          {!items.length && <span className="mt-1 text-[12px] text-white/50">{types.map((t) => t.toUpperCase()).join(", ")}</span>}
        </label>
      )}
      {folders && multiple && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-white/50">
          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-white/12 px-3 text-white/85 transition-colors focus-within:border-accent-400/60 hover:border-white/30 hover:text-white">
            <FolderUp className="size-4" /> Choose a whole folder
            <input
              type="file"
              // React ke types mein nahi hai, par har bada browser samajhta hai
              {...({ webkitdirectory: "" } as object)}
              className="sr-only"
              onChange={(e) => {
                addFolder(fromPicker(e.target.files, types));
                e.target.value = "";
              }}
            />
          </label>
          {empty ? <span role="alert" className="text-amber-200">No {types.map((t) => t.toUpperCase()).join(", ")} files in that folder.</span> : "Sub-folders are matched by name."}
        </div>
      )}
      <Unfinished kind={kind} items={items} />
      {between}
      {items.length > 1 && <Summary items={items} speed={speed} />}
      {items.length > 0 && (
        <ul
          className={cn(
            "divide-y divide-white/[0.06] rounded-xl border border-white/[0.08] bg-white/[0.02]",
            (multiple || items.length > 1) && "mt-3",
            items.length > 6 && !row && "max-h-96 overflow-y-auto overscroll-contain",
          )}
        >
          {list.map((i) => (
            <Row key={i.id} item={i} number={kind === "clip" ? items.indexOf(i) + 1 : undefined} speed={items.length === 1 ? speed : 0} extra={row?.(i)} />
          ))}
        </ul>
      )}
      {list.length < items.length && (
        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[12.5px] text-white/55">
          <button type="button" onClick={() => setShown(shown + SHOW)} className={textButton}>
            Show {Math.min(SHOW, items.length - list.length)} more
          </button>
          Showing {list.length} of {items.length.toLocaleString("en-US")}. Files that need something from you are at the top. The rest are saved too.
        </p>
      )}
    </div>
  );
}

function timeLeft(bytes: number, speed: number) {
  const min = bytes / speed / 60;
  if (min < 1) return "less than a minute left";
  return min < 60 ? `${Math.ceil(min)} min left` : `${Math.floor(min / 60)} h ${Math.round(min % 60)} min left`;
}
const going = (i: UploadItem) => i.state === "waiting" || i.state === "uploading" || i.state === "retrying";

function Bar({ value, on }: { value: number; on: boolean }) {
  return (
    <span className="block h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
      <span className={cn("block h-full origin-left transition-transform duration-300", on ? "bg-accent-400" : "bg-white/35")} style={{ transform: `scaleX(${value})` }} />
    </span>
  );
}

/** Doosri line: kitna gaya, kitna time, ya kya dikkat hai */
function statusText(i: UploadItem, speed: number) {
  const size = i.file.size;
  if (i.state === "done") return formatSize(size);
  if (i.state === "waiting") return "Getting ready";
  if (i.state === "error") return i.message;
  const sent = `${formatSize(i.sent)} of ${formatSize(size)}`;
  if (i.state === "paused") return `${sent}, paused`;
  if (i.state === "retrying") return `${sent}, connection lost, trying again`;
  if (i.sent === size) return "Finishing up";
  return speed > 1000 ? `${sent}, ${formatSize(speed)}/s, ${timeLeft(size - i.sent, speed)}` : sent;
}

const iconButton = "grid size-9 shrink-0 place-items-center rounded-lg text-white/55 transition-colors hover:bg-white/[0.07] hover:text-white";

type RowProps = { item: UploadItem; number?: number; speed: number; extra?: { lead?: React.ReactNode; body: React.ReactNode } };
function Row({ item: i, number, speed, extra }: RowProps) {
  const share = i.file.size ? i.sent / i.file.size : 0;
  const open = going(i) || i.state === "paused";
  const percent = Math.floor(share * 100);
  const tone = i.state === "error" ? "text-rose-200" : i.state === "retrying" ? "text-amber-200" : "text-white/50";
  return (
    // body: phone pe poori chaudai mein neeche, sm+ pe file ke naam ke neeche
    <li className={cn("grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-1 pr-2 pl-3.5", extra ? "py-3.5" : "items-center py-2.5")}>
      {extra?.lead && <span className="mr-2.5 sm:row-span-2">{extra.lead}</span>}
      {number && <span className="mr-2 w-7 font-mono text-[12px] text-accent-300">{String(number).padStart(2, "0")}</span>}
      <div className="col-start-2 min-w-0 pr-1">
        <p className="flex items-center gap-2 text-[13px] text-white/90">
          {i.state === "done" && <Check aria-label="Uploaded" className="size-4 shrink-0 text-accent-300" />}
          {i.state === "error" && <CircleAlert className="size-4 shrink-0 text-rose-300" />}
          <span className="truncate">{i.file.name}</span>
          {open && <span className="ml-auto shrink-0 text-white/60 tabular-nums">{percent}%</span>}
        </p>
        {open && (
          <span className="mt-2 block" role="progressbar" aria-label={i.file.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
            <Bar value={share} on={i.state === "uploading"} />
          </span>
        )}
        <p role={i.state === "error" ? "alert" : undefined} className={cn("mt-1.5 text-[12px] leading-snug tabular-nums", tone)}>
          {statusText(i, speed)}
        </p>
      </div>
      <div className="col-start-3 flex">
        {going(i) && (
          <button type="button" aria-label={`Pause ${i.file.name}`} onClick={() => pauseUploads([i.id])} className={iconButton}>
            <Pause className="size-4" />
          </button>
        )}
        {i.state === "paused" && (
          <button type="button" aria-label={`Resume ${i.file.name}`} onClick={() => resumeUploads([i.id])} className={iconButton}>
            <Play className="size-4" />
          </button>
        )}
        {i.state === "error" && (
          <button type="button" aria-label={`Retry ${i.file.name}`} onClick={() => resumeUploads([i.id])} className={iconButton}>
            <RotateCcw className="size-4" />
          </button>
        )}
        <button type="button" aria-label={`Remove ${i.file.name}`} onClick={() => removeUploads([i.id])} className={iconButton}>
          <X className="size-4" />
        </button>
      </div>
      {extra && <div className="mt-2.5 min-w-0 max-sm:col-span-full max-sm:pr-1.5 sm:col-start-2 sm:pr-1">{extra.body}</div>}
    </li>
  );
}

const textButton = "h-9 rounded-lg border border-white/12 px-3 text-[12.5px] text-white/85 transition-colors hover:border-white/30 hover:text-white";

/** Kai files: kul progress + sab ek saath pause / resume / retry */
function Summary({ items, speed }: { items: readonly UploadItem[]; speed: number }) {
  const total = items.reduce((n, i) => n + i.file.size, 0);
  const sent = items.reduce((n, i) => n + i.sent, 0);
  const done = items.filter((i) => i.state === "done").length;
  const ids = (list: readonly UploadItem[]) => list.map((i) => i.id);
  const running = items.filter(going);
  const failed = items.filter((i) => i.state === "error");
  const paused = items.filter((i) => i.state === "paused");
  return (
    <div className="mt-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5">
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="text-[13px] text-white/85 tabular-nums">
          {done} of {items.length} uploaded
          <span className="text-white/50">
            , {done === items.length ? formatSize(total) : `${formatSize(sent)} of ${formatSize(total)}`}
            {running.length > 0 && speed > 1000 && `, ${timeLeft(total - sent, speed)}`}
          </span>
        </p>
        <span className="flex gap-2">
          {failed.length > 0 && (
            <button type="button" onClick={() => resumeUploads(ids(failed))} className={textButton}>
              Retry {failed.length} failed
            </button>
          )}
          {running.length > 0 && (
            <button type="button" onClick={() => pauseUploads(ids(running))} className={textButton}>
              Pause all
            </button>
          )}
          {!running.length && paused.length > 0 && (
            <button type="button" onClick={() => resumeUploads(ids(paused))} className={textButton}>
              Resume all
            </button>
          )}
        </span>
      </div>
      {done < items.length && (
        <div className="mt-2.5">
          <Bar value={total ? sent / total : 0} on={running.length > 0} />
        </div>
      )}
    </div>
  );
}

const post = (body: object) => fetch("/api/upload", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

/** Pichhli baar ke adhoore uploads. Browser file khud nahi khol sakta, isliye wahi file dobara chunni padti hai. */
function Unfinished({ kind, items }: { kind: UploadKind; items: readonly UploadItem[] }) {
  const [list, setList] = useState<UnfinishedUpload[]>([]);
  useEffect(() => {
    let live = true;
    post({ op: "unfinished", kind })
      .then(async (r) => {
        if (r.ok && live) setList(((await r.json()) as { files: UnfinishedUpload[] }).files);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [kind]);
  const left = list.filter((u) => !items.some((i) => i.uploadId === u.id || (i.file.name === u.name && i.file.size === u.size)));
  if (!left.length) return null;
  const one = left.length === 1;

  const discard = () => {
    setList([]);
    for (const { id } of left) post({ op: "cancel", id }).catch(() => {});
  };
  return (
    <div className="mt-3 rounded-xl bg-amber-300/[0.07] px-3.5 py-3 text-[12.5px] leading-relaxed text-amber-100/90">
      <p>{one ? "An earlier upload didn't finish. Choose the same file and it continues." : "Earlier uploads didn't finish. Choose the same files and they continue."}</p>
      <ul className="mt-1.5 space-y-0.5 text-white/70">
        {left.slice(0, 5).map((u) => (
          <li key={u.id} className="flex justify-between gap-3">
            <span className="truncate">{u.name}</span>
            <span className="shrink-0 tabular-nums">{u.percent}%</span>
          </li>
        ))}
        {left.length > 5 && <li>and {left.length - 5} more</li>}
      </ul>
      <button type="button" onClick={discard} className="mt-2 text-white/60 underline underline-offset-2 hover:text-white">
        Discard {one ? "it" : "them"}
      </button>
    </div>
  );
}
