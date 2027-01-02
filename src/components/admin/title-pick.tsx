"use client";

import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { findCast, findUploadCharacters, findUploadSources } from "@/app/admin/upload/actions";
import { MAX_EXTRAS, type SourceMatches, type UploadCharacter, type UploadFor, type UploadSource } from "@/lib/pack-rules";
import { aniListCharacters, searchAniList } from "@/lib/anilist";
import { sameCharacter, sameName, similarCharacter } from "@/lib/character-match";
import { savedImage, storeImage, type PickedImage } from "@/lib/image-tools";
import { findSameTitle, providerName, type FoundCharacter } from "@/lib/source-info";
import { matchRank, parseQuery } from "@/lib/text-match";
import { AdminLink as Link } from "./admin-link";
import { ImageField } from "./image-field";
import { PickBox, Picked, type PickItem } from "./pick-box";

// Title aur character chunna, pack aur kit dono upload forms ke liye

/** id null = list mein nahi tha, naya naam likha. `photo`: sirf naye ki, abhi chuni hui (save pe upload hoti hai) */
export type PickedCharacter = { id: number | null; name: string; image: string | null; photo?: PickedImage };

const photoOf = (c: PickedCharacter): PickedImage => (c.photo === undefined ? savedImage(c.image) : c.photo);
/** Naye character ki photo upload karke uska link. Maujooda character ki photo yahan se nahi badalti. */
export const storeNewPhoto = (c: PickedCharacter | null) => (c && c.id === null ? storeImage(photoOf(c)) : Promise.resolve(null));

/** "Add another character" ke naye naam: TMDB / AniList wali photo apne aap. Photo na mile toh bina photo ke, upload na ruke */
export async function storeExtras(list: PickedCharacter[]): Promise<PickedCharacter[]> {
  if (!list.some((c) => c.id === null && c.photo)) return list;
  return Promise.all(
    list.map(async (c) => {
      if (c.id !== null || !c.photo) return c;
      const image = await storeImage(c.photo).catch(() => null);
      return { id: null, name: c.name, image };
    }),
  );
}

const sourceItem = (s: UploadSource): PickItem => ({
  key: String(s.id),
  title: s.title,
  sub: [s.category, !s.people && s.year, s.pending ? "waiting for approval" : !s.published && "hidden"].filter(Boolean).join(", "),
  image: s.poster,
});

/** `optional`: pictures mein title zaroori nahi (client, 18 Dec: render, texture…) */
export function SourcePick({ use, value, optional, onPick }: { use: UploadFor; value: UploadSource | null; optional?: boolean; onPick: (s: UploadSource | null) => void }) {
  const label = optional ? "Title (optional)" : "Title";
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{ query: string; matches: SourceMatches; failed?: boolean } | null>(null);
  const [changing, setChanging] = useState(false);
  useEffect(() => {
    if (value) return;
    let live = true;
    const timer = setTimeout(async () => {
      const r = await findUploadSources(use, query).catch(() => null);
      if (live) setFound({ query, matches: (r?.ok && r.value) || { items: [], blocked: null }, failed: !r?.ok });
    }, query ? 250 : 0);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [use, query, value]);

  if (value)
    return (
      <Picked
        label={label}
        item={sourceItem(value)}
        onChange={() => {
          setChanging(true);
          onPick(null);
        }}
      />
    );
  const matches = found?.matches;
  return (
    <PickBox
      label={label}
      placeholder="Search a movie, series, anime, game…"
      query={query}
      onQuery={setQuery}
      autoFocus={changing}
      loading={found?.query !== query}
      items={(matches?.items ?? []).map(sourceItem)}
      empty={
        found?.failed ? (
          "The search didn't work. Type again."
        ) : matches?.blocked ? (
          `${matches.blocked.title} is in ${matches.blocked.category}. You don't have permission to upload there.`
        ) : (
          <>
            Not added yet.{" "}
            <Link href="/admin/sources/new" className="text-white underline underline-offset-2">
              Add the title
            </Link>{" "}
            first, this form stays as it is.
          </>
        )
      }
      onPick={(key) => onPick(matches?.items.find((s) => String(s.id) === key) ?? null)}
    />
  );
}

/** Bulk form ki har row ka apna picker hota hai: ek hi title ki list 30 second tak yaad */
const lists = new Map<string, { at: number; list: ReturnType<typeof findUploadCharacters> }>();
function characterList(use: UploadFor, id: number) {
  const key = `${use}:${id}`, old = lists.get(key);
  if (old && Date.now() - old.at < 30_000) return old.list;
  const list = findUploadCharacters(use, id);
  lists.set(key, { at: Date.now(), list });
  list.then((r) => !r.ok && lists.delete(key), () => lists.delete(key));
  return list;
}

type Cast = { from: "tmdb" | "anilist"; items: FoundCharacter[]; failed: boolean };
/** Title ke characters TMDB (movies, series) ya AniList (anime, manga) se. null = is title ke liye list nahi hoti */
const casts = new Map<string, { at: number; cast: Promise<Cast | null> }>();
function castList(use: UploadFor, id: number) {
  const key = `${use}:${id}`, old = casts.get(key);
  if (old && Date.now() - old.at < 600_000) return old.cast;
  const cast = (async (): Promise<Cast | null> => {
    const r = await findCast(use, id);
    if (!r.ok) return { from: "tmdb", items: [], failed: true };
    const c = r.value;
    if (!c || c.from === "tmdb") return c ?? null;
    let ref = c.ref;
    if (!ref) {
      // Purane titles mein AniList ki id nahi: naam aur saal se dhoondo
      const found = await searchAniList(c.title, c.kind);
      if (!found.ok) return { from: "anilist", items: [], failed: true };
      ref = findSameTitle(found.items, c.title, c.year)?.ref ?? null;
    }
    if (!ref) return null;
    const list = await aniListCharacters(ref);
    return { from: "anilist", items: list.ok ? list.items : [], failed: !list.ok };
  })();
  casts.set(key, { at: Date.now(), cast });
  cast.then((c) => c?.failed && casts.delete(key), () => casts.delete(key));
  return cast;
}

/** Usi video ke baaki characters (client, 29 Dec): ek pack sab ke packs mein dikhta hai, dobara upload nahi */
export function MoreCharacters({ source, owner, main, value, onChange }: { source: UploadSource; owner: boolean; main: PickedCharacter; value: PickedCharacter[]; onChange: (list: PickedCharacter[]) => void }) {
  const [adding, setAdding] = useState(false);
  const what = source.people ? "role or moment" : "character";
  return (
    <div className="mt-2.5 min-w-0">
      {value.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-1.5" aria-label="Also in this pack">
          {value.map((c) => (
            <li key={c.name} className="flex min-w-0 items-center gap-1 rounded-full bg-white/[0.07] py-1 pr-1 pl-3 text-[12.5px] text-white/90">
              <span className="truncate">{c.name}</span>
              <button type="button" aria-label={`Remove ${c.name}`} onClick={() => onChange(value.filter((x) => x !== c))} className="grid size-7 shrink-0 place-items-center rounded-full text-white/60 hover:bg-white/10 hover:text-white">
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {adding ? (
        <>
          <CharacterPick
            use="pack"
            source={source}
            owner={owner}
            value={null}
            onPick={(c) => {
              setAdding(false);
              const same = (x: PickedCharacter) => c !== null && sameCharacter(x.name, c.name);
              if (c && !same(main) && !value.some(same)) onChange([...value, c]);
            }}
          />
          <button type="button" onClick={() => setAdding(false)} className="mt-1.5 min-h-9 text-[12.5px] text-white/60 underline underline-offset-2 hover:text-white">
            Cancel
          </button>
        </>
      ) : (
        value.length < MAX_EXTRAS && (
          <button type="button" onClick={() => setAdding(true)} className="inline-flex min-h-9 items-center gap-1.5 text-[12.5px] text-white/70 hover:text-white">
            <Plus className="size-3.5" /> Add another {what}
          </button>
        )
      )}
    </div>
  );
}

/** `optional`: pictures mein character zaroori nahi */
export function CharacterPick({ use, source, owner, value, optional, onPick }: { use: UploadFor; source: UploadSource; owner: boolean; value: PickedCharacter | null; optional?: boolean; onPick: (c: PickedCharacter | null) => void }) {
  const [query, setQuery] = useState("");
  const [all, setAll] = useState<UploadCharacter[] | null>(null);
  const [failed, setFailed] = useState(false);
  // undefined = abhi aa raha hai. Iska intezaar nahi: apni list aur haath se likhna turant chalte hain
  const [cast, setCast] = useState<Cast | null | undefined>(undefined);
  // Title abhi chuna hai (ya Change dabaya): seedha likhna shuru. Page pe wapas aane pe character pehle se hota hai
  useEffect(() => {
    let live = true;
    characterList(use, source.id)
      .catch(() => null)
      .then((r) => {
        if (!live) return;
        if (r?.ok) setAll(r.value ?? []);
        else setFailed(true);
      });
    castList(use, source.id)
      .catch((): Cast => ({ from: "tmdb", items: [], failed: true }))
      .then((c) => live && setCast(c));
    return () => {
      live = false;
    };
  }, [use, source.id]);

  const label = source.people ? "Role or moment" : "Character";
  if (value)
    return (
      <div className="min-w-0">
        <Picked
          label={label}
          item={{ key: "", title: value.name, image: value.id === null ? null : value.image, sub: value.id === null ? (owner ? "New, added when you publish" : "New, added when it's approved") : undefined }}
          onChange={() => onPick(null)}
        />
        {value.id === null && (
          <div className="mt-3 w-[124px]">
            <ImageField label="Photo" hint="Optional" value={photoOf(value)} onChange={(photo) => onPick({ ...value, photo })} frame="aspect-[3/4] w-full" sizes="124px" />
          </div>
        )}
      </div>
    );

  const typed = query.trim().replace(/\s+/g, " ");
  const q = parseQuery(typed);
  const fits = (c: { name: string }) => !q || matchRank(c.name, q, false) !== null;
  const provider = cast ? providerName[cast.from] : "";
  // Jo pehle se hai woh bahar wali list mein nahi: ek character do baar na bane
  const more = all && cast ? cast.items.filter((c) => !all.some((x) => sameCharacter(x.name, c.name))) : [];
  const items: PickItem[] = (all ?? []).filter(fits).map((c) => ({ key: String(c.id), title: c.name, image: c.image, group: more.length ? "Already on L4" : undefined }));
  const wanted = more.filter(fits);
  for (const c of wanted) {
    const like = similarCharacter(c.name, all ?? []);
    items.push({ key: `cast:${more.indexOf(c)}`, title: c.name, image: c.image, sub: like && `Maybe the same as “${like.name}”`, group: `From ${provider}` });
  }
  if (typed.length > 1 && all && ![...all, ...more].some((c) => sameName(c.name, typed))) items.push({ key: "new", title: `Add “${typed}”`, sub: wanted.length ? "None of these? Add this name" : "Not in the list yet", add: true, group: more.length ? "Something else" : undefined });
  const help = failed
    ? null
    : !all || cast === undefined
      ? "Loading more characters. You can already type a name."
      : cast?.failed
        ? `${provider} didn't answer. Type the name to add it by hand.`
        : more.length
          ? `${more.length} more from ${provider} with photo. Not there? Type the name to add it.`
          : "Not in the list? Type the name to add it.";
  return (
    <PickBox
      label={label}
      placeholder={source.people ? "Search or type a new one" : "Search or type a new name"}
      query={query}
      onQuery={setQuery}
      hint={[optional && use === "picture" && "Optional. Leave it empty for pictures of the whole title.", !source.people && help].filter(Boolean).join(" ") || undefined}
      autoFocus={!optional}
      loading={!all && !failed}
      items={items}
      empty={failed ? "The list didn't load. Pick the title again." : "Type a name to add it."}
      onPick={(key) => {
        if (key.startsWith("cast:")) {
          const c = more[Number(key.slice(5))];
          return onPick({ id: null, name: c.name.slice(0, 80), image: null, photo: c.image ? { kind: "remote", url: c.image } : null });
        }
        const c = all?.find((x) => String(x.id) === key);
        onPick(c ?? { id: null, name: typed, image: null });
      }}
    />
  );
}
