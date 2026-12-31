import Image from "next/image";
import { Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { PreviewVideo } from "./preview-video";

/** Preview chhota aur halka hota hai (client, 30 Dec): koi ise download ki quality na samjhe. Preview na ho toh kuch nahi */
export function PreviewNote({ video, quality, className }: { video?: string | null; quality?: string; className?: string }) {
  if (!video) return null;
  return (
    <p className={cn("mt-2.5 flex items-start gap-2 text-[12px] leading-snug text-white/55", className)}>
      <Info aria-hidden className="mt-px size-3.5 shrink-0" />
      <span>
        This preview is compressed to load fast. Your download is the <span className="text-white/85">original quality{quality && ` (${quality})`}</span>.
      </span>
    </p>
  );
}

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
        {/* Preview chal raha ho toh uske upar "4K" nahi: woh download ki quality hai, preview ki nahi */}
        {quality && !video && <span className="rounded-md bg-black/70 px-2 py-0.5">{quality}</span>}
        {duration !== "—" && <span className="rounded-md bg-black/70 px-2 py-0.5">{duration}</span>}
      </span>
    </div>
  );
}
