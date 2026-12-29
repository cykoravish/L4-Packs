import Image from "next/image";
import { cn } from "@/lib/utils";
import { PreviewVideo } from "./preview-video";

/**
 * Pack / clip ka 16:9 frame: preview video ho toh woh chalta hai, warna saaf tasveer. Upar length. Nakli play button aur
 * scrub bar nahi (29 Dec): jo chale nahi woh dikhana nahi.
 */
export function PreviewFrame({ image, video, label, duration, quality, imageClass, position, preload = false, sizes, className }: { image: string; video?: string | null; label: string; duration: string; quality?: string; imageClass?: string; position?: string; preload?: boolean; sizes: string; className?: string }) {
  return (
    <div className={cn("relative aspect-video overflow-hidden rounded-2xl bg-ink-900 ring-1 ring-white/10", className)}>
      {video ? (
        <PreviewVideo key={video} src={video} image={image} label={label} preload={preload} sizes={sizes} />
      ) : (
        <Image src={image} alt={`Frame from ${label}`} fill preload={preload} sizes={sizes} className={cn("object-cover", imageClass)} style={position ? { objectPosition: position } : undefined} />
      )}
      <span className="pointer-events-none absolute right-3 bottom-3 flex gap-1.5 font-mono text-[11px] font-medium text-white">
        {video && <span className="rounded-md bg-black/70 px-2 py-0.5">Preview</span>}
        {quality && <span className="rounded-md bg-black/70 px-2 py-0.5">{quality}</span>}
        {duration !== "—" && <span className="rounded-md bg-black/70 px-2 py-0.5">{duration}</span>}
      </span>
    </div>
  );
}
