"use client";

import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { lookUpVideo } from "@/app/admin/upload/actions";
import { Field } from "@/components/site/form-bits";
import { YoutubeBadge } from "@/components/ui/badges";
import type { PickedImage } from "@/lib/image-tools";
import { youtubeId } from "@/lib/kit-rules";
import type { YoutubeCredit } from "@/lib/pack-rules";
import { cn } from "@/lib/utils";
import { bestThumb } from "@/lib/youtube-thumb";
import { field } from "./form-steps";
import { PickedPreview } from "./image-field";

export type YoutubeFound = { info: YoutubeCredit; thumb: PickedImage };

/** YouTube link → naam, channel, thumbnail (client, 29 Dec) + haq ka tick. Video khud hum YouTube se kabhi nahi lete. */
export function YoutubeLink({ link, found, rights, onLink, onFound, onRights }: { link: string; found: YoutubeFound | null; rights: boolean; onLink: (v: string) => void; onFound: (v: YoutubeFound) => void; onRights: (v: boolean) => void }) {
  const id = youtubeId(link);
  const have = found !== null && found.info.id === id;
  const [failed, setFailed] = useState<{ id: string; message: string } | null>(null);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!id || have) return;
    let live = true;
    Promise.all([lookUpVideo(`https://youtu.be/${id}`).catch(() => null), bestThumb(id)]).then(([r, thumb]) => {
      if (!live) return;
      if (r?.ok && r.value) onFound({ info: r.value, thumb });
      else setFailed({ id, message: r?.message ?? "Couldn't reach the server. Check your connection." });
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onFound har render pe naya hota hai, link badle tabhi dobara poochna hai
  }, [id, have, tries]);
  const error = !have && failed?.id === id ? failed?.message : null;
  const wrong = link.trim() !== "" && !id;

  return (
    <div>
      <Field label="YouTube link" hint={wrong ? "Paste a link to one YouTube video or Short, not a channel or playlist." : undefined}>
        <input inputMode="url" value={link} onChange={(e) => onLink(e.target.value)} maxLength={300} placeholder="https://www.youtube.com/watch?v=…" className={cn(field, (error || wrong) && "border-rose-400/50")} />
      </Field>
      {id && !have && !error && (
        <p className="mt-2 flex items-center gap-2 text-[12.5px] text-white/60">
          <LoaderCircle className="size-3.5 animate-spin" /> Reading the video
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-[12.5px] text-rose-200">
          {error}{" "}
          <button
            type="button"
            onClick={() => {
              setFailed(null);
              setTries((n) => n + 1);
            }}
            className="underline underline-offset-2 hover:text-white"
          >
            Try again
          </button>
        </p>
      )}
      {have && (
        <div className="mt-3 flex gap-3.5 rounded-xl border border-white/[0.08] bg-white/[0.02] p-2.5">
          <span className="relative aspect-video w-28 shrink-0 self-start overflow-hidden rounded-lg bg-ink-800 sm:w-40">{found.thumb && <PickedPreview image={found.thumb} sizes="160px" />}</span>
          <div className="min-w-0 py-0.5">
            <YoutubeBadge />
            <p className="mt-1.5 line-clamp-2 text-[13.5px] leading-snug font-medium text-white wrap-anywhere">{found.info.title}</p>
            <p className="mt-0.5 truncate text-[12.5px] text-white/60">{found.info.channel}</p>
          </div>
        </div>
      )}
      <label className="mt-3 flex cursor-pointer items-start gap-2.5 py-1 text-[13px] leading-snug text-white/85">
        <input type="checkbox" checked={rights} onChange={(e) => onRights(e.target.checked)} className="mt-px size-4.5 shrink-0 accent-accent-400" />
        <span>
          This is my video, or the channel gave me permission to use it.
          <span className="mt-0.5 block text-[12px] text-white/50">L4 doesn&apos;t download from YouTube. You add the original file yourself.</span>
        </span>
      </label>
    </div>
  );
}
