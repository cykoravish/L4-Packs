"use client";

import { useState } from "react";
import { LoaderCircle, Plus, X } from "lucide-react";
import { findFacts, listMissingFacts, saveFacts } from "@/app/admin/sources/actions";
import { Field, input } from "@/components/site/form-bits";
import { aniListFacts, searchAniList } from "@/lib/anilist";
import { findTitles } from "@/app/admin/sources/actions";
import { MAX_GENRES, MAX_PEOPLE, personRoles, providerName, refProvider, sameTitle, type PersonRole, type TitleFacts, type TitlePerson } from "@/lib/source-info";
import { cn } from "@/lib/utils";
import { Panel } from "./admin-bits";
import { smallButton } from "./character-panel";

const field = cn(input, "text-[16px] sm:text-[14px]");

/** Jude hue title ke genres + cast. Mile nahi toh wajah ke saath error */
export async function loadFacts(ref: string): Promise<TitleFacts> {
  if (ref.startsWith("anilist:")) {
    const f = await aniListFacts(ref);
    if (!f) throw new Error("AniList didn't answer. Wait a minute and try again.");
    return f;
  }
  const r = await findFacts(ref);
  if (!r.ok) throw new Error(r.message);
  return r.items[0] ?? { genres: [], people: [] };
}

type Row = TitlePerson & { id: string };
export const factRows = (people: TitlePerson[]): Row[] => people.map((p) => ({ ...p, id: crypto.randomUUID() }));

/** Title form ka hissa: genres (comma se), aur kaun kaun hai. Import ke baad har cheez haath se badal sakte ho */
export function FactsPanel({ sourceRef, genres, people, loading, error, onGenres, onPeople, onLoad }: { sourceRef: string | null; genres: string; people: Row[]; loading: boolean; error: string | null; onGenres: (v: string) => void; onPeople: (v: Row[]) => void; onLoad: () => void }) {
  const provider = refProvider(sourceRef);
  const change = (id: string, next: Partial<Row>) => onPeople(people.map((p) => (p.id === id ? { ...p, ...next } : p)));
  return (
    <Panel
      title="Genres, cast and crew"
      action={
        provider &&
        !sourceRef!.startsWith("tmdb:person") && (
          <button type="button" onClick={onLoad} disabled={loading} className={smallButton}>
            {loading && <LoaderCircle className="size-4 animate-spin" />} Fill from {providerName[provider]}
          </button>
        )
      }
    >
      {error && (
        <p role="alert" className="mb-3 text-[13px] text-amber-200">
          {error}
        </p>
      )}
      <Field label="Genres" hint={`Separate them with commas, up to ${MAX_GENRES}.`}>
        <input value={genres} onChange={(e) => onGenres(e.target.value)} maxLength={300} placeholder="Action, Drama" className={field} />
      </Field>
      {people.length > 0 && (
        <ul className="mt-4 space-y-2">
          {people.map((p) => (
            <li key={p.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_40px] gap-2 lg:grid-cols-[minmax(0,1.3fr)_140px_minmax(0,1fr)_40px]">
              <input
                aria-label="Name"
                value={p.name}
                // Naam badla = koi aur insaan: provider ki id hata do, warna purane wale ke page pe judta
                onChange={(e) => change(p.id, { name: e.target.value, ref: null, image: null })}
                maxLength={80}
                placeholder="Name"
                className={cn(field, "h-10 max-lg:col-span-2")}
              />
              <button type="button" onClick={() => onPeople(people.filter((x) => x.id !== p.id))} aria-label={`Remove ${p.name || "this person"}`} className="grid size-10 place-items-center rounded-lg text-white/50 hover:bg-white/[0.06] hover:text-white lg:order-last">
                <X className="size-4" />
              </button>
              <select aria-label={`What ${p.name || "this person"} did`} value={p.role} onChange={(e) => change(p.id, { role: e.target.value as PersonRole })} className={cn(field, "h-10")}>
                {Object.entries(personRoles).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
              {p.role === "cast" || p.role === "voice" ? (
                <input aria-label={`Character ${p.name || "they"} played`} value={p.character} onChange={(e) => change(p.id, { character: e.target.value })} maxLength={80} placeholder="Character" className={cn(field, "h-10")} />
              ) : (
                <span />
              )}
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        disabled={people.length >= MAX_PEOPLE}
        onClick={() => onPeople([...people, { id: crypto.randomUUID(), ref: null, name: "", role: "cast", character: "", image: null }])}
        className="mt-3 inline-flex h-10 items-center gap-1.5 text-[13px] text-white/65 hover:text-white disabled:opacity-40"
      >
        <Plus className="size-4" /> Add a person or studio
      </button>
    </Panel>
  );
}

type Missing = { slug: string; title: string; year: number | null; categoryId: string; ref: string | null };

/** Jo title kisi se juda nahi: naam (aur saal) poora milna chahiye, warna chhod do. Galat cast se khaali behtar */
async function findRef(t: Missing) {
  const r =
    t.categoryId === "anime" || t.categoryId === "manga"
      ? await searchAniList(t.title, t.categoryId)
      : await findTitles(t.title, t.categoryId === "game" ? "game" : t.categoryId === "movie" ? "movie" : "tv");
  if (!r.ok) throw new Error(r.message);
  const same = r.items.filter((i) => sameTitle(i.title, t.title) && (!t.year || !i.year || Math.abs(i.year - t.year) <= 1));
  return same.length && (same.length === 1 || t.year) ? same[0].ref : null;
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Purane titles ke genres + cast ek saath (ek baar ka kaam). Page khula rehna chahiye; ruk jaaye toh dobara dabao, wahin se chalta hai */
export function FillMissing() {
  const [state, setState] = useState<{ done: number; total: number; title: string } | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [skipped, setSkipped] = useState<Missing[]>([]);

  async function run() {
    setResult(null);
    setSkipped([]);
    setState({ done: 0, total: 0, title: "" });
    const left: Missing[] = [];
    let filled = 0;
    try {
      const r = await listMissingFacts();
      if (!r.ok) throw new Error(r.message);
      const list = r.value ?? [];
      let failures = 0;
      for (const [i, t] of list.entries()) {
        setState({ done: i, total: list.length, title: t.title });
        try {
          const ref = t.ref ?? (await findRef(t));
          const facts = ref ? await loadFacts(ref) : null;
          if (ref && facts && (facts.genres.length || facts.people.length)) {
            const saved = await saveFacts(t.slug, ref, facts, false);
            if (!saved.ok) throw new Error(saved.message);
            filled++;
          } else left.push(t);
          failures = 0;
        } catch (e) {
          left.push(t);
          // Service band hai: baaki sab pe bhi yahi hoga
          if (++failures === 4) throw e;
        }
        // AniList minute mein ~30 sawaal leta hai, har title ke do
        await wait(t.categoryId === "anime" || t.categoryId === "manga" ? 4000 : 250);
      }
      setResult(list.length ? `Filled ${filled} of ${list.length} titles.` : "Every title already has its genres and cast.");
    } catch (e) {
      setResult(`Stopped after ${filled}. ${e instanceof Error ? e.message : "Try again."} Press the button again to go on.`);
    }
    setSkipped(left);
    setState(null);
  }

  return (
    <Panel title="Genres and cast" text="Finds the genres, cast, directors and studios of titles that don't have them yet. Titles without a clear match are left alone and listed here.">
      <button type="button" onClick={run} disabled={state !== null} className={smallButton}>
        {state ? (
          <>
            <LoaderCircle className="size-4 animate-spin" /> {state.total ? `${state.done + 1} of ${state.total}` : "Starting"}
          </>
        ) : (
          "Fill missing details"
        )}
      </button>
      {state?.title && <p className="mt-2 text-[12.5px] text-white/50">{state.title}. Keep this page open.</p>}
      <div aria-live="polite">
        {result && <p className="mt-3 text-[13px] text-white/75">{result}</p>}
        {skipped.length > 0 && (
          <p className="mt-2 text-[12.5px] leading-relaxed text-white/55">
            No clear match, open them and link by hand:{" "}
            {skipped.map((t, i) => (
              <span key={t.slug}>
                {i > 0 && ", "}
                <a href={`/admin/sources/${t.slug}`} target="_blank" className="text-white/80 underline underline-offset-2 hover:text-white">
                  {t.title}
                </a>
              </span>
            ))}
          </p>
        )}
      </div>
    </Panel>
  );
}
