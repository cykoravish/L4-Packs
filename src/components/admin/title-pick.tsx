"use client";

import { useEffect, useState } from "react";
import { findUploadCharacters, findUploadSources } from "@/app/admin/upload/actions";
import type { SourceMatches, UploadCharacter, UploadFor, UploadSource } from "@/lib/pack-rules";
import { AdminLink as Link } from "./admin-link";
import { PickBox, Picked, type PickItem } from "./pick-box";

// Title aur character chunna, pack aur kit dono upload forms ke liye

/** id null = list mein nahi tha, naya naam likha */
export type PickedCharacter = { id: number | null; name: string; image: string | null };

const sourceItem = (s: UploadSource): PickItem => ({
  key: String(s.id),
  title: s.title,
  sub: [s.category, !s.people && s.year, !s.published && "hidden"].filter(Boolean).join(", "),
  image: s.poster,
});

export function SourcePick({ use, value, canAddTitles, onPick }: { use: UploadFor; value: UploadSource | null; canAddTitles: boolean; onPick: (s: UploadSource | null) => void }) {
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
        label="Title"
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
      label="Title"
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
        ) : canAddTitles ? (
          <>
            Not added yet.{" "}
            <Link href="/admin/sources/new" className="text-white underline underline-offset-2">
              Add the title
            </Link>{" "}
            first, this form stays as it is.
          </>
        ) : (
          "Not on L4 yet. Ask the owner to add the title."
        )
      }
      onPick={(key) => onPick(matches?.items.find((s) => String(s.id) === key) ?? null)}
    />
  );
}

/** `optional`: pictures mein character zaroori nahi */
export function CharacterPick({ use, source, owner, value, optional, onPick }: { use: UploadFor; source: UploadSource; owner: boolean; value: PickedCharacter | null; optional?: boolean; onPick: (c: PickedCharacter | null) => void }) {
  const [query, setQuery] = useState("");
  const [all, setAll] = useState<UploadCharacter[] | null>(null);
  const [failed, setFailed] = useState(false);
  // Title abhi chuna hai (ya Change dabaya): seedha likhna shuru. Page pe wapas aane pe character pehle se hota hai
  useEffect(() => {
    let live = true;
    findUploadCharacters(use, source.id)
      .catch(() => null)
      .then((r) => {
        if (!live) return;
        if (r?.ok) setAll(r.value ?? []);
        else setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [use, source.id]);

  const label = source.people ? "Role or moment" : "Character";
  if (value)
    return <Picked label={label} item={{ key: "", title: value.name, image: value.image, sub: value.id === null ? (owner ? "New, added when you publish" : "New, added when it's approved") : undefined }} onChange={() => onPick(null)} />;

  const typed = query.trim().replace(/\s+/g, " ");
  const q = typed.toLowerCase();
  const matches = (all ?? []).filter((c) => c.name.toLowerCase().includes(q));
  const items: PickItem[] = matches.map((c) => ({ key: String(c.id), title: c.name, image: c.image }));
  if (typed.length > 1 && all && !all.some((c) => c.name.toLowerCase() === q)) items.push({ key: "new", title: `Add “${typed}”`, sub: "Not in the list yet", add: true });
  return (
    <PickBox
      label={label}
      placeholder={source.people ? "Search or type a new one" : "Search or type a new name"}
      query={query}
      onQuery={setQuery}
      hint={optional ? "Optional. Leave it empty for pictures of the whole title." : undefined}
      autoFocus={!optional}
      loading={!all && !failed}
      items={items}
      empty={failed ? "The list didn't load. Pick the title again." : "Type a name to add it."}
      onPick={(key) => {
        const c = all?.find((x) => String(x.id) === key);
        onPick(c ?? { id: null, name: typed, image: null });
      }}
    />
  );
}
