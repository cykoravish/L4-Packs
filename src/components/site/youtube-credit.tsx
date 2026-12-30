import { ExternalLink } from "lucide-react";
import type { YoutubeCredit as Credit } from "@/lib/pack-rules";
import { youtubeUrl } from "@/lib/kit-rules";
import { cn } from "@/lib/utils";

/** Original video + channel ka credit, L4 uploader ke "cut by" se alag (client §30) */
export function YoutubeCredit({ video, className }: { video: Credit; className?: string }) {
  const link = "text-white/90 underline-offset-2 hover:text-accent-300 hover:underline";
  return (
    <p className={cn("text-white/60 wrap-anywhere", className)}>
      Original video:{" "}
      <a href={youtubeUrl(video.id)} target="_blank" rel="noopener noreferrer" className={link}>
        {video.title || "Watch on YouTube"}
        <ExternalLink aria-hidden className="ml-1 inline size-3 align-[-1px]" />
      </a>
      {video.channel && (
        <>
          {" by "}
          {video.channelUrl ? (
            <a href={video.channelUrl} target="_blank" rel="noopener noreferrer" className={link}>
              {video.channel}
            </a>
          ) : (
            <span className="text-white/90">{video.channel}</span>
          )}{" "}
          on YouTube
        </>
      )}
    </p>
  );
}
