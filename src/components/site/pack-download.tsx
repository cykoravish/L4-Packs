"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Download, Heart, Link2 } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { authClient } from "@/lib/auth-client";
import { cn, countOf, formatGb } from "@/lib/utils";
import { toggleSaved, useSavedIds } from "./downloads-client";

type DockInfo = {
  character: string;
  label: string;
  image: string;
  sizeGb: number;
  quality: string;
  /** Sirf clip packs (scenepack ka clip count nahi dikhta) */
  clips?: number;
  /** Main button ka text: "Download video", "Full ZIP", "Get on Mega" (pack type ke hisaab se) */
  action: string;
  /** Download page (sponsor gateway): /download/<id> */
  href: string;
  /** Save (dil) ke liye */
  packId: number;
};

/**
 * Pack page ke actions (11 Dec se asli /pack/[id] pe): hero mein bada Download + Copy link + Save, aur jaise hi
 * woh scroll ho ke upar nikal jaate hain, neeche ek glass "dock" aata hai jisme wahi Download rehta hai.
 * Download button download page (/download/<id>) kholta hai: sponsor gateway + free downloads (client spec §6).
 */
export function PackDownload({ info }: { info: DockInfo }) {
  const [copied, setCopied] = useState(false);
  // Dil: member ke saved packs (server), guest dabaye toh Discord login
  const { data: session } = authClient.useSession();
  const savedIds = useSavedIds(!!session);
  const saved = !!savedIds?.includes(info.packId);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [dock, setDock] = useState(false);
  // Portal sirf browser mein (pehli IO callback ke baad), server pe document nahi hota
  const [mounted, setMounted] = useState(false);
  const anchor = useRef<HTMLDivElement>(null);

  // Hero ke buttons screen se upar nikal gaye → dock dikhao
  useEffect(() => {
    const el = anchor.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      setMounted(true);
      setDock(!e.isIntersecting && e.boundingClientRect.top < 0);
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href.split("#")[0]);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  const mainButton = (big: boolean) => (
    <Link
      href={info.href}
      className={cn(
        "shine group inline-flex items-center justify-center gap-2.5 rounded-xl bg-accent-400 font-semibold whitespace-nowrap text-on-accent shadow-[0_14px_36px_-12px_rgb(195_239_46/0.7)] transition-[background-color,scale] hover:bg-accent-300 active:scale-[0.98]",
        big ? "h-12 px-5 text-[15px]" : "h-10 px-4 text-[13.5px]",
      )}
    >
      <Download className="size-4.5 transition-transform group-hover:translate-y-px" />
      {info.action}
      <span className={cn("font-mono text-[12px] opacity-60", big && "max-[430px]:hidden")}>{formatGb(info.sizeGb)}</span>
    </Link>
  );

  return (
    <>
      <div ref={anchor} className="flex items-center gap-2.5">
        <span className="min-w-0 flex-1 [&>a]:w-full">
          {mainButton(true)}
        </span>
        <button
          type="button"
          onClick={copy}
          aria-label={copied ? "Link copied" : "Copy link"}
          title="Copy link"
          className="grid size-12 shrink-0 place-items-center rounded-xl border border-white/12 bg-white/[0.03] text-white/80 transition-colors hover:border-white/30 hover:text-white"
        >
          {copied ? (
            <Check className="size-4 text-accent-300" />
          ) : (
            <Link2 className="size-4" />
          )}
        </button>
        <button
          type="button"
          aria-pressed={saved}
          aria-label={saved ? "Remove from favourites" : "Save to favourites"}
          onClick={async () => setSaveError(await toggleSaved(info.packId, !!session))}
          className={cn(
            "grid size-12 shrink-0 place-items-center rounded-xl border transition-colors",
            saved
              ? "border-accent-400/50 bg-accent-400/10 text-accent-300"
              : "border-white/12 bg-white/[0.03] text-white/70 hover:border-white/30 hover:text-white",
          )}
        >
          <Heart
            className={cn(
              "size-4.5 transition-transform",
              saved && "scale-110 fill-current",
            )}
          />
        </button>
      </div>
      <p className="mt-3 mb-3 text-[12px] text-white/40" aria-live="polite">
        {saveError ? <span className="text-rose-200">{saveError}</span> : "Free download · counts as 1 of your free downloads."}
      </p>

      {/* Neeche ka dock: hero ke buttons nikalne ke baad. Portal se body mein, kyunki hero column ka
          transform animation fixed element ko column ke andar hi bandh deta hai */}
      {mounted &&
        createPortal(
          <div
            className="cfp-dock fixed inset-x-0 bottom-0 z-40 px-3 pb-3 sm:px-6 sm:pb-5"
            data-on={dock ? "" : undefined}
            aria-hidden={!dock}
          >
            <div className="mx-auto flex max-w-[880px] items-center gap-3 rounded-2xl border border-white/10 bg-[#111213]/95 p-2 pr-2.5 shadow-[0_30px_60px_-20px_rgb(0_0_0/0.95)] backdrop-blur-xl">
              <span className="relative aspect-video h-10 shrink-0 max-[430px]:hidden overflow-hidden rounded-md bg-ink-800">
                <Image
                  src={info.image}
                  alt=""
                  fill
                  sizes="96px"
                  className="object-cover"
                />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-semibold text-white">
                  {info.label}
                </span>
                <span className="block truncate font-mono text-[10.5px] text-white/45">
                  {info.quality}
                  {info.clips ? ` · ${countOf(info.clips, "clip")}` : ""} · {formatGb(info.sizeGb)}
                </span>
              </span>
              {mainButton(false)}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
