"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Check, Download, Expand, Heart, LayoutGrid, SlidersHorizontal, X } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { authClient } from "@/lib/auth-client";
import { packTypes, typeLabel, type Pack, type PackType } from "@/lib/catalog";
import { clipNoun, hasClipLibrary, processingLabel } from "@/lib/pack-meta";
import { seasonKey } from "@/lib/pack-rules";
import { filterText } from "@/lib/text-match";
import { cn, countOf, dots, formatCount, formatGb } from "@/lib/utils";
import { PlatformBadge } from "@/components/ui/badges";
import { CreditLink } from "./creator-bits";
import { toggleSaved, useSavedIds } from "./downloads-client";
import { Portrait, rowTitle, type CharacterHead, type ListPack } from "./pack-bits";
import { PreviewDialog } from "./preview-dialog";
import { QuickEditPack } from "./quick-edit-button";
import { ToolbarSearch, ToolbarSelect } from "./toolbar";
import { oneOf, useUrlState } from "./use-url-state";

export type { CharacterHead, ListPack } from "./pack-bits";

const sortLabels = [
  ["newest", "Newest"],
  ["downloads", "Most downloaded"],
  ["season", "By season"],
  ["longest", "Longest"],
  ["largest", "Largest file"],
] as [string, string][];
const defaults = { q: "", type: "all", season: "all", quality: "all", audio: "all", character: "all", sort: "newest" };
const typeTabs: ["all" | PackType, string][] = [["all", "All"], ...packTypes];

/** Ek character ke itne packs, phir "Show all": 9 characters x 7 packs warna bahut lamba page */
const FIRST = 6;

/** "S2 EP5" → "S2" */
const seasonOf = (p: Pack) => p.season?.replace(/[\s,.:-]*\b(e|ep|eps|episodes?)[\s.:#-]*\d.*$/i, "").trim() || p.season;
/** Ek hi cheez do tarah likhi ho ("S1 EP2", "s1 ep 2") toh filter mein ek hi baar */
const sameSeason = (a: string | undefined, b: string) => !!a && seasonKey(a) === seasonKey(b);

/**
 * Season filter: seasons, aur jis season ke kai episodes hon uske episodes bhi. Pehle sirf season the, toh ek hi season wale
 * title (Harry Potter S1 EP1 + EP2) pe filter dikhta hi nahi tha (client, 29 Dec).
 */
function seasonOptions(packs: Pack[]): [string, string][] {
  const unique = (list: (string | undefined)[]) =>
    [...new Map(list.flatMap((s) => (s ? [[seasonKey(s), s] as const] : []))).values()].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const seasons = unique(packs.map(seasonOf));
  return seasons.flatMap((s): [string, string][] => {
    const inside = unique(packs.filter((p) => sameSeason(seasonOf(p), s)).map((p) => p.season));
    const episodes = inside.filter((e) => !sameSeason(e, s)).map((e): [string, string] => [e, e]);
    // Ek hi season ho toh "S1" = sab, alag option bekaar
    if (episodes.length < 2) return [[s, s]];
    return seasons.length > 1 ? [[s, `${s}, all episodes`], ...episodes] : episodes;
  });
}
/** "1:02:11" → seconds ("—" = 0) */
const lengthOf = (p: Pack) => p.duration.split(":").reduce((n, x) => n * 60 + (Number(x) || 0), 0);
const compare: Record<string, (a: ListPack, b: ListPack) => number> = {
  newest: (a, b) => a.hours - b.hours,
  downloads: (a, b) => b.downloads - a.downloads || a.hours - b.hours,
  season: (a, b) => (a.season ?? "~").localeCompare(b.season ?? "~", undefined, { numeric: true }),
  longest: (a, b) => lengthOf(b) - lengthOf(a),
  largest: (a, b) => b.sizeGb - a.sizeGb,
};

/**
 * Title page ke packs (client, 27 Dec §05): All / ScenePacks / Clip Packs / Intros tabs ginti ke saath, characters ki
 * badi chaukor photo se chunna, aur har character ke neeche packs. Phone pe chhota card, badi screen pe chaude cards ek ke
 * neeche ek (client, 29 Dec: pehle jaise). Card list ki chaudai dekhta hai (container query). Filters URL mein.
 */
export function SourcePacks({ packs, characters, sourceTitle, groupLabel }: { packs: ListPack[]; characters: CharacterHead[]; sourceTitle: string; groupLabel: string }) {
  const { values, set, active, clear } = useUrlState(defaults);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const sheet = useRef<HTMLDialogElement>(null);
  const { data: session } = authClient.useSession();
  const saved = useSavedIds(!!session);

  const seasons = seasonOptions(packs);
  const qualities = [...new Set(packs.map((p) => p.quality))];
  const audios = [...new Set(packs.flatMap((p) => p.audio ?? []))];
  const type = oneOf(values.type, typeTabs.map(([t]) => t), "all");
  const sort = oneOf(values.sort, sortLabels.map(([s]) => s), "newest");
  const character = characters.find((c) => c.slug === values.character) ?? null;
  // Sirf wahi filters jinme sach mein chunne ko kuch hai
  const filters = [
    { key: "season" as const, label: "Season", options: [["all", seasons.some(([s]) => /ep/i.test(s)) ? "All episodes" : "All seasons"], ...seasons] as [string, string][] },
    { key: "quality" as const, label: "Quality", options: [["all", "Any quality"], ...qualities.map((q) => [q, q])] as [string, string][] },
    { key: "audio" as const, label: "Audio", options: [["all", "Sub and dub"], ...audios.map((a) => [a, a === "dub" ? "Dub" : "Sub"])] as [string, string][] },
  ]
    .filter((f) => f.options.length > 2)
    .map((f) => ({ ...f, value: oneOf(values[f.key], f.options.map(([v]) => v), "all") }));

  // Tab ki ginti: baaki saare filters lagne ke baad kitne hain
  const matches = filterText(packs, values.q, (p) => `${p.cast.map((c) => c.name).join(" ")} ${p.title} ${p.season ?? ""} ${p.description} ${p.quality}`)
    .filter((p) => !character || p.cast.some((c) => c.slug === character.slug))
    .filter((p) => filters.every((f) => f.value === "all" || (f.key === "season" ? sameSeason(p.season, f.value) || sameSeason(seasonOf(p), f.value) : p[f.key] === f.value)));
  const countFor = (t: "all" | PackType) => (t === "all" ? matches.length : matches.filter((p) => p.type === t).length);
  const shown = matches.filter((p) => type === "all" || p.type === type).sort(compare[sort]);
  // Kai characters wala pack bina filter ke har character ke neeche dikhta hai. Filter laga ho toh ek hi baar (client, 29 Dec): chune hue
  // character ke neeche, warna apne pehle character ke neeche. Tab "2 packs" = 2 cards.
  const narrowed = !!character || !!values.q.trim() || filters.some((f) => f.value !== "all");
  const groups = (character ? [character] : characters)
    .map((c) => ({ ...c, items: shown.filter((p) => (narrowed && !character ? p.characterSlug === c.slug : p.cast.some((m) => m.slug === c.slug))) }))
    .filter((g) => g.items.length);
  // Popup ka prev / next isi order mein (jaise list mein dikh raha hai)
  const ordered = [...new Set(groups.flatMap((g) => g.items))];
  const sheetCount = filters.filter((f) => f.value !== "all").length + Number(sort !== "newest");

  const preview = previewId ? (packs.find((p) => p.id === previewId) ?? null) : null;
  const previewIndex = preview ? ordered.findIndex((p) => p.id === preview.id) : -1;

  // Link kisi ek pack ka (#p-1177): woh "Show all" ke andar chhupa ho toh kholo, phir wahan le jao
  useEffect(() => {
    const id = /^#p-(\d+)$/.exec(window.location.hash)?.[1];
    const slug = id && packs.find((p) => p.id === id)?.characterSlug;
    if (!slug) return;
    const timer = window.setTimeout(() => {
      setOpen((o) => new Set(o).add(slug));
      window.setTimeout(() => document.getElementById(`p-${id}`)?.scrollIntoView({ block: "center" }), 60);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [packs]);

  return (
    <div>
      {/* -------- Type tabs -------- */}
      <div role="tablist" aria-label="Pack type" className="no-scrollbar -mx-(--gutter) flex gap-6 overflow-x-auto border-b border-white/10 px-(--gutter) sm:mx-0 sm:gap-8 sm:px-0">
        {typeTabs.map(([t, label]) => {
          const n = countFor(t);
          const on = type === t;
          return (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={on}
              disabled={!n && !on}
              onClick={() => set({ type: t })}
              className={cn(
                "relative flex h-12 shrink-0 items-center gap-2 text-[14.5px] font-semibold whitespace-nowrap transition-colors disabled:text-white/30",
                on ? "text-white after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full after:bg-accent-400" : "text-white/60 enabled:hover:text-white",
              )}
            >
              {label}
              <span className={cn("font-mono text-[11.5px] font-medium", on ? "text-accent-300" : "text-white/40")}>{n}</span>
            </button>
          );
        })}
      </div>

      {/* -------- Characters: badi chaukor photo -------- */}
      {characters.length > 1 && (
        <div role="group" aria-label={groupLabel} className="no-scrollbar -mx-(--gutter) mt-5 flex snap-x scroll-px-(--gutter) items-start gap-3 overflow-x-auto px-(--gutter) py-1 sm:mx-0 sm:scroll-px-1 sm:px-1">
          <CharacterCard on={!character} onClick={() => set({ character: "all" })} label={`All ${groupLabel.toLowerCase()}`} count={packs.length} />
          {characters.map((c) => (
            <CharacterCard key={c.name} on={character === c} onClick={() => set({ character: character === c ? "all" : c.slug })} label={c.name} count={c.count} image={c.image} />
          ))}
        </div>
      )}

      {/* -------- Search, filters, sort -------- */}
      <div className="stick-bar @container z-30 mt-5">
        <div className="flex items-center gap-1.5 rounded-2xl border border-white/[0.08] bg-[#0c0d0e] p-1.5 shadow-[0_18px_40px_-26px_rgb(0_0_0/0.9)]">
          <ToolbarSearch value={values.q} onChange={(q) => set({ q })} placeholder={`Search ${sourceTitle} packs…`} className="max-md:h-11" />
          {filters.map((f) => (
            <ToolbarSelect key={f.key} label={f.label} value={f.value} onChange={(v) => set({ [f.key]: v })} options={f.options} className="hidden @min-[640px]:flex" />
          ))}
          <ToolbarSelect label="Sort" value={sort} onChange={(v) => set({ sort: v })} options={sortLabels} className="hidden @min-[640px]:flex" />
          {/* Phone: ek button, filters neeche se sheet mein */}
          <button
            type="button"
            onClick={() => {
              sheet.current?.showModal();
              sheet.current?.focus();
            }}
            className={cn(
              "inline-flex h-11 shrink-0 items-center gap-2 rounded-xl px-3.5 text-[13px] ring-1 transition-colors @min-[640px]:hidden",
              sheetCount ? "bg-accent-400/12 text-white ring-accent-400/50" : "bg-white/[0.04] text-white/80 ring-white/[0.06]",
            )}
          >
            <SlidersHorizontal className="size-4" /> Filters
            {sheetCount > 0 && <span className="grid size-4.5 place-items-center rounded-full bg-accent-400 font-mono text-[10px] font-bold text-on-accent">{sheetCount}</span>}
          </button>
        </div>
      </div>

      <p className="mt-3 flex min-h-6 items-center justify-between gap-3 px-0.5 text-[12.5px] text-white/50" aria-live="polite">
        {shown.length === packs.length ? countOf(packs.length, "pack") : `${shown.length} of ${countOf(packs.length, "pack")}`}
        {active > 0 && (
          <button type="button" onClick={clear} className="-my-2 min-h-10 text-accent-300 hover:text-accent-200">
            Clear filters
          </button>
        )}
      </p>

      {/* -------- Groups -------- */}
      <div className="@container mt-3 space-y-11">
        {groups.map((g) => {
          const all = character || open.has(g.slug) || g.items.length <= FIRST + 1;
          const items = all ? g.items : g.items.slice(0, FIRST);
          return (
            <section key={g.name} id={`c-${g.slug}`} aria-label={`${g.name} packs`} className="scroll-mt-[calc(var(--stick)+72px)]">
              <header className="flex items-center gap-3.5">
                <Portrait name={g.name} image={g.image} sizes="64px" className="size-14 rounded-2xl text-[20px] sm:size-16" />
                <div className="min-w-0">
                  <h2 className="font-display text-[1.25rem] leading-tight font-bold tracking-[-0.02em] text-white sm:text-[1.4rem]">{g.name}</h2>
                  <p className="mt-0.5 text-[12.5px] text-white/50">{countOf(g.items.length, "pack")}</p>
                </div>
              </header>
              <ul className="mt-4 grid grid-cols-1 gap-2.5">
                {items.map((p) => (
                  <PackCard
                    key={p.id}
                    p={p}
                    // Kai characters wala pack har group mein hai, link (#p-12) sirf pehle wale pe
                    anchor={p.characterSlug === g.slug}
                    saved={!!saved?.includes(Number(p.id))}
                    onSave={() => void toggleSaved(Number(p.id), !!session)}
                    onPreview={() => {
                      setPreviewId(p.id);
                      setPreviewOpen(true);
                    }}
                  />
                ))}
              </ul>
              {!all && (
                <button
                  type="button"
                  onClick={() => setOpen(new Set(open).add(g.slug))}
                  className="mt-4 inline-flex h-11 items-center gap-2 rounded-full border border-white/12 px-5 text-[13px] font-medium text-white/85 transition-colors hover:border-accent-400/50 hover:text-white"
                >
                  Show all {g.items.length} {g.name} packs
                </button>
              )}
            </section>
          );
        })}

        {groups.length === 0 && (
          <div className="rounded-3xl border border-dashed border-white/12 px-6 py-14 text-center">
            <p className="font-display text-[20px] font-bold text-white">No packs match these filters</p>
            <p className="mt-1.5 text-[13.5px] text-white/55">Try another filter, or request what you need.</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button type="button" onClick={clear} className="inline-flex h-11 items-center rounded-xl border border-white/12 px-5 text-[13px] text-white/85 hover:border-white/25">
                Clear filters
              </button>
              <Link href={`/request?q=${encodeURIComponent(values.q || sourceTitle)}`} className="inline-flex h-11 items-center rounded-xl bg-accent-400 px-5 text-[13px] font-semibold text-on-accent">
                Request a pack
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* -------- Phone: filter sheet -------- */}
      <dialog
        ref={sheet}
        aria-label="Filters"
        onClick={(e) => e.target === e.currentTarget && sheet.current?.close()}
        tabIndex={-1}
        className="cfs-modal cfs-sheet m-auto w-full max-w-lg rounded-3xl border border-white/10 bg-[#0e0f10] p-0 text-white outline-none max-sm:mb-0 max-sm:max-w-none max-sm:rounded-b-none max-sm:border-b-0"
      >
        <div className="px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-between">
            <p className="font-display text-[1.25rem] font-bold tracking-[-0.02em]">Filters</p>
            <button type="button" onClick={() => sheet.current?.close()} aria-label="Close filters" className="grid size-11 place-items-center rounded-full bg-white/[0.06] text-white/70">
              <X className="size-4" />
            </button>
          </div>
          {[...filters, { key: "sort" as const, label: "Sort by", options: sortLabels, value: sort }].map((f) => (
            <fieldset key={f.key} className="mt-5">
              <legend className="mb-2 text-[13px] font-medium text-white/60">{f.label}</legend>
              <div className="flex flex-wrap gap-2">
                {f.options.map(([v, label]) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={f.value === v}
                    onClick={() => set({ [f.key]: v })}
                    className={cn("h-11 rounded-full px-4 text-[13px] transition-colors", f.value === v ? "bg-accent-400 font-semibold text-on-accent" : "text-white/75 ring-1 ring-white/12")}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>
          ))}
          <div className="mt-7 flex gap-2">
            <button type="button" onClick={clear} className="h-12 rounded-xl border border-white/12 px-5 text-[13.5px] text-white/80">
              Clear
            </button>
            <button type="button" onClick={() => sheet.current?.close()} className="h-12 flex-1 rounded-xl bg-accent-400 text-[14px] font-semibold text-on-accent">
              Show {countOf(shown.length, "pack")}
            </button>
          </div>
        </div>
      </dialog>

      <PreviewDialog
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        pack={preview}
        image={characters.find((c) => c.slug === preview?.characterSlug)?.image ?? null}
        sourceTitle={sourceTitle}
        index={previewIndex}
        total={ordered.length}
        onStep={(d) => {
          const next = ordered[previewIndex + d];
          if (next) setPreviewId(next.id);
        }}
      />
    </div>
  );
}

/* ---------------- Pack card ---------------- */

/** Chaude card ka ek number, neeche uska naam */
function Stat({ value, label, className }: { value: string; label: string; className?: string }) {
  return (
    <span className={cn("hidden w-[4.6rem] shrink-0 @4xl:block", className)}>
      <span className="block truncate text-[13.5px] font-semibold text-white tabular-nums">{value}</span>
      <span className="mt-0.5 block text-[11.5px] text-white/45">{label}</span>
    </span>
  );
}

function PackCard({ p, anchor, saved, onSave, onPreview }: { p: ListPack; anchor: boolean; saved: boolean; onSave: () => void; onPreview: () => void }) {
  const name = rowTitle(p);
  const tag = "rounded-md bg-black/70 px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-white";
  const extra = dots(p.type !== "scenepack" && processingLabel(p, true), p.audio && (p.audio === "dub" ? "Dub" : "Sub"));
  return (
    <li id={anchor ? `p-${p.id}` : undefined} data-tilt className="cfs-anchor group/pk scroll-mt-[calc(var(--stick)+72px)]">
      <div className="cfs-card soft-frame relative grid grid-cols-[132px_minmax(0,1fr)] gap-x-3 gap-y-2 rounded-2xl border border-white/[0.08] bg-[#0c0d0e] p-2 group-hover/pk:border-white/15 group-hover/pk:bg-[#111213] @lg:flex @lg:items-center @lg:gap-4 @lg:p-2.5 @4xl:gap-5">
        <span aria-hidden className="poster-edge" />
        {/* Tasveer = popup (badi tasveer + details), naam = pack ka page. Download sirf apne button se */}
        <button
          type="button"
          onClick={onPreview}
          aria-label={`Quick look: ${name}`}
          suppressHydrationWarning
          className="img-skeleton relative min-h-[74px] overflow-hidden rounded-xl bg-ink-800 @lg:aspect-video @lg:min-h-0 @lg:w-[176px] @lg:shrink-0 @lg:self-center @4xl:w-[196px]"
        >
          <Image src={p.thumb} alt="" fill sizes="(min-width: 640px) 200px, 140px" className="poster-img object-cover" />
          <PlatformBadge pack={p} className="absolute top-1.5 left-1.5" />
          {p.duration !== "—" && <span className={cn(tag, "absolute right-1.5 bottom-1.5")}>{p.duration}</span>}
          <span aria-hidden className="absolute inset-0 hidden place-items-center opacity-0 transition-opacity group-hover/pk:opacity-100 @lg:grid">
            <span className="grid size-9 place-items-center rounded-full bg-accent-400 text-on-accent">
              <Expand className="size-4" />
            </span>
          </span>
        </button>

        {/* Phone: tasveer + naam upar, buttons poori chaudai mein neeche (client, 29 Dec: tasveer ke neeche khaali jagah nahi) */}
        <div className="contents @lg:flex @lg:min-w-0 @lg:flex-1 @lg:items-center @lg:gap-4 @4xl:gap-5">
          <div className="min-w-0 self-center @lg:flex-1">
            <span className={cn("mb-1.5 hidden w-fit rounded-md px-1.5 py-1 text-[11px] leading-none font-medium @lg:block", p.type === "scenepack" ? "bg-accent-400/14 text-accent-300" : "bg-white/[0.09] text-white/85")}>{typeLabel[p.type]}</span>
            <p className="line-clamp-3 text-[14px] leading-snug font-semibold text-white @lg:line-clamp-2 @lg:text-[15.5px]">
              <Link href={`/pack/${p.id}`} title={name} className="transition-colors hover:text-accent-200">
                {name}
              </Link>
            </p>
            <p className="mt-1 text-[12px] leading-snug text-white/65 @lg:text-[12.5px] @4xl:hidden">
              <span className="font-semibold text-accent-300">{p.quality} · </span>
              {dots(p.fps ? `${p.fps} fps` : null, formatGb(p.sizeGb), p.clips ? countOf(p.clips, clipNoun(p)) : null, extra)}
            </p>
            <p className="mt-1 truncate text-[12px] text-white/45 @lg:text-[12.5px]">
              {extra && <span className="hidden text-white/65 @4xl:inline">{extra} · </span>}
              <CreditLink name={p.credit} slug={p.creatorSlug} className="text-white/70" badge={false} /> · {p.ago}
              {p.downloads > 0 && <span className="@4xl:hidden"> · {countOf(p.downloads, "download")}</span>}
            </p>
          </div>

          <Stat value={p.quality} label="Quality" className="[&>span:first-child]:text-accent-300" />
          {/* Clip pack mein clips ki ginti, warna fps. Chaudi jagah na ho toh upar wali line mein */}
          <Stat value={p.clips ? String(p.clips) : p.fps ? String(p.fps) : "—"} label={p.clips ? (p.type === "intro" ? "Intro" : "Clip") + (p.clips === 1 ? "" : "s") : "FPS"} className="@4xl:w-12" />
          <Stat value={formatGb(p.sizeGb)} label="Size" />
          <Stat value={formatCount(p.downloads)} label={p.downloads === 1 ? "Download" : "Downloads"} />

          <div className="col-span-2 flex items-center gap-1.5 @lg:w-[168px] @lg:shrink-0 @lg:flex-wrap">
            <Link
              href={`/download/${p.id}`}
              prefetch={false}
              aria-label={`Download ${name}`}
              className="inline-flex h-10 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl bg-white/[0.08] px-3 text-[13px] font-semibold whitespace-nowrap text-white transition-colors hover:bg-accent-400 hover:text-on-accent @lg:basis-full @lg:bg-accent-400 @lg:text-on-accent @lg:hover:bg-accent-300"
            >
              <Download className="size-4 shrink-0" /> {p.host === "r2" ? "Download" : p.host === "mega" ? "Get on Mega" : "Get on Drive"}
            </Link>
            <button type="button" onClick={onPreview} className={cn("hidden h-10 flex-1 items-center justify-center rounded-xl px-3 text-[12.5px] whitespace-nowrap text-white/85 ring-1 ring-white/12 transition-colors hover:text-white hover:ring-white/30", !hasClipLibrary(p) && "@lg:inline-flex")}>
              Preview
            </button>
            {hasClipLibrary(p) && (
              <Link href={`/pack/${p.id}#clips`} className="inline-flex h-10 items-center justify-center rounded-xl px-3 text-[12.5px] whitespace-nowrap text-white/85 ring-1 ring-white/12 transition-colors hover:text-white hover:ring-white/30 @lg:flex-1">
                Pick {clipNoun(p)}s
              </Link>
            )}
            <button
              type="button"
              aria-pressed={saved}
              aria-label={saved ? `Remove ${name} from saved` : `Save ${name}`}
              onClick={onSave}
              className={cn("grid size-10 shrink-0 place-items-center rounded-xl ring-1 transition-colors", saved ? "bg-accent-400/10 text-accent-300 ring-accent-400/50" : "text-white/65 ring-white/12 hover:text-white hover:ring-white/30")}
            >
              <Heart className={cn("size-4", saved && "fill-current")} />
            </button>
            <QuickEditPack id={Number(p.id)} creatorId={p.creatorId} compact />
          </div>
        </div>
      </div>
    </li>
  );
}

/** Character chunna: 1:1 photo, naam, ginti. Chuna hua = lime border + tick */
function CharacterCard({ on, onClick, label, count, image }: { on: boolean; onClick: () => void; label: string; count: number; image?: string | null }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className="group/ch w-[84px] shrink-0 snap-start text-left sm:w-[96px]">
      <span className={cn("relative block rounded-2xl ring-1 transition-shadow", on ? "ring-2 ring-accent-400" : "ring-white/10 group-hover/ch:ring-white/35")}>
        {image === undefined ? (
          <span className="grid aspect-square place-items-center rounded-2xl bg-white/[0.05] text-white/70">
            <LayoutGrid className="size-7" strokeWidth={1.6} />
          </span>
        ) : (
          <Portrait name={label} image={image} sizes="(min-width: 640px) 192px, 96px" className="aspect-square w-full rounded-2xl text-[26px] ring-0" />
        )}
        {on && (
          <span className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-accent-400 text-on-accent">
            <Check className="size-3" strokeWidth={3.2} />
          </span>
        )}
      </span>
      <span className={cn("mt-2 line-clamp-2 text-[12.5px] leading-tight font-medium", on ? "text-white" : "text-white/75 group-hover/ch:text-white")}>{label}</span>
      <span className="mt-0.5 block text-[11.5px] text-white/45">{countOf(count, "pack")}</span>
    </button>
  );
}
