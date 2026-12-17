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

export const smallButton = "flex h-9 items-center gap-1.5 rounded-lg border border-white/12 px-3 text-[13px] text-white/85 transition-colors hover:border-white/30 hover:text-white";

type Props = { slug: string; sourceRef: string | null; groupLabel: string; characters: SourceCharacter[] };
type Open = { kind: "import" } | { kind: "add" } | { kind: "edit" | "delete"; character: SourceCharacter } | null;

/** Ek title ke characters (asli logon mein "Roles" / "Moments"): list se import, haath se add, edit, delete */
export function CharacterPanel({ slug, sourceRef, groupLabel, characters }: Props) {
  const [open, setOpen] = useState<Open>(null);
  const [done, setDone] = useState<string | null>(null);
  const list = characterList(sourceRef);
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
          {list && (
            <button type="button" onClick={() => show({ kind: "import" })} className={smallButton}>
              Add from {list}
            </button>
          )}
          <button type="button" onClick={() => show({ kind: "add" })} className={smallButton}>
            <Plus className="size-4" /> Add
          </button>
        </span>
      }
    >
      <DoneNote text={done} />
      {characters.length ? (
        <CharacterCards
          items={characters.map((c) => ({ key: String(c.id), name: c.name, image: savedImage(c.image), sub: c.packs === 1 ? "1 pack" : `${c.packs} packs` }))}
          onOpen={(i) => show({ kind: "edit", character: characters[i] })}
        />
      ) : (
        <p className="mt-3 text-[13px] leading-relaxed text-white/55">
          Nothing here yet. Packs are grouped under these names on the title&apos;s page.
        </p>
      )}

      {open?.kind === "import" && (
        <ImportDialog
          sourceRef={sourceRef!}
          existing={characters}
          onSave={async (found, progress) => {
            const { ready, noPhoto } = await storeCharacters(found, progress);
            const result = await saveNewCharacters(slug, ready);
            return result.ok && noPhoto ? { ...result, message: `${result.message}, ${noPhoto} without a photo` } : result;
          }}
          onClose={close}
          onDone={setDone}
        />
      )}
      {open?.kind === "add" && <CharacterDialog character={null} onSave={async (name, image) => saveNewCharacters(slug, [{ name, image: await storeImage(image) }])} onClose={close} onDone={setDone} />}
      {open?.kind === "edit" && (
        <CharacterDialog
          character={{ ...open.character, image: savedImage(open.character.image) }}
          onSave={async (name, image) => saveCharacter(open.character.id, { name, image: await storeImage(image) })}
          onClose={close}
          onDone={setDone}
          onDelete={() => show({ kind: "delete", character: open.character })}
        />
      )}
      {open?.kind === "delete" && (
        <ConfirmDialog title={`Delete ${open.character.name}?`} confirmLabel="Delete" danger action={() => removeCharacter(open.character.id)} onClose={close} onDone={setDone}>
          <p>It can&apos;t be undone.</p>
        </ConfirmDialog>
      )}
    </Panel>
  );
}

/** AniList / TMDB ka naam agar wahan is title ke characters ki list hai. Steam aur TMDB ke "person" mein nahi hoti. */
export function characterList(ref: string | null): string | null {
  const provider = refProvider(ref);
  return provider === "anilist" || (provider === "tmdb" && !ref!.startsWith("tmdb:person")) ? providerName[provider] : null;
}

/** Photo + naam ke cards, click = edit */
export function CharacterCards({ items, onOpen }: { items: { key: string; name: string; image: PickedImage; sub?: string }[]; onOpen: (i: number) => void }) {
  return (
    <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-3">
      {items.map((c, i) => (
        <li key={c.key} className="min-w-0">
          <button type="button" onClick={() => onOpen(i)} aria-label={`Edit ${c.name}`} className="group block w-full text-left">
            <Portrait image={c.image} name={c.name} className="ring-1 ring-white/[0.07] transition-shadow group-hover:ring-white/30" />
            <span className="mt-1.5 line-clamp-2 block text-[13px] leading-snug font-medium text-white/85 group-hover:text-white">{c.name}</span>
            {c.sub && <span className="block text-[11.5px] text-white/50">{c.sub}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Kai photos upload, 3 ek saath. Doosri site ki photo na aaye toh bina photo ke, baaki kaam na ruke. */
export async function storeCharacters(list: { name: string; image: PickedImage }[], progress: (text: string) => void) {
  const ready: { name: string; image: string | null }[] = new Array(list.length);
  let next = 0, finished = 0, noPhoto = 0;
  progress(`Copying photos: 0 of ${list.length}`);
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      while (next < list.length) {
        const i = next++;
        const { name, image } = list[i];
        const src = await storeImage(image).catch((e) => {
          if (image?.kind === "file") throw e; // khud chuni hui photo chup-chaap gum nahi honi chahiye
          noPhoto++;
          return null;
        });
        ready[i] = { name, image: src };
        progress(`Copying photos: ${++finished} of ${list.length}`);
      }
    }),
  );
  return { ready, noPhoto };
}

function Portrait({ image, name, className }: { image: PickedImage; name: string; className?: string }) {
  return (
    <span className={cn("relative grid aspect-[3/4] w-full place-items-center overflow-hidden rounded-xl bg-white/[0.05]", className)}>
      {image ? <PickedPreview image={image} sizes="160px" /> : <span className="font-display text-[1.6rem] font-bold text-white/30">{name.slice(0, 1).toUpperCase()}</span>}
    </span>
  );
}

type DialogProps = { onClose: () => void; onDone: (m: string) => void };

/** Naam + photo. Photo kab upload ho aur kahan save ho, yeh `onSave` tay karta hai. */
export function CharacterDialog({
  character,
  onSave,
  onDelete,
  ...dialog
}: DialogProps & {
  character: { name: string; image: PickedImage; packs: number } | null;
  onSave: (name: string, image: PickedImage) => Promise<ActionResult>;
  onDelete?: () => void;
}) {
  const [name, setName] = useState(character?.name ?? "");
  const [image, setImage] = useState<PickedImage>(character?.image ?? null);

  async function save(): Promise<ActionResult> {
    if (!name.trim()) return { ok: false, code: "invalid", message: "The name is missing." };
    try {
      return await onSave(name.trim(), image);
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

export function ImportDialog({
  sourceRef,
  existing,
  onSave,
  ...dialog
}: DialogProps & {
  sourceRef: string;
  existing: { name: string }[];
  onSave: (list: { name: string; image: PickedImage }[], progress: (text: string) => void) => Promise<ActionResult>;
}) {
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
    return onSave(
      list.map(({ name, image }) => ({ name, image: image ? { kind: "remote", url: image } : null })),
      setProgress,
    ).finally(() => setProgress(null));
  }

  return (
    <ConfirmDialog wide title="Who do you want to add?" confirmLabel={picked.size ? `Add ${picked.size}` : "Add"} action={save} {...dialog}>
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
