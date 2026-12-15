"use client";

import { useEffect, useState } from "react";
import { Check, LoaderCircle, Plus } from "lucide-react";
import { findCharacters, removeCharacter, saveCharacter, saveNewCharacters } from "@/app/admin/sources/actions";
import { Field, input } from "@/components/site/form-bits";
import type { SourceCharacter } from "@/db/queries/sources";
import type { ActionResult } from "@/lib/admin-action";
import { aniListCharacters } from "@/lib/anilist";
import { ImageError, savedImage, storeImage, type PickedImage } from "@/lib/image-tools";
import { providerName, refProvider, type FoundCharacter } from "@/lib/source-info";
import { cn } from "@/lib/utils";
import { Panel } from "./admin-bits";
import { ConfirmDialog } from "./confirm-dialog";
import { ImageField, PickedPreview } from "./image-field";
import { DoneNote } from "./user-controls";

const button = "flex h-9 items-center gap-1.5 rounded-lg border border-white/12 px-3 text-[13px] text-white/85 transition-colors hover:border-white/30 hover:text-white";

type Props = { slug: string; sourceRef: string | null; groupLabel: string; characters: SourceCharacter[] };
type Open = { kind: "import" } | { kind: "add" } | { kind: "edit" | "delete"; character: SourceCharacter } | null;

/** Ek title ke characters (asli logon mein "Roles" / "Moments"): list se import, haath se add, edit, delete */
export function CharacterPanel({ slug, sourceRef, groupLabel, characters }: Props) {
  const [open, setOpen] = useState<Open>(null);
  const [done, setDone] = useState<string | null>(null);
  const provider = refProvider(sourceRef);
  // Steam aur TMDB ke "person" ke paas character list nahi hoti
  const canImport = sourceRef !== null && (provider === "anilist" || (provider === "tmdb" && !sourceRef.startsWith("tmdb:person")));
  const show = (o: Open) => {
    setDone(null);
    setOpen(o);
  };
  const close = () => setOpen(null);

  return (
    <Panel
      title={`${groupLabel} (${characters.length})`}
      action={
        <span className="flex flex-wrap justify-end gap-2">
          {canImport && (
            <button type="button" onClick={() => show({ kind: "import" })} className={button}>
              Add from {providerName[provider!]}
            </button>
          )}
          <button type="button" onClick={() => show({ kind: "add" })} className={button}>
            <Plus className="size-4" /> Add
          </button>
        </span>
      }
    >
      <DoneNote text={done} />
      {characters.length ? (
        <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-3">
          {characters.map((c) => (
            <li key={c.id} className="min-w-0">
              <button
                type="button"
                onClick={() => show({ kind: "edit", character: c })}
                aria-label={`Edit ${c.name}`}
                className="group block w-full text-left"
              >
                <Portrait image={savedImage(c.image)} name={c.name} className="ring-1 ring-white/[0.07] transition-shadow group-hover:ring-white/30" />
                <span className="mt-1.5 line-clamp-2 block text-[13px] leading-snug font-medium text-white/85 group-hover:text-white">{c.name}</span>
                <span className="block text-[11.5px] text-white/50">{c.packs === 1 ? "1 pack" : `${c.packs} packs`}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-[13px] leading-relaxed text-white/55">
          Nothing here yet. Packs are grouped under these names on the title&apos;s page.
        </p>
      )}

      {open?.kind === "import" && <ImportDialog slug={slug} sourceRef={sourceRef!} existing={characters} onClose={close} onDone={setDone} />}
      {open?.kind === "add" && <CharacterDialog slug={slug} character={null} onClose={close} onDone={setDone} />}
      {open?.kind === "edit" && (
        <CharacterDialog slug={slug} character={open.character} onClose={close} onDone={setDone} onDelete={() => show({ kind: "delete", character: open.character })} />
      )}
      {open?.kind === "delete" && (
        <ConfirmDialog title={`Delete ${open.character.name}?`} confirmLabel="Delete" danger action={() => removeCharacter(open.character.id)} onClose={close} onDone={setDone}>
          <p>It can&apos;t be undone.</p>
        </ConfirmDialog>
      )}
    </Panel>
  );
}

function Portrait({ image, name, className }: { image: PickedImage; name: string; className?: string }) {
  return (
    <span className={cn("relative grid aspect-[3/4] w-full place-items-center overflow-hidden rounded-xl bg-white/[0.05]", className)}>
      {image ? <PickedPreview image={image} sizes="160px" /> : <span className="font-display text-[1.6rem] font-bold text-white/30">{name.slice(0, 1).toUpperCase()}</span>}
    </span>
  );
}

type DialogProps = { slug: string; onClose: () => void; onDone: (m: string) => void };

function CharacterDialog({ slug, character, onDelete, ...dialog }: DialogProps & { character: SourceCharacter | null; onDelete?: () => void }) {
  const [name, setName] = useState(character?.name ?? "");
  const [image, setImage] = useState<PickedImage>(savedImage(character?.image ?? null));

  async function save(): Promise<ActionResult> {
    if (!name.trim()) return { ok: false, code: "invalid", message: "The name is missing." };
    try {
      const src = await storeImage(image);
      setImage(savedImage(src)); // fail hoke dobara dabaye toh wahi image phir upload na ho
      return await (character ? saveCharacter(character.id, { name, image: src }) : saveNewCharacters(slug, [{ name, image: src }]));
    } catch (e) {
      if (e instanceof ImageError) return { ok: false, code: "invalid", message: e.message };
      throw e;
    }
  }

  return (
    <ConfirmDialog title={character ? `Edit ${character.name}` : "Add one"} confirmLabel={character ? "Save" : "Add"} action={save} {...dialog}>
      <div className="grid grid-cols-[120px_minmax(0,1fr)] gap-4">
        <ImageField label="Photo" value={image} onChange={setImage} frame="aspect-[3/4] w-full" sizes="120px" />
        <div className="min-w-0">
          <Field label="Name">
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoFocus={!character} className={cn(input, "text-[16px] sm:text-[14px]")} />
          </Field>
          {character &&
            (character.packs > 0 ? (
              <p className="mt-4 text-[12.5px] text-white/50">Has {character.packs === 1 ? "1 pack" : `${character.packs} packs`}, so it can&apos;t be deleted.</p>
            ) : (
              <button type="button" onClick={onDelete} className="mt-4 text-[13px] text-rose-200 underline-offset-2 hover:underline">
                Delete
              </button>
            ))}
        </div>
      </div>
    </ConfirmDialog>
  );
}

function ImportDialog({ slug, sourceRef, existing, onDone, ...dialog }: DialogProps & { sourceRef: string; existing: SourceCharacter[] }) {
  const [items, setItems] = useState<FoundCharacter[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [progress, setProgress] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    (sourceRef.startsWith("anilist:") ? aniListCharacters(sourceRef) : findCharacters(sourceRef))
      .catch(() => ({ ok: false, message: "Couldn't reach the server. Close this and try again." }) as const)
      .then((r) => {
        if (!live) return;
        if (r.ok) setItems(r.items);
        else setError(r.message);
      });
    return () => {
      live = false;
    };
  }, [sourceRef]);

  const has = (name: string) => existing.some((c) => c.name.toLowerCase() === name.toLowerCase());

  async function save(): Promise<ActionResult> {
    const list = (items ?? []).filter((c) => picked.has(c.name));
    if (!list.length) return { ok: false, code: "invalid", message: "Pick at least one." };
    // 3 ek saath. Kisi ki photo na aaye toh bina photo ke, baaki kaam na ruke
    const ready: { name: string; image: string | null }[] = new Array(list.length);
    let next = 0, finished = 0, noPhoto = 0;
    setProgress(`Copying photos: 0 of ${list.length}`);
    await Promise.all(
      Array.from({ length: 3 }, async () => {
        while (next < list.length) {
          const i = next++;
          const { name, image } = list[i];
          const src = await storeImage(image ? { kind: "remote", url: image } : null).catch(() => {
            noPhoto++;
            return null;
          });
          ready[i] = { name, image: src };
          setProgress(`Copying photos: ${++finished} of ${list.length}`);
        }
      }),
    );
    const result = await saveNewCharacters(slug, ready).finally(() => setProgress(null));
    if (result.ok && noPhoto) return { ...result, message: `${result.message}, ${noPhoto} without a photo` };
    return result;
  }

  return (
    <ConfirmDialog wide title="Who do you want to add?" confirmLabel={picked.size ? `Add ${picked.size}` : "Add"} action={save} onDone={onDone} {...dialog}>
      {error ? (
        <p className="text-amber-200">{error}</p>
      ) : !items ? (
        <p className="flex items-center gap-2">
          <LoaderCircle className="size-4 animate-spin" /> Loading the list
        </p>
      ) : !items.length ? (
        <p>No list for this title. Add them by hand.</p>
      ) : (
        // Apna scroll: lambi list mein bhi neeche ka "Add" button dikhta rahe (p-1: ring na kate)
        <ul className="-m-1 grid max-h-[55dvh] grid-cols-[repeat(auto-fill,minmax(92px,1fr))] gap-3 overflow-y-auto overscroll-contain p-1">
          {items.map((c) => {
            const added = has(c.name);
            const on = picked.has(c.name);
            return (
              <li key={c.name} className="min-w-0">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={on || added}
                  disabled={added || progress !== null}
                  onClick={() =>
                    setPicked((p) => {
                      const n = new Set(p);
                      if (!n.delete(c.name)) n.add(c.name);
                      return n;
                    })
                  }
                  className="block w-full text-left disabled:opacity-40"
                >
                  <span className="relative block">
                    <Portrait image={c.image ? { kind: "remote", url: c.image } : null} name={c.name} className={cn("ring-2", on ? "ring-accent-400" : "ring-transparent")} />
                    {(on || added) && (
                      <span className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-accent-400 text-on-accent">
                        <Check className="size-3.5" strokeWidth={3} />
                      </span>
                    )}
                  </span>
                  <span className="mt-1.5 line-clamp-2 block text-[12.5px] leading-snug text-white/80">{c.name}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {progress && (
        <p aria-live="polite" className="text-white/80">
          {progress}
        </p>
      )}
    </ConfirmDialog>
  );
}
