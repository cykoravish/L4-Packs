"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Download, LoaderCircle, Maximize2, Play, X } from "lucide-react";
import { useKitDownload } from "./downloads-client";
import { IntentLink as Link } from "@/components/ui/intent-link";
import type { CategoryId } from "@/lib/catalog";
import type { KitPicture } from "@/lib/kit-pages";
import { kits, type KitGroup } from "@/lib/kit-rules";
import { useSiteData } from "./site-data";
import { mediaSrc } from "@/lib/media";
import { countView } from "./view-beacon";

type Picture = KitPicture;
import { filterText } from "@/lib/text-match";
import { cn, countOf } from "@/lib/utils";
import { CreditLink } from "./creator-bits";
import { KitChip, KitToolbar } from "./kit";
import { ToolbarSearch, ToolbarSelect } from "./toolbar";
import { ClearFilters } from "./empty-list";
import { oneOf, useUrlState } from "./use-url-state";

/** Tile ki shape picture jaisi, bas had mein (bahut lambi / patli picture masonry bigaadti hai) */
const defaults = { q: "", type: "all", category: "all", format: "all", alpha: "" };

const tileRatio = (p: Picture) => Math.min(2, Math.max(0.56, p.ratio));
const tall = (p: Picture) => p.ratio < 1;

/**
 * /pictures: masonry gallery (har picture apni shape mein), upar toolbar: search, picture category chips (Stills,
 * Wallpapers, PNG renders…, admin badal sakta hai) aur title ki category. Click = bada view (native dialog) ←/→ ke saath. Download = asli file (login, ginti; gateway nahi).
 */
export function PictureGallery({ pictures, groups: allGroups = [], limit, kind: what = "picture" }: { pictures: Picture[]; groups?: KitGroup[]; limit?: number; /** Overlays ki gallery wahi hai, filters alag (format, transparent) */ kind?: "picture" | "overlay" }) {
  const overlays = what === "overlay";
  const { one, many } = kits[what];
  const { categories } = useSiteData();
  // Sirf wahi categories jinki pictures hain
  const pictureCategories = categories.filter((c) => pictures.some((p) => p.source?.category === c.id));
  // Sirf wahi picture categories jinme kuch hai, admin ke order mein
  const groups = allGroups.filter((g) => pictures.some((p) => p.group === g.id)).map((g) => [g.id, g.label] as const);
  const { values, set, active, clear } = useUrlState(defaults);
  const kind = oneOf(values.type, groups.map(([id]) => id), "all");
  const category = oneOf(values.category, pictureCategories.map((c) => c.id), "all" as CategoryId | "all");
  const formats = [...new Set(pictures.map((p) => p.format).filter(Boolean))].sort();
  const format = oneOf(values.format, formats, "all");
  const seeThrough = overlays ? pictures.filter((p) => p.transparent).length : 0;
  const alpha = values.alpha === "1" && seeThrough > 0;
  const [openId, setOpenId] = useState<string | null>(null);

  const list = filterText(pictures, values.q, (p) => `${p.title} ${p.source?.title ?? ""} ${p.groupLabel} ${p.format} ${p.credit}`).filter(
    (p) => (kind === "all" || p.group === kind) && (category === "all" || p.source?.category === category) && (format === "all" || p.format === format) && (!alpha || p.transparent),
  );
  const shown = limit ? pictures.slice(0, limit) : list;
  // Chhoti jhalak (hub): barabar tiles, warna masonry mein khaali jagah bachti hai
  const strip = limit !== undefined && shown.length <= 6;
  const index = openId ? shown.findIndex((p) => p.id === openId) : -1;

  return (
    <div>
      {!limit && (
        <div className="mb-6">
          <KitToolbar
            search={<ToolbarSearch className={cn(formats.length > 1 && pictureCategories.length > 0 && "max-sm:basis-full")} value={values.q} onChange={(q) => set({ q })} placeholder={`Search ${many}…`} />}
            controls={
              <>
                {pictureCategories.length > 0 && (
                  <ToolbarSelect
                    label="From"
                    value={category}
                    onChange={(v) => set({ category: v })}
                    options={[["all", "Any title"], ...pictureCategories.map((c) => [c.id, c.plural] as [string, string])]}
                    className={cn("flex max-sm:flex-1 [&>select]:w-full", category !== "all" && "ring-accent-400/50")}
                  />
                )}
                {formats.length > 1 && (
                  <ToolbarSelect
                    label="Format"
                    value={format}
                    onChange={(v) => set({ format: v })}
                    options={[["all", "All formats"], ...formats.map((f) => [f, f] as [string, string])]}
                    className={cn("flex max-sm:flex-1 [&>select]:w-full", format !== "all" && "ring-accent-400/50")}
                  />
                )}
              </>
            }
            chips={
              <>
                <KitChip on={kind === "all"} onClick={() => set({ type: "all" })} label="All" count={pictures.length} />
                {groups.map(([id, label]) => (
                  <KitChip key={id} on={kind === id} onClick={() => set({ type: id })} label={label} count={pictures.filter((p) => p.group === id).length} />
                ))}
                {seeThrough > 0 && seeThrough < pictures.length && <KitChip on={alpha} onClick={() => set({ alpha: alpha ? "" : "1" })} label="Transparent only" count={seeThrough} />}
                {active > 0 && <ClearFilters count={active} onClear={clear} />}
              </>
            }
          />
        </div>
      )}

      {shown.length > 0 ? (
        // CSS columns = masonry: har tile apni shape mein, bina JS ke
        <div className={strip ? "grid grid-cols-2 gap-x-3 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-6" : "columns-2 gap-3 sm:columns-3 sm:gap-4 lg:columns-4 xl:columns-5 2xl:columns-6"}>
          {shown.map((p, i) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setOpenId(p.id);
                countView("resource", p.id);
              }}
              aria-label={`Open ${p.title}`}
              data-tilt
              className="cfp-tile group mb-3 block w-full break-inside-avoid outline-none sm:mb-4"
              style={{ ["--i" as string]: Math.min(i, 12) }}
            >
              <span
                suppressHydrationWarning
                className={cn("poster-frame relative block overflow-hidden rounded-xl bg-ink-800 ring-1 ring-white/[0.07] group-focus-visible:ring-2 group-focus-visible:ring-accent-400", p.transparent ? "checker" : "img-skeleton")}
                style={{ aspectRatio: strip ? 0.8 : tileRatio(p) }}
              >
              <Image
                src={p.image}
                alt=""
                fill
                sizes={tall(p) ? "(min-width: 1024px) 20vw, 50vw" : "(min-width: 1024px) 25vw, 50vw"}
                className={cn("poster-img object-cover", p.people && "object-top")}
              />
              {p.animated && (
                <>
                  {/* Still WebP neeche placeholder; asli GIF lazy (paas aane pe hi utarti hai). Reduced motion = sirf still */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.animated} alt="" loading="lazy" decoding="async" className={cn("poster-img absolute inset-0 size-full object-cover motion-reduce:hidden", p.people && "object-top")} />
                  <span className="absolute top-2 left-2 rounded-md bg-black/60 px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-white/85 backdrop-blur-sm">GIF</span>
                </>
              )}
              {p.video && (
                <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-md bg-black/60 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white/85 backdrop-blur-sm">
                  <Play className="size-2.5 fill-current" /> {p.duration || "Video"}
                </span>
              )}
              <span className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/85 via-black/10 to-transparent p-3 text-left opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100 max-md:opacity-100 max-md:from-black/70 pointer-coarse:opacity-100">
                <span className="truncate text-[13px] font-semibold text-white">{p.title}</span>
                {/* Phone pe bhi: type, format, size (client, 27 Dec) */}
                <span className="mt-0.5 truncate text-[11px] text-white/70">{[p.groupLabel, p.format, p.size].filter(Boolean).join(" · ")}</span>
              </span>
              <span className="absolute top-2 right-2 grid size-8 place-items-center rounded-lg bg-black/55 text-white opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100 max-md:hidden pointer-coarse:hidden">
                <Maximize2 className="size-3.5" />
              </span>
              <span aria-hidden className="poster-glare" />
              <span aria-hidden className="poster-edge" />
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center">
          {/* Abhi ek bhi file nahi: filter ka button bekaar hai */}
          <p className="font-display text-[18px] font-bold text-white">{pictures.length === 0 ? "Nothing here yet" : `No ${many} match`}</p>
          {pictures.length === 0 && <p className="mt-1.5 text-[13.5px] text-white/50">New files drop here soon.</p>}
          {pictures.length > 0 && (<button
            type="button"
            onClick={clear}
            className="mt-5 inline-flex h-9 items-center rounded-xl border border-white/12 px-4 text-[13px] text-white/80 hover:border-white/25 hover:text-white"
          >
            Clear filters
          </button>)}
        </div>
      )}

      <PictureDialog
        one={one}
        picture={index >= 0 ? shown[index] : null}
        onClose={() => setOpenId(null)}
        onStep={(d) => setOpenId(shown[(index + d + shown.length) % shown.length].id)}
        position={index >= 0 ? `${index + 1} / ${shown.length}` : ""}
      />
    </div>
  );
}

/** Bada view: poori picture, details, Download; ←/→ agli-pichli */
function PictureDialog({ one, picture, onClose, onStep, position }: { one: string; picture: Picture | null; onClose: () => void; onStep: (d: number) => void; position: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const dl = useKitDownload(picture?.id ?? "");

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (picture && !d.open) d.showModal();
    if (!picture && d.open) d.close();
  }, [picture]);

  useEffect(() => {
    if (!picture) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") onStep(1);
      if (e.key === "ArrowLeft") onStep(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [picture, onStep]);


  const p = picture;
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      // Khadi picture ke liye patla popup, chaudi ke liye chauda
      className={cn("cfs-modal m-auto max-w-none overflow-visible bg-transparent p-0 text-white outline-none", p && tall(p) ? "w-[min(100%-1.5rem,560px)]" : "w-[min(100%-1.5rem,1100px)]")}
    >
      {p && (
        <div className="overflow-hidden rounded-3xl border border-white/10 bg-[#0e0f10]">
          <div key={p.id} className={cn("cfs-swap relative mx-auto", p.transparent ? "checker" : "bg-black", tall(p) ? "h-[min(70svh,780px)] max-w-full" : "max-h-[70svh] w-full")} style={{ aspectRatio: tileRatio(p) }}>
            {p.video ? (
              // Overlay video: khulne pe hi utarta hai, bina awaaz, baar baar
              <video src={p.video} poster={mediaSrc(p.image, 1280) ?? undefined} autoPlay muted loop playsInline controls aria-label={p.title} className="absolute inset-0 size-full object-contain" />
            ) : (
              <Image src={p.image} alt={p.title} fill sizes="(min-width: 1100px) 1100px, 100vw" className={cn("object-contain", p.people && "object-top")} />
            )}
            {/* GIF: popup mein hamesha chalti asli file (still upar se dhak jaati hai jab load ho jaaye) */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {p.animated && <img src={p.animated} alt="" decoding="async" className={cn("absolute inset-0 size-full object-contain", p.people && "object-top")} />}
            <button type="button" onClick={onClose} aria-label="Close" className="absolute top-3 right-3 grid size-9 place-items-center rounded-full bg-black/60 text-white/80 backdrop-blur-sm hover:text-white">
              <X className="size-4" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 p-4 sm:px-5">
            <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
              <p className="truncate font-display text-[17px] font-bold tracking-[-0.015em]">{p.title}</p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-white/55">
                {[p.groupLabel, p.resolution, p.duration, p.format, p.transparent && "Transparent", p.size].filter(Boolean).join(" · ")} · {countOf(p.downloads, "download")} · by <CreditLink name={p.credit} slug={p.creatorSlug} badge={false} className="text-white/70" />
                {p.source?.listed && (
                  <>
                    {" · "}
                    <Link href={`/source/${p.source.slug}`} className="text-white/70 underline-offset-2 hover:text-accent-300 hover:underline">
                      {p.source.title} packs
                    </Link>
                  </>
                )}
              </p>
            </div>
            <div className="flex w-full items-center gap-1.5 sm:w-auto">
              <span className="mr-auto font-mono text-[11px] text-white/40 sm:mr-1">{position}</span>
              <button type="button" onClick={() => onStep(-1)} aria-label={`Previous ${one}`} className="grid size-9 place-items-center rounded-xl bg-white/[0.05] text-white/75 ring-1 ring-white/[0.08] hover:text-white">
                <ArrowLeft className="size-4" />
              </button>
              <button type="button" onClick={() => onStep(1)} aria-label={`Next ${one}`} className="grid size-9 place-items-center rounded-xl bg-white/[0.05] text-white/75 ring-1 ring-white/[0.08] hover:text-white">
                <ArrowRight className="size-4" />
              </button>
              <button
                type="button"
                onClick={dl.run}
                disabled={dl.busy}
                title={dl.error}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent-400 px-4 text-[13px] font-semibold text-on-accent hover:bg-accent-300"
              >
                {dl.busy ? <LoaderCircle className="size-4 animate-spin" /> : dl.done ? <Check className="size-4" /> : <Download className="size-4" />}
                {dl.error ? "Try again" : dl.done ? "Started" : "Download"}
              </button>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
