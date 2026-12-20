import { ArrowRight, Megaphone } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { announceKey, type SiteSettings } from "@/lib/site-settings";
import { cn } from "@/lib/utils";
import { AnnounceClose } from "./announcement-close";

/**
 * Header ke neeche ek patti (admin → Settings → Announcement). Page ke saath upar scroll ho jaati hai (sticky toolbars
 * ke upar nahi chadhti). Band ki toh is browser mein yaad: wahi text dobara nahi dikhta, naya text phir dikhta hai.
 * Chhupana paint se pehle (inline script): band ki hui patti ek pal ke liye bhi nahi dikhti, page nahi khiskta.
 */
const tones = {
  lime: "bg-accent-400 text-on-accent",
  info: "border-b border-white/[0.07] bg-[#101213] text-white/85",
  warning: "bg-amber-300 text-black",
} as const;

export function Announcement({ a }: { a: SiteSettings["announcement"] }) {
  const key = announceKey(a);
  return (
    <>
      <script
        // Sirf hamara apna key (base36), koi user text nahi
        dangerouslySetInnerHTML={{
          __html: `try{if(localStorage.getItem("l4-announce")===${JSON.stringify(key)})document.documentElement.dataset.announceOff="1"}catch(e){}`,
        }}
      />
      <div role="region" aria-label="Announcement" className={cn("cf-announce", tones[a.tone])}>
        <div className="shell flex h-full items-center gap-3 text-[13px]">
          <Megaphone className="size-3.5 shrink-0 opacity-70" />
          <p className="min-w-0 flex-1 truncate font-medium">{a.text}</p>
          {a.href &&
            (a.href.startsWith("/") ? (
              <Link href={a.href} className="inline-flex shrink-0 items-center gap-1 font-semibold underline-offset-2 hover:underline">
                {a.cta} <ArrowRight className="size-3.5" />
              </Link>
            ) : (
              <a href={a.href} target="_blank" rel="noopener" className="inline-flex shrink-0 items-center gap-1 font-semibold underline-offset-2 hover:underline">
                {a.cta} <ArrowRight className="size-3.5" />
              </a>
            ))}
          <AnnounceClose k={key} />
        </div>
      </div>
    </>
  );
}
