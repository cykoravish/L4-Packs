"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Download, LoaderCircle, Maximize2, X } from "lucide-react";
import { useKitDownload } from "./downloads-client";
import { IntentLink as Link } from "@/components/ui/intent-link";
import type { KitPicture } from "@/lib/kit-pages";
import type { KitGroup } from "@/lib/kit-rules";
import { useSiteData } from "./site-data";
import { countView } from "./view-beacon";

type Picture = KitPicture;
import { cn, formatCount } from "@/lib/utils";
import { KitChip, KitToolbar } from "./kit";
import { ToolbarSearch, ToolbarSelect } from "./toolbar";
import { useUrlQuery } from "./use-url-query";

/** Tile ki shape picture jaisi, bas had mein (bahut lambi / patli picture masonry bigaadti hai) */
const tileRatio = (p: Picture) => Math.min(2, Math.max(0.56, p.ratio));
const tall = (p: Picture) => p.ratio < 1;

/**
 * /pictures: masonry gallery (har picture apni shape mein), upar toolbar: search, picture category chips (Stills,
 * Wallpapers, PNG renders…, admin badal sakta hai) aur title ki category. Click = bada view (native dialog) ←/→ ke saath. Download = asli file (login, ginti; gateway nahi).
 */
export function PictureGallery({ pictures, groups: allGroups = [], limit }: { pictures: Picture[]; groups?: KitGroup[]; limit?: number }) {
  const { categories } = useSiteData();
  // Sirf wahi categories jinki pictures hain
  const pictureCategories = categories.filter((c) => pictures.some((p) => p.source?.category === c.id));
  // Sirf wahi picture categories jinme kuch hai, admin ke order mein
  const groups = allGroups.filter((g) => pictures.some((p) => p.group === g.id)).map((g) => [g.id, g.label] as const);
  const [query, setQuery] = useUrlQuery();
  const [kind, setKind] = useState("all");
  const [category, setCategory] = useState("all");
  const [openId, setOpenId] = useState<string | null>(null);

  const q = query.trim().toLowerCase();
  const list = pictures.filter(
    (p) =>
      (kind === "all" || p.group === kind) &&
      (category === "all" || p.source?.category === category) &&
      (!q || `${p.title} ${p.source?.title ?? ""} ${p.groupLabel}`.toLowerCase().includes(q)),
  );
  const shown = limit ? pictures.slice(0, limit) : list;
  const index = openId ? shown.findIndex((p) => p.id === openId) : -1;

  return (
    <div>
      {!limit && (
        <div className="mb-6">
          <KitToolbar
            search={<ToolbarSearch value={query} onChange={setQuery} placeholder="Search pictures…" />}
            controls={
              pictureCategories.length > 0 && <ToolbarSelect
                label="Category"
                value={category}
                onChange={setCategory}
                options={[["all", "All categories"], ...pictureCategories.map((c) => [c.id, c.plural] as [string, string])]}
                className={cn("flex max-w-[44%]", category !== "all" && "ring-accent-400/50")}
              />
            }
            chips={
              <>
                <KitChip on={kind === "all"} onClick={() => setKind("all")} label="All" count={pictures.length} />
                {groups.map(([id, label]) => (
                  <KitChip key={id} on={kind === id} onClick={() => setKind(id)} label={label} count={pictures.filter((p) => p.group === id).length} />
                ))}
              </>
            }
          />
        </div>
      )}

      {shown.length > 0 ? (
        // CSS columns = masonry: har tile apni shape mein, bina JS ke
        <div className={cn("columns-2 gap-3 sm:columns-3 sm:gap-4", limit ? "lg:columns-5 2xl:columns-6" : "lg:columns-4 xl:columns-5 2xl:columns-6")}>
          {shown.map((p, i) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setOpenId(p.id);
                countView("resource", p.id);
              }}
              aria-label={`Open ${p.title}`}
              suppressHydrationWarning
              className={cn(
                "cfp-tile img-skeleton group relative mb-3 block w-full break-inside-avoid overflow-hidden rounded-xl bg-ink-800 ring-1 ring-white/[0.07] sm:mb-4",
              )}
              style={{ ["--i" as string]: Math.min(i, 12), aspectRatio: tileRatio(p) }}
            >
              <Image
                src={p.image}
                alt=""
                fill
                sizes={tall(p) ? "(min-width: 1024px) 20vw, 50vw" : "(min-width: 1024px) 25vw, 50vw"}
                className={cn("object-cover transition-transform duration-700 ease-(--ease-out-expo) group-hover:scale-105", p.people && "object-top")}
              />
              {p.animated && (
                <>
                  {/* Still WebP neeche placeholder; asli GIF lazy (paas aane pe hi utarti hai). Reduced motion = sirf still */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.animated} alt="" loading="lazy" decoding="async" className={cn("absolute inset-0 size-full object-cover transition-transform duration-700 ease-(--ease-out-expo) group-hover:scale-105 motion-reduce:hidden", p.people && "object-top")} />
                  <span className="absolute top-2 left-2 rounded-md bg-black/60 px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-white/85 backdrop-blur-sm">GIF</span>
                </>
              )}
              <span className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/85 via-black/10 to-transparent p-3 text-left opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100 max-md:opacity-100 max-md:from-black/70">
                <span className="truncate text-[13px] font-semibold text-white">{p.title}</span>
                <span className="mt-0.5 font-mono text-[10px] text-white/60 max-sm:hidden">{[p.groupLabel, p.resolution].filter(Boolean).join(" · ")}</span>
              </span>
              <span className="absolute top-2 right-2 grid size-8 place-items-center rounded-lg bg-black/55 text-white opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100 max-md:hidden">
                <Maximize2 className="size-3.5" />
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center">
          {/* Abhi ek bhi file nahi: filter ka button bekaar hai */}
          <p className="font-display text-[18px] font-bold text-white">{pictures.length === 0 ? "Nothing here yet" : "No pictures match"}</p>
          {pictures.length === 0 && <p className="mt-1.5 text-[13.5px] text-white/50">New files drop here soon.</p>}
          {pictures.length > 0 && (<button
            type="button"
            onClick={() => {
              setQuery("");
              setKind("all");
              setCategory("all");
            }}
            className="mt-5 inline-flex h-9 items-center rounded-xl border border-white/12 px-4 text-[13px] text-white/80 hover:border-white/25 hover:text-white"
          >
            Clear filters
          </button>)}
        </div>
      )}

      <PictureDialog
        picture={index >= 0 ? shown[index] : null}
        onClose={() => setOpenId(null)}
        onStep={(d) => setOpenId(shown[(index + d + shown.length) % shown.length].id)}
        position={index >= 0 ? `${index + 1} / ${shown.length}` : ""}
      />
    </div>
  );
}

/** Bada view: poori picture, details, Download; ←/→ agli-pichli */
function PictureDialog({ picture, onClose, onStep, position }: { picture: Picture | null; onClose: () => void; onStep: (d: number) => void; position: string }) {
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
          <div key={p.id} className={cn("cfs-swap relative mx-auto bg-black", tall(p) ? "h-[min(70svh,780px)] max-w-full" : "max-h-[70svh] w-full")} style={{ aspectRatio: tileRatio(p) }}>
            <Image src={p.image} alt={p.title} fill sizes="(min-width: 1100px) 1100px, 100vw" className={cn("object-contain", p.people && "object-top")} />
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
              <p className="mt-1 font-mono text-[11px] text-white/50">
                {[p.groupLabel, p.resolution, p.size].filter(Boolean).join(" · ")} · ↓ {formatCount(p.downloads)}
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
              <button type="button" onClick={() => onStep(-1)} aria-label="Previous picture" className="grid size-9 place-items-center rounded-xl bg-white/[0.05] text-white/75 ring-1 ring-white/[0.08] hover:text-white">
                <ArrowLeft className="size-4" />
              </button>
              <button type="button" onClick={() => onStep(1)} aria-label="Next picture" className="grid size-9 place-items-center rounded-xl bg-white/[0.05] text-white/75 ring-1 ring-white/[0.08] hover:text-white">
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
