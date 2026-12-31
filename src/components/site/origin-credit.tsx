import { ExternalLink } from "lucide-react";
import { originPlace, type Origin } from "@/lib/pack-rules";
import { cn } from "@/lib/utils";

/** Asli creator ka credit, L4 uploader ke "cut by" se alag (client, 30 Dec) */
export function OriginCredit({ origin, className }: { origin: Origin; className?: string }) {
  const place = originPlace(origin);
  return (
    <p className={cn("text-white/60 wrap-anywhere", className)}>
      Original creator:{" "}
      {origin.link ? (
        // ugc nofollow: link uploader ne likha hai, hamari taraf se sifaarish nahi
        <a href={origin.link} target="_blank" rel="noopener noreferrer nofollow ugc" className="text-white/90 underline-offset-2 hover:text-accent-300 hover:underline">
          {origin.creator}
          <ExternalLink aria-hidden className="ml-1 inline size-3 align-[-1px]" />
        </a>
      ) : (
        <span className="text-white/90">{origin.creator}</span>
      )}
      {place && ` on ${place}`}
    </p>
  );
}
