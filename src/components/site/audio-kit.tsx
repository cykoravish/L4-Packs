"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { ArrowRight, AudioWaveform, Check, Download, Folder, Info, Music, Play } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { setPlaying, usePlaying } from "@/components/audio/audio-store";
import { agoToHours, getCategory, type CategoryId } from "@/lib/mock-data";
import {
  formatSeconds,
  music,
  musicKinds,
  sfx,
  sfxFolders,
  voiceLines,
  voiceLinesBySource,
  waveform,
  type AudioItem,
  type MusicKind,
  type SfxFolder,
} from "@/lib/mock-resources";
import { cn, formatCount } from "@/lib/utils";
import { KitChip, KitToolbar } from "./kit";
import { ToolbarSearch, ToolbarSelect } from "./toolbar";

/* ---------------- Ek audio row ---------------- */

/**
 * Music / SFX / voice lines ki ek line (source page ki rows jaisi compact): play button (voice lines
 * mein character ki photo), title + details, waveform (lg+), length, Download.
 * Demo: asli audio abhi nahi, Play sirf clip ki length tak waveform bharta hai.
 */
export function AudioLine({ item, icon, order = 0 }: { item: AudioItem; icon?: React.ReactNode; order?: number }) {
  const isPlaying = usePlaying() === item.id;
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!saved) return;
    const t = window.setTimeout(() => setSaved(false), 1800);
    return () => window.clearTimeout(t);
  }, [saved]);

  const toggle = () => setPlaying(isPlaying ? null : item.id);

  return (
    <li
      className={cn(
        "cfs-row cfs-row-in group/row relative grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-x-3 rounded-lg px-1.5 py-1.5 @3xl:grid-cols-[40px_minmax(0,1fr)_220px_44px_auto] @6xl:grid-cols-[40px_minmax(0,1fr)_280px_44px_auto]",
        isPlaying && "bg-accent-400/[0.05]",
      )}
      style={{ ["--i" as string]: Math.min(order, 14) }}
    >
      <button
        type="button"
        onClick={toggle}
        aria-label={`${isPlaying ? "Stop" : "Play"} ${item.title}`}
        className={cn(
          "relative grid size-10 place-items-center overflow-hidden text-white/70 ring-1 transition-colors",
          item.image ? "rounded-lg" : "rounded-full",
          isPlaying ? "bg-accent-400 text-on-accent ring-accent-400" : "bg-white/[0.05] ring-white/[0.08] group-hover/row:text-white",
        )}
      >
        {item.image && <Image src={item.image} alt="" fill sizes="48px" className="object-cover object-top" />}
        <span className={cn("relative grid size-full place-items-center", item.image && (isPlaying ? "bg-black/55" : "bg-black/35"))}>
          {isPlaying ? <Equalizer /> : item.image ? <Play className="ml-0.5 size-3.5 fill-current text-white" /> : (icon ?? <Play className="ml-0.5 size-3.5 fill-current" />)}
        </span>
      </button>

      <div className="min-w-0">
        <p className={cn("truncate text-[13.5px] leading-tight font-semibold", isPlaying ? "text-accent-200" : "text-white")}>{item.title}</p>
        <p className="mt-1 truncate font-mono text-[10.5px] leading-snug whitespace-nowrap text-white/50">
          <span className="text-white/70">{item.subtitle}</span>
          <span className="@3xl:hidden"> · {formatSeconds(item.seconds)}</span> · {item.size}
          <span className="max-sm:hidden"> · ↓ {formatCount(item.downloads)} · {item.ago}</span>
        </p>
      </div>

      <Waveform item={item} playing={isPlaying} onDone={() => setPlaying(null)} />
      <span className="hidden text-right font-mono text-[11px] text-white/55 @3xl:block">{formatSeconds(item.seconds)}</span>

      <button
        type="button"
        onClick={() => setSaved(true)}
        aria-label={`Download ${item.title}`}
        title={saved ? "Demo: downloads go live once files are uploaded" : undefined}
        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white/[0.05] px-2.5 text-[12.5px] font-medium text-white/85 ring-1 ring-white/[0.08] transition-colors hover:bg-accent-400 hover:text-on-accent hover:ring-accent-400 sm:px-3.5"
      >
        {saved ? <Check className="size-4" /> : <Download className="size-4" />}
        <span className="max-sm:hidden">{saved ? "Saved" : "Download"}</span>
      </button>
    </li>
  );
}

/** Play ke time clip ki length tak bars lime se bharti hain (sirf chaudi list mein: @3xl+) */
function Waveform({ item, playing, onDone }: { item: AudioItem; playing: boolean; onDone: () => void }) {
  const bars = waveform(item.id, 56);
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
      <div
        key={playing ? "on" : "off"}
        onAnimationEnd={onDone}
        className={cn("absolute inset-y-0 left-0 overflow-hidden text-accent-300", playing ? "wave-progress" : "w-0")}
        style={{ "--wave-duration": `${item.seconds}s` } as React.CSSProperties}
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

function Empty({ query, onReset }: { query: string; onReset: () => void }) {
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

type Sort = "trending" | "newest" | "az";
const sortLabels: [Sort, string][] = [
  ["trending", "Most downloaded"],
  ["newest", "Newest"],
  ["az", "A–Z"],
];
const sorter = (sort: Sort) => (a: AudioItem, b: AudioItem) =>
  sort === "trending" ? b.downloads - a.downloads : sort === "newest" ? agoToHours(a.ago) - agoToHours(b.ago) : a.title.localeCompare(b.title);

/* ---------------- /music ---------------- */

export function MusicBrowser() {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<"all" | MusicKind>("all");
  const [sort, setSort] = useState<Sort>("trending");
  const q = query.trim().toLowerCase();
  const list = music.filter((m) => (kind === "all" || m.kind === kind) && (!q || `${m.title} ${m.subtitle}`.toLowerCase().includes(q))).sort(sorter(sort));

  return (
    <div>
      <KitToolbar
        search={<ToolbarSearch value={query} onChange={setQuery} placeholder="Search tracks or artists…" />}
        controls={<ToolbarSelect label="Sort" value={sort} onChange={(v) => setSort(v as Sort)} options={sortLabels} className="flex" />}
        chips={
          <>
            <KitChip on={kind === "all"} onClick={() => setKind("all")} label="All genres" count={music.length} />
            {musicKinds.map((k) => (
              <KitChip key={k.id} on={kind === k.id} onClick={() => setKind(k.id)} label={k.label} count={music.filter((m) => m.kind === k.id).length} />
            ))}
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
              <AudioLine key={m.id} item={m} icon={<Music className="size-4" />} order={i} />
            ))}
          </AudioList>
        ) : (
          <Empty query={query.trim()} onReset={() => { setQuery(""); setKind("all"); }} />
        )}
      </div>
    </div>
  );
}

/* ---------------- /sfx ---------------- */

export function SfxBrowser() {
  const [query, setQuery] = useState("");
  const [folder, setFolder] = useState<"all" | SfxFolder>("all");
  const q = query.trim().toLowerCase();
  const groups = sfxFolders
    .filter((f) => folder === "all" || f.id === folder)
    .map((f) => ({ ...f, items: sfx.filter((s) => s.folder === f.id && (!q || s.title.toLowerCase().includes(q))) }))
    .filter((g) => g.items.length > 0);

  return (
    <div>
      <KitToolbar
        search={<ToolbarSearch value={query} onChange={setQuery} placeholder="Search sound effects…" />}
        chips={
          <>
            <KitChip on={folder === "all"} onClick={() => setFolder("all")} label="All folders" count={sfx.length} />
            {sfxFolders.map((f) => (
              <KitChip key={f.id} on={folder === f.id} onClick={() => setFolder(f.id)} label={f.label} count={sfx.filter((s) => s.folder === f.id).length} />
            ))}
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
                <AudioLine key={s.id} item={s} icon={<AudioWaveform className="size-4" />} order={i} />
              ))}
            </AudioList>
          </section>
        ))}
        {groups.length === 0 && <Empty query={query.trim()} onReset={() => { setQuery(""); setFolder("all"); }} />}
      </div>
    </div>
  );
}

/* ---------------- /voice-lines ---------------- */

export function VoiceBrowser() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | CategoryId>("all");
  const q = query.trim().toLowerCase();
  const cats = [...new Set(voiceLines.map((v) => v.category))];
  const list = voiceLines.filter(
    (v) => (category === "all" || v.category === category) && (!q || `${v.title} ${v.character} ${v.sourceSlug.replace(/-/g, " ")}`.toLowerCase().includes(q)),
  );
  const groups = voiceLinesBySource(list);

  return (
    <div>
      <KitToolbar
        search={<ToolbarSearch value={query} onChange={setQuery} placeholder="Search a line, character or title…" />}
        chips={
          <>
            <KitChip on={category === "all"} onClick={() => setCategory("all")} label="Everything" count={voiceLines.length} />
            {cats.map((c) => (
              <KitChip key={c} on={category === c} onClick={() => setCategory(c)} label={getCategory(c).plural} count={voiceLines.filter((v) => v.category === c).length} />
            ))}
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
              href={`/source/${source.slug}`}
              linkLabel="Packs"
            />
            <AudioList>
              {lines.map((v, i) => (
                <AudioLine key={v.id} item={v} order={i} />
              ))}
            </AudioList>
          </section>
        ))}
        {groups.length === 0 && <Empty query={query.trim()} onReset={() => { setQuery(""); setCategory("all"); }} />}
      </div>
    </div>
  );
}
