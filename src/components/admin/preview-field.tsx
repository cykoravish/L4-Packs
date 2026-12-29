"use client";

import { useEffect, useState } from "react";
import { Check, CircleAlert, LoaderCircle, Video } from "lucide-react";
import { previewUrl } from "@/lib/media";

type Props = {
  /** Abhi ban raha / bana hua preview. null = koi video nahi chuna */
  job: Promise<Blob | null> | null;
  /** Pehle se saved preview (edit) */
  saved: string | null;
  /** Link wale pack: video computer se chunna padta hai, Drive / Mega ka video browser nahi padh sakta */
  onPick?: (file: File) => void;
  /** "3 of 12 clips" */
  note?: string;
};

/** Pack ka preview: file chunte hi apne aap banta hai, yahan dikhta hai ki taiyaar hai ya nahi */
export function PreviewField({ job, saved, onPick, note }: Props) {
  const [done, setDone] = useState<{ job: Promise<Blob | null>; url: string | null } | null>(null);
  useEffect(() => {
    if (!job) return;
    let url: string | null = null, live = true;
    job.then((blob) => {
      if (!live) return;
      url = blob && URL.createObjectURL(blob);
      setDone({ job, url });
    });
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [job]);
  if (!job && !saved && !onPick) return null;
  const ready = done && done.job === job ? done : null;
  const src = job ? (ready?.url ?? null) : previewUrl(saved);
  return (
    <div className="mt-5">
      <p className="mb-1.5 text-[12.5px] font-medium text-white/75">Preview video{onPick ? " (optional)" : ""}</p>
      {src && <video key={src} src={src} muted loop autoPlay playsInline className="mb-2 aspect-video w-full rounded-xl bg-black object-contain ring-1 ring-white/10" />}
      <p role="status" className="flex items-start gap-2 text-[12.5px] leading-snug text-white/60">
        {job && !ready ? (
          <>
            <LoaderCircle className="mt-px size-4 shrink-0 animate-spin text-accent-300" /> Making a short silent preview{note ? `, ${note}` : ""}. Keep this tab open.
          </>
        ) : job && !src ? (
          <>
            <CircleAlert className="mt-px size-4 shrink-0 text-amber-200" /> This browser can&apos;t play this video, so there is no preview. The pack still works, with its thumbnail.
          </>
        ) : src ? (
          <>
            <Check className="mt-px size-4 shrink-0 text-accent-300" /> Shown on the pack page, silent, about 15 seconds.
          </>
        ) : (
          "Pick the same video from your computer. Only a short silent preview goes to L4, not the file."
        )}
      </p>
      {onPick && (
        <label className="mt-2.5 inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-white/12 px-4 text-[13px] text-white/85 transition-colors focus-within:border-accent-400/60 hover:border-white/30">
          <Video className="size-4" /> {src || job ? "Choose another video" : "Choose a video"}
          <input
            type="file"
            accept="video/*,.mkv"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onPick(file);
              e.target.value = "";
            }}
          />
        </label>
      )}
    </div>
  );
}
