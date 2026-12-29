"use client";

import Image from "next/image";
import { ArrowRight, AudioWaveform, Check, Download, Folder, Info, LoaderCircle, Music, Pause, Play } from "lucide-react";
import { useKitDownload } from "./downloads-client";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { play, useAudio, useProgress, type Track } from "@/components/audio/audio-store";
import type { CategoryId } from "@/lib/catalog";
import type { KitAudio, KitGroup } from "@/lib/kit-pages";
import { filterText } from "@/lib/text-match";
import { cn, formatCount } from "@/lib/utils";
import { KitChip, KitToolbar } from "./kit";
import { useSiteData } from "./site-data";

type AudioItem = KitAudio;
type Kit = Track["kit"];

/** Row → player ka track. Mega / Drive wali file ka src nahi, woh queue mein nahi aati */
const toTrack = (item: AudioItem, kit: Kit): Track | null =>
  item.src ? { id: item.id, title: item.title, subtitle: item.subtitle, src: item.src, image: item.image, kit } : null;
const tracksOf = (items: AudioItem[], kit: Kit) => items.map((i) => toTrack(i, kit)).filter((t): t is Track => t !== null);

const formatSeconds = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Purani files (waveform ke bina): har baar same naqli bars (0.15–1), id se */
function fakeWave(id: string, bars: number) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  let a = h >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Array.from({ length: bars }, (_, i) => Math.min(1, Math.max(0.15, (Math.sin((i / bars) * Math.PI) * 0.45 + 0.35) * (0.55 + r() * 0.9))));
}

/** Waveform ki bars 0–1: asli peaks (upload pe bane) ko `bars` mein, warna naqli */
function waveBars(item: AudioItem, bars: number) {
  const p = item.peaks;
  if (!p?.length) return fakeWave(item.id, bars);
  const max = Math.max(1, ...p);
  return Array.from({ length: bars }, (_, i) => Math.max(0.08, p[Math.min(p.length - 1, Math.floor((i / bars) * p.length))] / max));
}
import { ToolbarSearch, ToolbarSelect } from "./toolbar";
import { ClearFilters } from "./empty-list";
import { oneOf, useUrlState } from "./use-url-state";

/* ---------------- Ek audio row ---------------- */

/**
 * Music / SFX / voice lines ki ek line (source page ki rows jaisi compact): play button (voice lines
 * mein character ki photo), title + details, waveform (lg+), length, Download.
 * Play = asli audio (R2 se, /api/kit/audio). Mega / Drive wali file ka player nahi, sirf download.
 * `queue`: poori dikhti list, usi order mein: neeche ke player ka agla / pichhla (client, 18 Dec).
 */
export function AudioLine({ item, kit, queue, icon, order = 0 }: { item: AudioItem; kit: Kit; queue?: AudioItem[]; icon?: React.ReactNode; order?: number }) {
  const current = useAudio((s) => s.track?.id === item.id);
  const isPlaying = useAudio((s) => s.track?.id === item.id && !s.paused);
  const dl = useKitDownload(item.id);

  const toggle = () => {
    const track = toTrack(item, kit);
    if (track) play(track, tracksOf(queue ?? [item], kit), kit === "music");
  };
  const playable = Boolean(item.src);

  return (
    <li
      className={cn(
        "cfs-row cfs-row-in group/row relative grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-x-3 rounded-lg px-1.5 py-1.5 @3xl:grid-cols-[40px_minmax(0,1fr)_220px_44px_auto] @6xl:grid-cols-[40px_minmax(0,1fr)_280px_44px_auto]",
        current && "bg-accent-400/[0.05]",
      )}
      style={{ ["--i" as string]: Math.min(order, 14) }}
    >
      <button
        type="button"
        onClick={toggle}
        disabled={!playable}
        title={playable ? undefined : "No preview for this one, download it to listen"}
        aria-label={`${isPlaying ? "Pause" : "Play"} ${item.title}`}
        className={cn(
          "relative grid size-10 place-items-center overflow-hidden text-white/70 ring-1 transition-colors",
          item.image ? "rounded-lg" : "rounded-full",
          current ? "bg-accent-400 text-on-accent ring-accent-400" : "bg-white/[0.05] ring-white/[0.08] group-hover/row:text-white",
        )}
      >
        {item.image && <Image src={item.image} alt="" fill sizes="48px" className="object-cover object-top" />}
        <span className={cn("relative grid size-full place-items-center", item.image && (current ? "bg-black/55" : "bg-black/35"))}>
          {isPlaying ? <Equalizer /> : current ? <Pause className="size-3.5 fill-current" /> : item.image ? <Play className="ml-0.5 size-3.5 fill-current text-white" /> : (icon ?? <Play className="ml-0.5 size-3.5 fill-current" />)}
        </span>
      </button>

      <div className="min-w-0">
        <p className={cn("truncate text-[13.5px] leading-tight font-semibold", current ? "text-accent-200" : "text-white")}>{item.title}</p>
        <p className="mt-1 truncate font-mono text-[10.5px] leading-snug whitespace-nowrap text-white/50">
          <span className="text-white/70">{item.subtitle}</span>
          <span className="@3xl:hidden"> · {formatSeconds(item.seconds)}</span> · {item.size}
          <span className="max-sm:hidden"> · ↓ {formatCount(item.downloads)} · {item.ago}</span>
        </p>
      </div>

      <Waveform item={item} playing={current} />
      <span className="hidden text-right font-mono text-[11px] text-white/55 @3xl:block">{formatSeconds(item.seconds)}</span>

      <button
        type="button"
        onClick={dl.run}
        disabled={dl.busy}
        aria-label={`Download ${item.title}`}
        title={dl.error}
        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white/[0.05] px-2.5 text-[12.5px] font-medium text-white/85 ring-1 ring-white/[0.08] transition-colors hover:bg-accent-400 hover:text-on-accent hover:ring-accent-400 sm:px-3.5"
      >
        {dl.busy ? <LoaderCircle className="size-4 animate-spin" /> : dl.done ? <Check className="size-4" /> : <Download className="size-4" />}
        <span className="max-sm:hidden">{dl.error ? "Try again" : dl.done ? "Started" : "Download"}</span>
      </button>
    </li>
  );
}

/** Play ke time clip ki length tak bars lime se bharti hain (sirf chaudi list mein: @3xl+) */
function Waveform({ item, playing }: { item: AudioItem; playing: boolean }) {
  const bars = waveBars(item, 56);
  const progress = useProgress(item.id);
  const shape = (
    <span className="flex h-full w-full items-center justify-between">
      {bars.map((h, i) => (
        <span key={i} className="w-[2px] shrink-0 rounded-full bg-current" style={{ height: `${Math.round(h * 100)}%` }} />
      ))}
    </span>
  );
  return (
    <div aria-hidden className="relative hidden h-7 text-white/[0.14] @3xl:block">
      {shape}
      {/* Lime hissa audio ke asli time ke saath (timeupdate ~4 baar / sec, transition se smooth) */}
      <div
        className={cn("absolute inset-y-0 left-0 overflow-hidden text-accent-300 transition-[width] duration-300 ease-linear", !playing && "w-0")}
        style={playing ? { width: `${progress * 100}%` } : undefined}
      >
        <span className="block h-full w-[220px] @6xl:w-[280px]">{shape}</span>
      </div>
    </div>
  );
}

/** "Now playing": teen uchhalti bars */
function Equalizer() {
  return (
    <span className="flex h-3.5 items-end gap-[3px]">
      {[0, 1, 2].map((i) => (
        <span key={i} className="eq-bar w-[3px] rounded-full bg-current" style={{ animationDelay: `${i * 0.18}s` }} />
      ))}
    </span>
  );
}

/** Rows ka container: halki border, beech mein patli lines. @container: row apni list ki width dekhti hai */
export function AudioList({ children }: { children: React.ReactNode }) {
  return <ul className="@container divide-y divide-white/[0.05] rounded-2xl border border-white/[0.07] bg-white/[0.015] p-1.5">{children}</ul>;
}

function GroupHead({ icon, title, meta, href, linkLabel }: { icon: React.ReactNode; title: string; meta: string; href?: string; linkLabel?: string }) {
  return (
    <header className="mb-3 flex items-center gap-2.5">
      {icon}
      <h2 className="truncate font-display text-[15.5px] leading-none font-bold tracking-[-0.015em] text-white">{title}</h2>
      <span className="shrink-0 font-mono text-[10.5px] text-white/35">{meta}</span>
      <span aria-hidden className="h-px min-w-6 flex-1 bg-gradient-to-r from-white/[0.12] to-transparent" />
      {href && (
        <Link href={href} className="inline-flex shrink-0 items-center gap-1 text-[12.5px] text-white/55 hover:text-accent-300">
          {linkLabel} <ArrowRight className="size-3.5" />
        </Link>
      )}
    </header>
  );
}

// none = kit me abhi ek bhi file nahi (filter ka masla nahi), to "clear filters" ka matlab nahi
function Empty({ query, onReset, none }: { query: string; onReset: () => void; none?: boolean }) {
  if (none)
    return (
      <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center">
        <p className="font-display text-[18px] font-bold text-white">Nothing here yet</p>
        <p className="mt-1.5 text-[13.5px] text-white/50">New files drop here soon.</p>
      </div>
    );
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center">
      <p className="font-display text-[18px] font-bold text-white">{query ? `Nothing for “${query}”` : "Nothing here yet"}</p>
      <p className="mt-1.5 text-[13.5px] text-white/50">Try another word or filter.</p>
      <button type="button" onClick={onReset} className="mt-5 inline-flex h-9 items-center rounded-xl border border-white/12 px-4 text-[13px] text-white/80 hover:border-white/25 hover:text-white">
        Clear filters
      </button>
    </div>
  );
}

const musicDefaults = { q: "", genre: "all", sort: "trending" };
const sfxDefaults = { q: "", folder: "all" };
const voiceDefaults = { q: "", category: "all" };

type Sort = "trending" | "newest" | "az";
const sortLabels: [Sort, string][] = [
  ["trending", "Most downloaded"],
  ["newest", "Newest"],
  ["az", "A–Z"],
];
const sorter = (sort: Sort) => (a: AudioItem, b: AudioItem) =>
  sort === "trending" ? b.downloads - a.downloads : sort === "newest" ? b.published - a.published : a.title.localeCompare(b.title);

/** Sirf wahi groups jinme kuch hai */
const usedGroups = (groups: KitGroup[], items: AudioItem[]) => groups.filter((g) => items.some((i) => i.group === g.id));

/* ---------------- /music ---------------- */

export function MusicBrowser({ items: music, groups }: { items: AudioItem[]; groups: KitGroup[] }) {
  const { values, set, active, clear } = useUrlState(musicDefaults);
  const musicKinds = usedGroups(groups, music);
  const kind = oneOf(values.genre, musicKinds.map((k) => k.id), "all");
  const sort = oneOf(values.sort, sortLabels.map(([s]) => s), "trending");
  const list = filterText(music, values.q, (m) => `${m.title} ${m.subtitle}`).filter((m) => kind === "all" || m.group === kind).sort(sorter(sort));

  return (
    <div>
      <KitToolbar
        search={<ToolbarSearch value={values.q} onChange={(q) => set({ q })} placeholder="Search tracks or artists…" />}
        controls={<ToolbarSelect label="Sort" value={sort} onChange={(v) => set({ sort: v })} options={sortLabels} className="flex" />}
        chips={
          <>
            <KitChip on={kind === "all"} onClick={() => set({ genre: "all" })} label="All genres" count={music.length} />
            {musicKinds.map((k) => (
              <KitChip key={k.id} on={kind === k.id} onClick={() => set({ genre: k.id })} label={k.label} count={music.filter((m) => m.group === k.id).length} />
            ))}
            {active > 0 && <ClearFilters count={active} onClear={clear} />}
          </>
        }
      />
      <p className="mt-4 flex items-center gap-2 px-1 text-[12.5px] text-white/50">
        <Info className="size-3.5 shrink-0 text-accent-300" /> Credit the artists in your edits.
      </p>
      <div className="mt-3">
        {list.length > 0 ? (
          <AudioList>
            {list.map((m, i) => (
              <AudioLine key={m.id} item={m} kit="music" queue={list} icon={<Music className="size-4" />} order={i} />
            ))}
          </AudioList>
        ) : (
          <Empty none={music.length === 0} query={values.q.trim()} onReset={clear} />
        )}
      </div>
    </div>
  );
}

/* ---------------- /sfx ---------------- */

export function SfxBrowser({ items: sfx, groups: allFolders }: { items: AudioItem[]; groups: KitGroup[] }) {
  const { values, set, active, clear } = useUrlState(sfxDefaults);
  const sfxFolders = usedGroups(allFolders, sfx);
  const folder = oneOf(values.folder, sfxFolders.map((f) => f.id), "all");
  // Folder ka naam bhi chale ("whoosh" likho toh us folder ki saari sounds)
  const found = filterText(sfx, values.q, (s) => `${s.title} ${s.subtitle}`);
  const groups = sfxFolders
    .filter((f) => folder === "all" || f.id === folder)
    .map((f) => ({ ...f, items: found.filter((s) => s.group === f.id) }))
    .filter((g) => g.items.length > 0);
  const queue = groups.flatMap((g) => g.items);

  return (
    <div>
      <KitToolbar
        search={<ToolbarSearch value={values.q} onChange={(q) => set({ q })} placeholder="Search sound effects…" />}
        chips={
          <>
            <KitChip on={folder === "all"} onClick={() => set({ folder: "all" })} label="All folders" count={sfx.length} />
            {sfxFolders.map((f) => (
              <KitChip key={f.id} on={folder === f.id} onClick={() => set({ folder: f.id })} label={f.label} count={sfx.filter((s) => s.group === f.id).length} />
            ))}
            {active > 0 && <ClearFilters count={active} onClear={clear} />}
          </>
        }
      />
      <div className="mt-7 space-y-8">
        {groups.map((g) => (
          <section key={g.id} aria-label={g.label}>
            <GroupHead
              icon={<span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-400/10 text-accent-300"><Folder className="size-4" /></span>}
              title={g.label}
              meta={`${g.items.length} ${g.items.length === 1 ? "sound" : "sounds"}`}
            />
            <AudioList>
              {g.items.map((s, i) => (
                <AudioLine key={s.id} item={s} kit="sfx" queue={queue} icon={<AudioWaveform className="size-4" />} order={i} />
              ))}
            </AudioList>
          </section>
        ))}
        {groups.length === 0 && <Empty none={sfx.length === 0} query={values.q.trim()} onReset={clear} />}
      </div>
    </div>
  );
}

/* ---------------- /voice-lines ---------------- */

export function VoiceBrowser({ items: voiceLines }: { items: AudioItem[] }) {
  const { values, set, active, clear } = useUrlState(voiceDefaults);
  const { categories } = useSiteData();
  const categoryOf = (v: AudioItem) => v.source!.category;
  const cats = [...new Set(voiceLines.map(categoryOf))];
  const category = oneOf(values.category, cats, "all" as CategoryId | "all");
  const list = filterText(voiceLines, values.q, (v) => `${v.title} ${v.character ?? ""} ${v.source!.title}`).filter((v) => category === "all" || categoryOf(v) === category);
  // Title ke hisaab se groups, jis order mein pehli baar aaye
  const groups = [...new Set(list.map((v) => v.source!.slug))].map((slug) => {
    const lines = list.filter((v) => v.source!.slug === slug);
    return { source: lines[0].source!, lines };
  });
  const queue = groups.flatMap((g) => g.lines);

  return (
    <div>
      <KitToolbar
        search={<ToolbarSearch value={values.q} onChange={(q) => set({ q })} placeholder="Search a line, character or title…" />}
        chips={
          <>
            <KitChip on={category === "all"} onClick={() => set({ category: "all" })} label="Everything" count={voiceLines.length} />
            {cats.map((c) => (
              <KitChip key={c} on={category === c} onClick={() => set({ category: c })} label={categories.find((k) => k.id === c)?.plural ?? c} count={voiceLines.filter((v) => categoryOf(v) === c).length} />
            ))}
            {active > 0 && <ClearFilters count={active} onClear={clear} />}
          </>
        }
      />
      <div className="mt-7 space-y-8">
        {groups.map(({ source, lines }) => (
          <section key={source.slug} aria-label={source.title}>
            <GroupHead
              icon={
                <span suppressHydrationWarning className="img-skeleton relative aspect-[2/3] w-7 shrink-0 overflow-hidden rounded-md bg-ink-800 ring-1 ring-white/10">
                  <Image src={source.poster} alt="" fill sizes="48px" className="object-cover" />
                </span>
              }
              title={source.title}
              meta={`${lines.length} ${lines.length === 1 ? "line" : "lines"}`}
              href={source.listed ? `/source/${source.slug}` : undefined}
              linkLabel="Packs"
            />
            <AudioList>
              {lines.map((v, i) => (
                <AudioLine key={v.id} item={v} kit="voice-line" queue={queue} order={i} />
              ))}
            </AudioList>
          </section>
        ))}
        {groups.length === 0 && <Empty none={voiceLines.length === 0} query={values.q.trim()} onReset={clear} />}
      </div>
    </div>
  );
}
