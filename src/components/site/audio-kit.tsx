"use client";

import type { Folder, KitAudio, KitGroup } from "@/lib/kit-pages";
import { filterText } from "@/lib/text-match";
import { cn, countOf } from "@/lib/utils";
import { AudioCards } from "./audio-card";
import { ClearFilters, EmptyList, ShowMore } from "./empty-list";
import { FolderTile } from "./folder-tile";
import { KitChip, KitToolbar } from "./kit";
import { useSiteData } from "./site-data";
import { ToolbarSearch, ToolbarSelect } from "./toolbar";
import { oneOf, pageOf, useUrlState } from "./use-url-state";

/** Do cards ek line mein (chaudi screen), phone pe ek (client, 27 Dec) */
const twoCols = "mt-5 lg:grid-cols-2";
const PAGE = 24;

type Sort = "trending" | "newest" | "az";
const sortLabels: [Sort, string][] = [
  ["trending", "Most downloaded"],
  ["newest", "Newest"],
  ["az", "A–Z"],
];
const sorter = (sort: Sort) => (a: KitAudio, b: KitAudio) =>
  sort === "trending" ? b.downloads - a.downloads || b.published - a.published : sort === "newest" ? b.published - a.published : a.title.localeCompare(b.title);
const sortOf = (v: string) => oneOf(v, sortLabels.map(([s]) => s), "trending");

/** Ek hi baar har value, naam ke kram mein */
const unique = (list: (string | undefined)[]) => [...new Set(list.filter((v): v is string => !!v))].sort((a, b) => a.localeCompare(b));
const options = (all: string, list: string[]): [string, string][] => [["all", all], ...list.map((v) => [v, v] as [string, string])];
const sel = "flex flex-1 sm:flex-none [&>select]:w-full";
const lit = (on: boolean) => cn(sel, on && "ring-accent-400/50");

/** List khaali: ya toh kit mein abhi kuch nahi, ya filters ki wajah se */
function Nothing({ none, what, query, onClear }: { none: boolean; what: string; query: string; onClear: () => void }) {
  return none ? (
    <EmptyList title={`No ${what} yet`} text="The first ones are on the way. Tell us what you'd use." query="" />
  ) : (
    <EmptyList title={query ? `No ${what} for “${query}”` : `No ${what} match these filters`} text="Try another word, or ask for it." query={query} onClear={onClear} />
  );
}

/* ---------------- /music ---------------- */

const musicDefaults = { q: "", genre: "all", version: "all", sort: "trending", page: "1" };

export function MusicBrowser({ items: music, groups }: { items: KitAudio[]; groups: KitGroup[] }) {
  const { values, set, active, clear } = useUrlState(musicDefaults);
  // Sirf wahi genres jinme kuch hai
  const genres = groups.filter((g) => music.some((m) => m.group === g.id));
  const genre = oneOf(values.genre, genres.map((k) => k.id), "all");
  const versions = unique(music.map((m) => m.version));
  const version = oneOf(values.version, ["Original", ...versions], "all");
  const sort = sortOf(values.sort);
  const limit = PAGE * pageOf(values.page);
  const list = filterText(music, values.q, (m) => `${m.title} ${m.subtitle} ${m.credit} ${m.tags.join(" ")} ${m.version}`)
    .filter((m) => (genre === "all" || m.group === genre) && (version === "all" || (m.version || "Original") === version))
    .sort(sorter(sort));

  return (
    <div>
      <KitToolbar
        search={<ToolbarSearch className="max-sm:basis-full" value={values.q} onChange={(q) => set({ q })} placeholder="Search a song, artist or creator…" />}
        controls={
          <>
            {versions.length > 0 && <ToolbarSelect label="Version" value={version} onChange={(v) => set({ version: v })} options={options("All versions", ["Original", ...versions])} className={lit(version !== "all")} />}
            <ToolbarSelect label="Sort" value={sort} onChange={(v) => set({ sort: v })} options={sortLabels} className={sel} />
          </>
        }
        chips={
          <>
            <KitChip on={genre === "all"} onClick={() => set({ genre: "all" })} label="All genres" count={music.length} />
            {genres.map((k) => (
              <KitChip key={k.id} on={genre === k.id} onClick={() => set({ genre: k.id })} label={k.label} count={music.filter((m) => m.group === k.id).length} />
            ))}
            {active > 0 && <ClearFilters count={active} onClear={clear} />}
          </>
        }
      />
      {list.length > 0 ? (
        <>
          <AudioCards className={twoCols} picks={list.slice(0, limit).map((item) => ({ item, kit: "music" }))} onArtist={(q) => set({ q })} />
          <ShowMore left={list.length - limit} onMore={() => set({ page: String(limit / PAGE + 1) })} />
          <p className="mt-6 text-[12.5px] text-white/50">Credit the artist when you post your edit.</p>
        </>
      ) : (
        <Nothing none={music.length === 0} what="tracks" query={values.q.trim()} onClear={clear} />
      )}
    </div>
  );
}

/* ---------------- /sfx ---------------- */

const sfxDefaults = { q: "", sort: "trending", page: "1" };
const soundText = (s: KitAudio) => `${s.title} ${s.subtitle} ${s.credit}`;

/** Folder ke andar (ya poori SFX mein) dhoondhna + cards */
function SoundList({ items, url, inFolder }: { items: KitAudio[]; inFolder?: boolean; url: ReturnType<typeof useUrlState<keyof typeof sfxDefaults>> }) {
  const { values, set, clear } = url;
  const limit = PAGE * pageOf(values.page);
  const list = filterText(items, values.q, soundText).sort(sorter(sortOf(values.sort)));
  return list.length > 0 ? (
    <>
      <AudioCards noTag={inFolder} className="mt-5 sm:grid-cols-2 xl:grid-cols-3" picks={list.slice(0, limit).map((item) => ({ item, kit: "sfx" }))} />
      <ShowMore left={list.length - limit} onMore={() => set({ page: String(limit / PAGE + 1) })} />
    </>
  ) : (
    <Nothing none={items.length === 0} what="sounds" query={values.q.trim()} onClear={clear} />
  );
}

const SoundToolbar = ({ url, placeholder, sort }: { url: ReturnType<typeof useUrlState<keyof typeof sfxDefaults>>; placeholder: string; sort: boolean }) => (
  <KitToolbar
    search={<ToolbarSearch value={url.values.q} onChange={(q) => url.set({ q })} placeholder={placeholder} />}
    controls={sort && <ToolbarSelect label="Sort" value={sortOf(url.values.sort)} onChange={(v) => url.set({ sort: v })} options={sortLabels} className="flex" />}
  />
);

/** /sfx: pehle rangeen folders; kuch likho toh saare folders ki sounds (client §09: folder aur track cards mix nahi) */
export function SfxHome({ items, folders }: { items: KitAudio[]; folders: Folder[] }) {
  const url = useUrlState(sfxDefaults);
  const searching = url.values.q.trim() !== "";
  return (
    <div>
      <SoundToolbar url={url} placeholder="Search every folder…" sort={searching} />
      {searching ? (
        <SoundList items={items} url={url} />
      ) : (
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          {folders.map((f) => (
            <li key={f.id}>
              <FolderTile f={f} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** /sfx/<folder>: us folder ki sounds */
export function SfxFolder({ items, label }: { items: KitAudio[]; label: string }) {
  const url = useUrlState(sfxDefaults);
  return (
    <div>
      {items.length > 0 && <SoundToolbar url={url} placeholder={`Search in ${label}…`} sort />}
      <SoundList items={items} url={url} inFolder />
    </div>
  );
}

/* ---------------- /voice-lines ---------------- */

const voiceDefaults = { q: "", category: "all", title: "all", character: "all", sort: "newest", page: "1" };

export function VoiceBrowser({ items: lines }: { items: KitAudio[] }) {
  const { values, set, active, clear } = useUrlState(voiceDefaults);
  const { categories } = useSiteData();
  const cats = categories.filter((c) => lines.some((v) => v.source!.category === c.id));
  const category = oneOf(values.category, cats.map((c) => c.id as string), "all");
  const inCategory = lines.filter((v) => category === "all" || v.source!.category === category);
  const titles = unique(inCategory.map((v) => v.source!.title));
  const title = oneOf(values.title, titles, "all");
  // Characters sirf chune hue title ke
  const names = unique(inCategory.filter((v) => title === "all" || v.source!.title === title).map((v) => v.character));
  const character = oneOf(values.character, names, "all");
  const limit = PAGE * pageOf(values.page);
  const list = filterText(inCategory, values.q, (v) => `${v.title} ${v.character ?? ""} ${v.source!.title} ${v.credit}`)
    .filter((v) => (title === "all" || v.source!.title === title) && (character === "all" || v.character === character))
    .sort(sorter(sortOf(values.sort)));

  return (
    <div>
      <KitToolbar
        search={<ToolbarSearch className="max-md:basis-full" value={values.q} onChange={(q) => set({ q })} placeholder="Search a line, character or title…" />}
        controls={
          <>
            {titles.length > 1 && <ToolbarSelect label="Title" value={title} onChange={(v) => set({ title: v, character: "all" })} options={options("All titles", titles)} className={cn(lit(title !== "all"), "sm:max-w-48")} />}
            {names.length > 1 && <ToolbarSelect label="Character" value={character} onChange={(v) => set({ character: v })} options={options("All characters", names)} className={cn(lit(character !== "all"), "sm:max-w-48")} />}
            {lines.length > 0 && <ToolbarSelect label="Sort" value={sortOf(values.sort)} onChange={(v) => set({ sort: v })} options={sortLabels} className={sel} />}
          </>
        }
        chips={
          (cats.length > 1 || active > 0) && (
            <>
              <KitChip on={category === "all"} onClick={() => set({ category: "all", title: "all", character: "all" })} label="Everything" count={lines.length} />
              {cats.map((c) => (
                <KitChip key={c.id} on={category === c.id} onClick={() => set({ category: c.id, title: "all", character: "all" })} label={c.plural} count={lines.filter((v) => v.source!.category === c.id).length} />
              ))}
              {active > 0 && <ClearFilters count={active} onClear={clear} />}
            </>
          )
        }
      />
      {list.length > 0 ? (
        <>
          <p className="mt-4 px-1 text-[12.5px] text-white/50">{countOf(list.length, "line")}, clipped clean with no music under them.</p>
          <AudioCards className={twoCols} picks={list.slice(0, limit).map((item) => ({ item, kit: "voice-line" }))} />
          <ShowMore left={list.length - limit} onMore={() => set({ page: String(limit / PAGE + 1) })} />
        </>
      ) : (
        <Nothing none={lines.length === 0} what="voice lines" query={values.q.trim()} onClear={clear} />
      )}
    </div>
  );
}
