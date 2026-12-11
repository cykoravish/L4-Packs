"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { Check, ChevronDown, Download, LoaderCircle, Play, Search, SlidersHorizontal, X } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import type { Pack, PackType } from "@/lib/mock-data";
import { hasClipLibrary, processingLabel } from "@/lib/pack-meta";
import { cn, formatCount } from "@/lib/utils";
import { PreviewDialog } from "./preview-dialog";
import { Avatar, cropFor, rowTitle, type CharacterHead, type DownloadState, type ListPack } from "./pack-bits";

export type { CharacterHead, ListPack } from "./pack-bits";

type Sort = "newest" | "downloads" | "season";
const sortLabels: [Sort, string][] = [
  ["newest", "Newest"],
  ["downloads", "Most downloaded"],
  ["season", "By season"],
];
const typeLabels: ["all" | PackType, string][] = [
  ["all", "All"],
  ["scenepack", "Scenepacks"],
  ["clippack", "Clips"],
];

/** "S2 EP5" → "S2" (season filter episodes ko saath rakhta hai) */
const seasonOf = (p: Pack) => p.season?.split(" EP")[0];

/**
 * Concept C source page ki pack list (client, 8 Dec; refine 10 Dec):
 * - ek patla toolbar (desktop: search + type + season + sort; phone: search + "Filters" sheet)
 * - characters ki avatar chips (filter)
 * - har character ki chhoti heading ke neeche ~56px ki compact rows, units ke saath ("60 fps", "3.8 GB")
 *   taaki column heads ki zaroorat na pade. List ek container hai: jagah ho toh details columns
 *   mein, kam ho toh title ke neeche ek line mein (container query, screen size nahi).
 * - Preview ek popup mein (prev / next ke saath), Download abhi demo.
 */
export function SourcePacks({
  packs,
  characters,
  sourceTitle,
  groupLabel,
}: {
  packs: ListPack[];
  characters: CharacterHead[];
  sourceTitle: string;
  groupLabel: string;
}) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState<"all" | PackType>("all");
  const [season, setSeason] = useState("all");
  const [sort, setSort] = useState<Sort>("newest");
  const [character, setCharacter] = useState("all");
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [downloading, setDownloading] = useState<DownloadState>(null);
  const sheet = useRef<HTMLDialogElement>(null);

  const seasons = [...new Set(packs.map(seasonOf).filter(Boolean) as string[])].sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true }),
  );
  const q = query.trim().toLowerCase();
  const filtered = packs
    .filter(
      (p) =>
        (type === "all" || p.type === type) &&
        (season === "all" || seasonOf(p) === season) &&
        (character === "all" || p.character === character) &&
        (!q || `${p.character} ${p.season ?? ""} ${p.description} ${p.quality}`.toLowerCase().includes(q)),
    )
    .sort((a, b) =>
      sort === "downloads"
        ? b.downloads - a.downloads
        : sort === "season"
          ? (a.season ?? "").localeCompare(b.season ?? "", undefined, { numeric: true })
          : a.hours - b.hours,
    );
  const groups = characters
    .map((c) => ({ ...c, items: filtered.filter((p) => p.character === c.name) }))
    .filter((g) => g.items.length);
  // Popup ka prev / next isi order mein chalta hai (jaise list mein dikh raha hai)
  const ordered = groups.flatMap((g) => g.items);
  const active = q !== "" || type !== "all" || season !== "all" || character !== "all";
  const sheetCount = Number(type !== "all") + Number(season !== "all") + Number(sort !== "newest");
  // Filter badalne pe rows dobara stagger ke saath aati hain (search typing pe nahi)
  const listKey = `${type}|${season}|${character}|${sort}`;

  const reset = () => {
    setQuery("");
    setType("all");
    setSeason("all");
    setCharacter("all");
    setSort("newest");
  };
  const openPreview = (id: string) => {
    setPreviewId(id);
    setPreviewOpen(true);
  };
  // Download abhi demo: "Preparing" → "At launch" (R2 uploads Phase D/E mein)
  const download = (id: string) => {
    setDownloading({ id, done: false });
    window.setTimeout(() => setDownloading({ id, done: true }), 900);
    window.setTimeout(() => setDownloading((d) => (d?.id === id ? null : d)), 2800);
  };

  const preview = previewId ? (packs.find((p) => p.id === previewId) ?? null) : null;
  const previewIndex = preview ? ordered.findIndex((p) => p.id === preview.id) : -1;

  return (
    <div>
      {/* -------- Toolbar -------- */}
      <div className="cfs-toolbar @container z-30 -mx-1.5 rounded-2xl border border-white/[0.07] bg-[#0c0d0e]/[0.97] p-1.5 shadow-[0_18px_40px_-26px_rgb(0_0_0/0.9)] backdrop-blur-xl md:sticky md:top-[62px]">
        <div className="flex items-center gap-1.5">
          <label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-xl bg-white/[0.04] px-3 ring-1 ring-white/[0.06] transition-shadow focus-within:ring-accent-400/50">
            <Search className="size-[15px] shrink-0 text-white/45" />
            <span className="sr-only">Search packs</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${sourceTitle} packs…`}
              className="h-full min-w-0 flex-1 bg-transparent text-[13px] text-white outline-none placeholder:text-white/35 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="grid size-6 place-items-center rounded-md text-white/50 hover:text-white">
                <X className="size-3.5" />
              </button>
            )}
          </label>

          {/* Desktop: sab controls isi line mein */}
          <Segmented value={type} onChange={setType} className="hidden @min-[720px]:flex" />
          {seasons.length > 1 && (
            <Select
              label="Season"
              value={season}
              onChange={setSeason}
              options={[["all", "All seasons"], ...seasons.map((s) => [s, s] as [string, string])]}
              className="hidden @min-[720px]:flex"
            />
          )}
          <Select label="Sort" value={sort} onChange={(v) => setSort(v as Sort)} options={sortLabels} className="hidden @min-[720px]:flex" />

          {/* Phone: ek button, baaki filters neeche se sheet mein */}
          <button
            type="button"
            onClick={() => {
              sheet.current?.showModal();
              sheet.current?.focus();
            }}
            className={cn(
              "relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3 text-[12.5px] ring-1 transition-colors @min-[720px]:hidden",
              sheetCount ? "bg-accent-400/12 text-white ring-accent-400/50" : "bg-white/[0.04] text-white/75 ring-white/[0.06]",
            )}
          >
            <SlidersHorizontal className="size-3.5" /> Filters
            {sheetCount > 0 && (
              <span className="grid size-4 place-items-center rounded-full bg-accent-400 font-mono text-[9.5px] font-bold text-on-accent">{sheetCount}</span>
            )}
          </button>
        </div>

        {/* Character chips: tap = sirf uske packs */}
        <div className="cfs-chips no-scrollbar mt-1.5 flex gap-1 overflow-x-auto">
          <CharacterChip on={character === "all"} onClick={() => setCharacter("all")} label={`All ${groupLabel.toLowerCase()}`} count={packs.length} />
          {characters.map((c) => (
            <CharacterChip
              key={c.name}
              on={character === c.name}
              onClick={() => setCharacter(character === c.name ? "all" : c.name)}
              label={c.name}
              count={c.count}
              image={c.image}
            />
          ))}
        </div>
      </div>

      <p className="mt-3 flex h-5 items-center justify-between px-0.5 font-mono text-[10.5px] text-white/40">
        <span>
          {filtered.length} of {packs.length} packs
        </span>
        {active && (
          <button type="button" onClick={reset} className="text-accent-300 hover:text-accent-200">
            Clear filters
          </button>
        )}
      </p>

      {/* -------- Grouped list -------- */}
      <div key={listKey} className="cfs-list @container mt-2 space-y-5">
        {groups.map((g, gi) => {
          // Stagger poori list mein chalta hai (har group pe 0 se nahi), max ~0.4s
          const offset = groups.slice(0, gi).reduce((n, x) => n + x.items.length + 1, 0);
          return (
            <section key={g.name} id={`c-${g.slug}`} aria-label={`${g.name} packs`} className="cfs-group scroll-mt-48">
              <header className="cfs-row-in flex items-center gap-2.5 pb-1.5" style={{ ["--i" as string]: Math.min(offset, 14) }}>
                <Avatar name={g.name} image={g.image} className="size-8 text-[13px]" />
                <h2 className="truncate font-display text-[15.5px] leading-none font-bold tracking-[-0.015em] text-white">{g.name}</h2>
                <span className="shrink-0 font-mono text-[10.5px] text-white/35">
                  {g.items.length} {g.items.length === 1 ? "pack" : "packs"}
                </span>
                <span aria-hidden className="h-px min-w-6 flex-1 bg-gradient-to-r from-white/[0.12] to-transparent" />
              </header>

              <ul className="divide-y divide-white/[0.05]">
                {g.items.map((p, i) => (
                  <PackRow
                    key={p.id}
                    p={p}
                    character={g.name}
                    order={Math.min(offset + i + 1, 14)}
                    dl={downloading?.id === p.id ? downloading : null}
                    onPreview={() => openPreview(p.id)}
                    onDownload={() => download(p.id)}
                  />
                ))}
              </ul>
            </section>
          );
        })}

        {groups.length === 0 && (
          <div className="rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center">
            <p className="font-display text-[18px] font-bold text-white">No packs match these filters</p>
            <p className="mt-1.5 text-[13.5px] text-white/50">Try another filter, or request what you need.</p>
            <div className="mt-5 flex justify-center gap-2">
              <button type="button" onClick={reset} className="inline-flex h-10 items-center rounded-xl border border-white/12 px-5 text-[13px] text-white/85 hover:border-white/25">
                Clear filters
              </button>
              <Link
                href={`/request?q=${encodeURIComponent(query || sourceTitle)}`}
                className="inline-flex h-10 items-center rounded-xl bg-accent-400 px-5 text-[13px] font-semibold text-on-accent"
              >
                Request a pack
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* -------- Phone: filter sheet -------- */}
      <dialog
        ref={sheet}
        onClick={(e) => e.target === e.currentTarget && sheet.current?.close()}
        tabIndex={-1}
        className="cfs-modal cfs-sheet m-auto w-full max-w-lg rounded-3xl border border-white/10 outline-none max-sm:mb-0 max-sm:max-w-none max-sm:rounded-b-none max-sm:border-b-0 bg-[#0e0f10] p-0 text-white"
      >
        <div className="px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <span aria-hidden className="mx-auto block h-1 w-10 rounded-full bg-white/15" />
          <div className="mt-4 flex items-center justify-between">
            <p className="font-display text-[1.15rem] font-bold tracking-[-0.02em]">Filters</p>
            <button type="button" onClick={() => sheet.current?.close()} aria-label="Close filters" className="grid size-8 place-items-center rounded-full bg-white/[0.06] text-white/70">
              <X className="size-4" />
            </button>
          </div>

          <SheetGroup title="Type">
            <Segmented value={type} onChange={setType} className="flex w-full [&>button]:flex-1" />
          </SheetGroup>
          {seasons.length > 1 && (
            <SheetGroup title="Season">
              <div className="flex flex-wrap gap-1.5">
                {["all", ...seasons].map((s) => (
                  <Pill key={s} on={season === s} onClick={() => setSeason(s)}>
                    {s === "all" ? "All seasons" : s}
                  </Pill>
                ))}
              </div>
            </SheetGroup>
          )}
          <SheetGroup title="Sort by">
            <div className="flex flex-wrap gap-1.5">
              {sortLabels.map(([v, l]) => (
                <Pill key={v} on={sort === v} onClick={() => setSort(v)}>
                  {l}
                </Pill>
              ))}
            </div>
          </SheetGroup>

          <div className="mt-6 flex gap-2">
            <button type="button" onClick={reset} className="h-11 rounded-xl border border-white/12 px-5 text-[13.5px] text-white/80">
              Reset
            </button>
            <button type="button" onClick={() => sheet.current?.close()} className="h-11 flex-1 rounded-xl bg-accent-400 text-[13.5px] font-semibold text-on-accent">
              Show {filtered.length} {filtered.length === 1 ? "pack" : "packs"}
            </button>
          </div>
        </div>
      </dialog>

      {/* -------- Preview popup -------- */}
      <PreviewDialog
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        pack={preview}
        image={characters.find((c) => c.name === preview?.character)?.image ?? null}
        sourceTitle={sourceTitle}
        index={previewIndex}
        total={ordered.length}
        onStep={(d) => {
          const next = ordered[previewIndex + d];
          if (next) setPreviewId(next.id);
        }}
        dl={preview && downloading?.id === preview.id ? downloading : null}
        onDownload={() => preview && download(preview.id)}
      />
    </div>
  );
}

/* ---------------- Row ---------------- */

function PackRow({
  p,
  character,
  order,
  dl,
  onPreview,
  onDownload,
}: {
  p: ListPack;
  character: string;
  order: number;
  dl: DownloadState;
  onPreview: () => void;
  onDownload: () => void;
}) {
  const stat = "hidden font-mono text-[11.5px] whitespace-nowrap text-white/70 @3xl:block";
  return (
    <li
      id={`p-${p.id}`}
      className="cfs-row cfs-row-in cfs-cols group/row relative grid scroll-mt-48 items-center gap-x-3 rounded-lg px-1.5 py-1.5"
      style={{ ["--i" as string]: order }}
    >
      {/* Thumbnail: tap = preview popup */}
      <button
        type="button"
        onClick={onPreview}
        aria-label={`Preview ${character} ${rowTitle(p)}`}
        suppressHydrationWarning
        className="img-skeleton relative aspect-video w-full overflow-hidden rounded-md bg-ink-800 ring-1 ring-white/[0.07]"
      >
        <Image
          src={p.thumb}
          alt=""
          fill
          sizes="96px"
          className="scale-[1.35] object-cover transition-transform duration-700 ease-(--ease-out-expo) group-hover/row:scale-[1.45]"
          style={{ objectPosition: cropFor(p.id) }}
        />
        <span className="absolute inset-0 grid place-items-center bg-black/20 transition-colors group-hover/row:bg-black/5">
          <span className="grid size-6 place-items-center rounded-full bg-black/55 text-white ring-1 ring-white/20 transition-[scale,background-color,color] duration-300 group-hover/row:scale-110 group-hover/row:bg-accent-400 group-hover/row:text-on-accent">
            <Play className="ml-px size-2.5 fill-current" />
          </span>
        </span>
        <span className="absolute right-0.5 bottom-0.5 rounded-sm bg-black/70 px-1 font-mono text-[9px] leading-[1.5] text-white/90 @3xl:hidden">{p.duration}</span>
      </button>

      {/* Title + details. Kam jagah pe saari details yahin ek line mein */}
      <div className="min-w-0">
        {/* Title = pack page (poori details, clip library); thumbnail = jaldi wala preview popup */}
        <p className="truncate text-[13.5px] leading-tight font-semibold text-white">
          <Link href={`/pack/${p.id}`} className="underline-offset-2 transition-colors hover:text-accent-200 hover:underline">
            {rowTitle(p)}
          </Link>
        </p>
        {/* Kam jagah: specs ek line mein (columns chaudi list mein dikhte hain) */}
        <p className="mt-1 truncate font-mono text-[10.5px] leading-snug whitespace-nowrap text-white/55 @3xl:hidden">
          <span className="font-semibold text-accent-300">{p.quality}</span>
          {p.clips ? ` · ${p.clips} clips` : ""} · {p.fps} fps · {p.sizeGb} GB · ↓ {formatCount(p.downloads)}
        </p>
        {/* Tags (SUB / DUB, Mega / Drive) yahan, taaki title kabhi na kate */}
        <p className="mt-1 flex min-w-0 items-center gap-1.5 text-[11px] leading-snug whitespace-nowrap text-white/40">
          {/* Clip pack: processing + "pick clips" (alag files). Scenepack pe clip count nahi (client spec) */}
          {p.type === "clippack" && p.processing !== "raw" && <Tag lime>{processingLabel(p, true)}</Tag>}
          {hasClipLibrary(p) && <Tag>Pick clips</Tag>}
          {p.audio && <Tag>{p.audio}</Tag>}
          {p.host !== "r2" && <Tag>{p.host === "mega" ? "MEGA" : "DRIVE"}</Tag>}
          <span className="truncate">
            by <span className="text-white/65">{p.credit}</span>
            {/* Clip count chaudi list mein yahan; patli list mein upar wali meta line mein */}
            {p.clips && <span className="hidden @3xl:inline"> · {p.clips} clips</span>} · {p.ago}
          </span>
        </p>
      </div>

      {/* Columns (jab list chaudi ho) */}
      <span className="hidden @3xl:block">
        <span className="rounded-md bg-accent-400/12 px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-accent-300">{p.quality}</span>
      </span>
      <span className={stat}>{p.fps} fps</span>
      <span className={stat}>{p.duration}</span>
      <span className={stat}>{p.sizeGb} GB</span>
      <span className={stat}>↓ {formatCount(p.downloads)}</span>

      {/* Actions */}
      <div className="flex items-center justify-end gap-1">
        <button
          type="button"
          onClick={onPreview}
          title="Preview"
          className="hidden h-8 items-center gap-1.5 rounded-lg px-2.5 text-[12px] text-white/70 ring-1 ring-white/10 transition-colors hover:text-white hover:ring-white/25 @3xl:inline-flex"
        >
          <Play className="size-3.5" />
          <span className="hidden @4xl:inline">Preview</span>
        </button>
        <button
          type="button"
          onClick={onDownload}
          aria-label={`Download ${character} ${rowTitle(p)}`}
          className={cn(
            "inline-flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-lg px-2 text-[12px] font-semibold transition-colors @xl:h-8 @xl:min-w-[98px] @xl:px-3",
            dl?.done ? "bg-white/[0.08] text-white" : "bg-accent-400 text-on-accent hover:bg-accent-300",
          )}
        >
          {dl ? dl.done ? <Check className="size-3.5" /> : <LoaderCircle className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
          <span className="hidden @xl:inline">{dl ? (dl.done ? "At launch" : "Preparing") : "Download"}</span>
        </button>
      </div>
    </li>
  );
}

/* ---------------- Small parts ---------------- */

function Tag({ lime, children }: { lime?: boolean; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "shrink-0 rounded border px-1 py-px font-mono text-[9px] font-medium tracking-wide uppercase",
        lime ? "border-accent-400/25 text-accent-300/90" : "border-white/10 text-white/55",
      )}
    >
      {children}
    </span>
  );
}

function Segmented({ value, onChange, className }: { value: "all" | PackType; onChange: (v: "all" | PackType) => void; className?: string }) {
  return (
    <div role="radiogroup" aria-label="Pack type" className={cn("h-9 shrink-0 items-center rounded-xl bg-white/[0.04] p-1 ring-1 ring-white/[0.06]", className)}>
      {typeLabels.map(([t, l]) => (
        <button
          key={t}
          type="button"
          role="radio"
          aria-checked={value === t}
          onClick={() => onChange(t)}
          className={cn(
            "h-full rounded-lg px-3 text-[12.5px] transition-[background-color,color]",
            value === t ? "bg-accent-400 font-semibold text-on-accent" : "text-white/60 hover:text-white",
          )}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

function Select({
  label,
  value,
  onChange,
  options,
  className,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
  className?: string;
}) {
  return (
    <label
      className={cn(
        "relative h-9 shrink-0 items-center rounded-xl bg-white/[0.04] ring-1 ring-white/[0.06] transition-shadow focus-within:ring-accent-400/50",
        className,
      )}
    >
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="h-full cursor-pointer appearance-none bg-transparent pr-8 pl-3 text-[12.5px] text-white/80 outline-none">
        {options.map(([v, l]) => (
          <option key={v} value={v} className="bg-[#111213]">
            {l}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 size-3.5 text-white/45" />
    </label>
  );
}

function SheetGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-5">
      <p className="mb-2 font-mono text-[10px] tracking-[0.14em] text-white/40 uppercase">{title}</p>
      {children}
    </div>
  );
}

function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "h-9 rounded-full px-3.5 text-[12.5px] transition-colors",
        on ? "bg-accent-400 font-semibold text-on-accent" : "text-white/70 ring-1 ring-white/10",
      )}
    >
      {children}
    </button>
  );
}

function CharacterChip({
  on,
  onClick,
  label,
  count,
  image,
}: {
  on: boolean;
  onClick: () => void;
  label: string;
  count: number;
  image?: string | null;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "flex h-8 shrink-0 items-center gap-1.5 rounded-full py-1 pr-2.5 text-[12px] whitespace-nowrap transition-[background-color,color,box-shadow] active:scale-[0.97]",
        image !== undefined ? "pl-1" : "pl-3",
        on ? "bg-accent-400/12 text-white ring-1 ring-accent-400/50" : "text-white/60 ring-1 ring-white/[0.06] hover:text-white hover:ring-white/20",
      )}
    >
      {image !== undefined && <Avatar name={label} image={image} className="size-6 text-[11px]" />}
      {label}
      <span className={cn("font-mono text-[10px]", on ? "text-accent-300" : "text-white/35")}>{count}</span>
    </button>
  );
}
