"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Link2 } from "lucide-react";
import { removeSource, saveSource } from "@/app/admin/sources/actions";
import { Field, input, primaryBtn, Segmented } from "@/components/site/form-bits";
import type { AdminCategory, SourceDetail, SourceTag } from "@/db/queries/sources";
import { ImageError, savedImage, storeImage, type PickedImage } from "@/lib/image-tools";
import { providerFor, providerName, refProvider, type FoundTitle } from "@/lib/source-info";
import { cn } from "@/lib/utils";
import { Panel } from "./admin-bits";
import { ConfirmDialog } from "./confirm-dialog";
import { ImageField } from "./image-field";
import { TitleFinder } from "./title-finder";
import { DoneNote } from "./user-controls";

// 16px phone pe: isse chhota ho toh iPhone input pe zoom kar deta hai
const field = cn(input, "text-[16px] sm:text-[14px]");

type Props = { categories: AdminCategory[]; source: SourceDetail | null; startCategory?: string };

/** Naya title aur edit, dono ka ek hi form. Images save dabane pe upload hoti hain. */
export function SourceForm({ categories, source, startCategory }: Props) {
  const router = useRouter();
  const [draft, setDraft] = useState(() => ({
    categoryId: source?.categoryId ?? startCategory ?? categories[0].id,
    title: source?.title ?? "",
    year: source?.year ? String(source.year) : "",
    description: source?.description ?? "",
    tag: source?.tag ?? ("" as SourceTag | ""),
    published: source?.published ?? true,
    ref: source?.ref ?? null,
    poster: savedImage(source?.poster ?? null) as PickedImage,
    backdrop: savedImage(source?.backdrop ?? null) as PickedImage,
  }));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const set = (next: Partial<typeof draft>) => {
    setDraft((d) => ({ ...d, ...next }));
    setDirty(true);
    setDone(null);
    setError(null);
  };
  const category = categories.find((c) => c.id === draft.categoryId) ?? categories[0];
  const linked = refProvider(draft.ref);

  // Naye title mein sab kuch bharo; purane mein sirf khaali jagah, uska likha hua kabhi na badle
  const fill = (t: FoundTitle) => {
    const remote = (url: string | null): PickedImage => (url ? { kind: "remote", url } : null);
    set(
      source
        ? {
            ref: t.ref,
            year: draft.year || String(t.year ?? ""),
            description: draft.description || t.description,
            poster: draft.poster ?? remote(t.poster),
            backdrop: draft.backdrop ?? remote(t.backdrop),
          }
        : { ref: t.ref, title: t.title, year: String(t.year ?? ""), description: t.description, poster: remote(t.poster), backdrop: remote(t.backdrop) },
    );
  };

  async function save() {
    if (busy) return;
    if (!draft.title.trim()) return setError("The title is missing.");
    if (draft.published && !draft.poster) return setError("Add a poster, or save it as hidden for now.");
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const [poster, backdrop] = await Promise.all([storeImage(draft.poster), storeImage(draft.backdrop)]);
      // Save fail ho toh dobara dabane pe wahi image phir upload na ho
      setDraft((d) => ({ ...d, poster: savedImage(poster), backdrop: savedImage(backdrop) }));
      const result = await saveSource(source?.slug ?? null, {
        title: draft.title,
        categoryId: draft.categoryId,
        year: draft.year ? Number(draft.year) : null,
        description: draft.description,
        tag: draft.tag || null,
        published: draft.published,
        ref: draft.ref,
        poster,
        backdrop,
      });
      if (!result.ok) setError(result.message);
      else if (!source) return router.push(`/admin/sources/${result.value}`); // busy rehne do: page badal raha hai
      else {
        setDirty(false);
        setDone(result.message);
        router.refresh();
      }
    } catch (e) {
      setError(e instanceof ImageError ? e.message : "Couldn't reach the server. Check your connection and try again.");
    }
    setBusy(false);
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      {/* Save chalte waqt sab band, warna beech mein likha hua "saved" samajh liya jaata */}
      <fieldset disabled={busy} className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid min-w-0 gap-4">
          {!source && (
            <Panel title="Find it" text={`Fills in the details and images from ${providerName[providerFor(draft.categoryId)]}. You can change everything after.`}>
              {/* key: category badle toh purane results hat jaayein */}
              <CategorySelect categories={categories} value={draft.categoryId} onChange={(categoryId) => set({ categoryId, ref: null })} />
              <div className="mt-4">
                <TitleFinder key={draft.categoryId} categoryId={draft.categoryId} onPick={fill} />
              </div>
            </Panel>
          )}

          <Panel title="Details">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Title" className="sm:col-span-2">
                <input value={draft.title} onChange={(e) => set({ title: e.target.value })} maxLength={150} className={field} />
              </Field>
              {source && <CategorySelect categories={categories} value={draft.categoryId} onChange={(categoryId) => set({ categoryId })} />}
              <Field label={category.people ? "Active since" : "Year"}>
                <input
                  inputMode="numeric"
                  value={draft.year}
                  onChange={(e) => set({ year: e.target.value.replace(/\D/g, "").slice(0, 4) })}
                  placeholder="2019"
                  className={field}
                />
              </Field>
              <Field label="Description" className="sm:col-span-2">
                <textarea
                  value={draft.description}
                  onChange={(e) => set({ description: e.target.value })}
                  maxLength={2000}
                  rows={4}
                  className={cn(field, "h-auto min-h-28 resize-y py-2.5 leading-relaxed")}
                />
              </Field>
              <div className="min-w-0">
                <p className="mb-1.5 text-[12.5px] font-medium text-white/75">Show on the site</p>
                <Segmented
                  value={draft.published ? "yes" : "no"}
                  options={[["yes", "Published"], ["no", "Hidden"]]}
                  onChange={(v) => set({ published: v === "yes" })}
                />
              </div>
              <div className="min-w-0">
                <p className="mb-1.5 text-[12.5px] font-medium text-white/75">Tag on the poster</p>
                <select aria-label="Tag on the poster" value={draft.tag} onChange={(e) => set({ tag: e.target.value as SourceTag | "" })} className={field}>
                  <option value="">None</option>
                  <option value="new">New</option>
                  <option value="working">In progress</option>
                  <option value="remaking">Remaking</option>
                </select>
              </div>
            </div>

            {source && (
              <div className="mt-5 border-t border-white/[0.06] pt-4">
                {linked ? (
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-white/60">
                    <span className="flex items-center gap-2">
                      <Link2 className="size-4 text-accent-300" /> Linked to {providerName[linked]}
                    </span>
                    <button type="button" onClick={() => set({ ref: null })} className="text-white/50 underline underline-offset-2 hover:text-white">
                      Unlink
                    </button>
                  </p>
                ) : (
                  <>
                    <p className="mb-2.5 text-[13px] text-white/60">
                      Link this title to fill in what&apos;s empty{category.people ? "." : ` and add ${category.groupLabel.toLowerCase()} from a list.`}
                    </p>
                    <TitleFinder key={draft.categoryId} categoryId={draft.categoryId} start={draft.title} onPick={fill} />
                  </>
                )}
              </div>
            )}
          </Panel>
        </div>

        <div className="min-w-0">
          <Panel title="Images">
            <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 xl:grid-cols-1">
              <ImageField label="Poster" hint="Vertical, 2:3" value={draft.poster} onChange={(poster) => set({ poster })} frame="aspect-[2/3] w-full max-w-[200px]" sizes="200px" />
              <ImageField label="Backdrop" hint="Wide, optional" value={draft.backdrop} onChange={(backdrop) => set({ backdrop })} frame="aspect-video w-full" />
            </div>
          </Panel>
        </div>

        {/* Kuch badla ho toh screen pe chipki rahe, warna form ko na dhake */}
        <div
          className={cn(
            "flex min-h-16 flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-white/12 bg-ink-900 p-3 xl:col-span-2",
            (dirty || error || done) && "sticky bottom-3 z-10",
          )}
        >
          <button type="submit" disabled={busy || !dirty} className={cn(primaryBtn, "h-10")}>
            {busy ? "Saving…" : source ? "Save changes" : "Add title"}
          </button>
          {error ? (
            <p role="alert" className="min-w-0 flex-1 text-[13px] text-rose-200">
              {error}
            </p>
          ) : (
            <DoneNote text={done} />
          )}
        </div>
      </fieldset>
    </form>
  );
}

function CategorySelect({ categories, value, onChange }: { categories: AdminCategory[]; value: string; onChange: (id: string) => void }) {
  return (
    <Field label="Category">
      <select value={value} onChange={(e) => onChange(e.target.value)} className={field}>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.plural}
          </option>
        ))}
      </select>
    </Field>
  );
}

/** SourceForm ke bahar hi rakhna: popup ka apna <form> hai, form ke andar form nahi chalta */
export function DeleteSource({ source }: { source: SourceDetail }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const used = source.packs + source.resources > 0;
  return (
    <Panel title="Delete">
      <p className="text-[13px] leading-relaxed text-white/55">
        {used ? "It still has packs or voice lines, so it can't be deleted. Set it to Hidden to take it off the site." : "Removes the title and its characters for good."}
      </p>
      {!used && (
        <button type="button" onClick={() => setOpen(true)} className="mt-3 h-10 rounded-xl border border-rose-400/30 px-4 text-[13.5px] text-rose-200 transition-colors hover:bg-rose-400/10">
          Delete title
        </button>
      )}
      {open && (
        <ConfirmDialog
          title={`Delete ${source.title}?`}
          confirmLabel="Delete title"
          danger
          refresh={false}
          action={() => removeSource(source.slug)}
          onClose={() => setOpen(false)}
          onDone={() => router.push("/admin/sources")}
        >
          <p>
            This also deletes its {source.characters.length} {source.characters.length === 1 ? "character" : "characters"}. It can&apos;t be undone.
          </p>
        </ConfirmDialog>
      )}
    </Panel>
  );
}
