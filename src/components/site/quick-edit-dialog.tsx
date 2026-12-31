"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Loader2, X } from "lucide-react";
import { ImageField } from "@/components/admin/image-field";
import { OriginField } from "@/components/admin/origin-field";
import { IntentLink as Link } from "@/components/ui/intent-link";
import type { ActionResult } from "@/lib/admin-action";
import { ImageError, savedImage, storeImage, type PickedImage } from "@/lib/image-tools";
import { qualities } from "@/lib/pack-rules";
import type { QuickData, QuickPack, QuickTitle } from "@/lib/quick-edit";
import { cn } from "@/lib/utils";
import { Field, input, primaryBtn } from "./form-bits";

// 16px phone pe: isse chhota ho toh iPhone input pe zoom kar deta hai
const field = cn(input, "text-[16px] sm:text-[14px]");
const area = cn(field, "h-auto min-h-24 resize-y py-2.5 leading-relaxed");
const offline = "Couldn't reach the server. Check your connection and try again.";

/** Title / pack ka chhota edit form, usi page pe. Poora form (files, cast, characters) admin panel mein. */
export default function QuickEditDialog({ kind, id, onClose }: { kind: "title" | "pack"; id: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [data, setData] = useState<QuickData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    d?.focus();
    let on = true;
    fetch(`/api/quick-edit?kind=${kind}&key=${encodeURIComponent(id)}`)
      .then((r) => r.json() as Promise<ActionResult<QuickData>>)
      .then((r) => on && (r.ok ? setData(r.value!) : setError(r.message)))
      .catch(() => on && setError(offline));
    return () => {
      on = false;
    };
  }, [kind, id]);

  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      aria-label={kind === "title" ? "Edit title" : "Edit pack"}
      onClose={onClose}
      className="cfs-modal m-auto max-h-[calc(100dvh-24px)] w-[min(620px,calc(100vw-24px))] overflow-y-auto rounded-3xl border border-white/10 bg-[#0c0d0e] p-0 text-left text-white outline-none max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none"
    >
      <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-[1.35rem] leading-tight font-bold tracking-[-0.02em]">{kind === "title" ? "Edit title" : "Edit pack"}</h2>
            {data?.kind === "pack" && <p className="mt-1 text-[13px] text-white/55">{data.label}</p>}
          </div>
          <button type="button" onClick={() => ref.current?.close()} aria-label="Close" className="-mt-1 -mr-1 grid size-11 shrink-0 place-items-center rounded-full text-white/60 hover:bg-white/[0.06] hover:text-white">
            <X className="size-4.5" />
          </button>
        </div>

        {done ? (
          <div className="mt-5" role="status">
            <p className="text-[14.5px] leading-relaxed text-white/80">{done}</p>
            <button type="button" onClick={() => ref.current?.close()} className={cn(primaryBtn, "mt-6 h-11 px-6")}>
              Done
            </button>
          </div>
        ) : data ? (
          <Form id={id} data={data} onDone={setDone} />
        ) : (
          <p className="mt-6 flex min-h-32 items-center gap-2.5 text-[14px] text-white/60" role="status">
            {error ?? (
              <>
                <Loader2 className="size-4 animate-spin" /> Loading…
              </>
            )}
          </p>
        )}
      </div>
    </dialog>
  );
}

function Form({ id, data, onDone }: { id: string; data: QuickData; onDone: (message: string) => void }) {
  const router = useRouter();
  const [title, setTitle] = useState(data.kind === "title" ? { ...data.values, genres: data.values.genres.join(", "), year: String(data.values.year ?? "") } : null);
  const [pack, setPack] = useState(data.kind === "pack" ? data.values : null);
  const [images, setImages] = useState<Record<"poster" | "backdrop" | "thumb", PickedImage>>({
    poster: savedImage(data.kind === "title" ? data.values.poster : null),
    backdrop: savedImage(data.kind === "title" ? data.values.backdrop : null),
    thumb: savedImage(data.kind === "pack" ? data.values.thumb || null : null),
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const image = (name: keyof typeof images) => ({ value: images[name], onChange: (v: PickedImage) => setImages((i) => ({ ...i, [name]: v })) });

  async function save() {
    setBusy(true);
    setError(null);
    try {
      let values: QuickTitle | QuickPack;
      if (title) {
        const [poster, backdrop] = await Promise.all([storeImage(images.poster), storeImage(images.backdrop)]);
        values = { ...title, year: title.year ? Number(title.year) : null, genres: title.genres.split(","), poster, backdrop };
      } else values = { ...pack!, thumb: (await storeImage(images.thumb)) ?? "" };
      const res = await fetch("/api/quick-edit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: data.kind, key: id, version: data.kind === "pack" ? data.version : null, values }),
      });
      const r = (await res.json()) as ActionResult;
      if (r.ok) {
        onDone(r.message);
        // Site ka cache pehli baar purana page deta hai aur naya peeche banata hai: isliye do baar
        router.refresh();
        window.setTimeout(() => router.refresh(), 4000);
        return;
      }
      setError(r.message);
    } catch (e) {
      setError(e instanceof ImageError ? e.message : offline);
    }
    setBusy(false);
  }

  return (
    <form
      className="mt-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) void save();
      }}
    >
      <fieldset disabled={busy} className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
        {title && data.kind === "title" && (
          <>
            <Field label="Title" className="sm:col-span-2">
              <input value={title.title} onChange={(e) => setTitle({ ...title, title: e.target.value })} maxLength={150} className={field} />
            </Field>
            <Field label="Status on the poster">
              <select value={title.tag} onChange={(e) => setTitle({ ...title, tag: e.target.value })} className={field}>
                <option value="">None</option>
                <option value="new">New</option>
                <option value="working">Working on it</option>
                <option value="remaking">Remaking</option>
                <option value="completed">Completed</option>
              </select>
            </Field>
            <Field label={data.people ? "Active since" : "Year"}>
              <input inputMode="numeric" value={title.year} onChange={(e) => setTitle({ ...title, year: e.target.value.replace(/\D/g, "").slice(0, 4) })} className={field} />
            </Field>
            <Field label="Description" className="sm:col-span-2">
              <textarea value={title.description} onChange={(e) => setTitle({ ...title, description: e.target.value })} maxLength={2000} rows={4} className={area} />
            </Field>
            <Field label="Genres" hint="Separate them with commas." className="sm:col-span-2">
              <input value={title.genres} onChange={(e) => setTitle({ ...title, genres: e.target.value })} className={field} />
            </Field>
            <div className="grid grid-cols-[104px_minmax(0,1fr)] gap-4 sm:col-span-2 sm:grid-cols-[130px_minmax(0,1fr)]">
              <ImageField label="Poster" frame="aspect-[2/3] w-full" sizes="130px" {...image("poster")} />
              <ImageField label="Backdrop" frame="aspect-video w-full" sizes="420px" {...image("backdrop")} />
            </div>
          </>
        )}

        {pack && data.kind === "pack" && (
          <>
            <Field label="Title" hint={`Empty = ${data.autoTitle}`} className="sm:col-span-2">
              <input value={pack.title} onChange={(e) => setPack({ ...pack, title: e.target.value })} placeholder={data.autoTitle} maxLength={80} className={field} />
            </Field>
            <Field label="Description" className="sm:col-span-2">
              <textarea value={pack.description} onChange={(e) => setPack({ ...pack, description: e.target.value })} maxLength={400} rows={3} className={area} />
            </Field>
            <Field label="Season or part">
              <input value={pack.season} onChange={(e) => setPack({ ...pack, season: e.target.value })} placeholder="S1 EP2" maxLength={24} className={field} />
            </Field>
            <Field label="Resolution">
              <select value={pack.quality} onChange={(e) => setPack({ ...pack, quality: e.target.value as QuickPack["quality"] })} className={field}>
                {qualities.map((q) => (
                  <option key={q}>{q}</option>
                ))}
              </select>
            </Field>
            <Field label="Frame rate">
              <select value={pack.fps ?? ""} onChange={(e) => setPack({ ...pack, fps: Number(e.target.value) || null })} className={field}>
                {!pack.fps && <option value="">Choose</option>}
                {[...new Set([...(pack.fps ? [pack.fps] : []), ...data.fpsOptions])].map((f) => (
                  <option key={f} value={f}>
                    {f} fps
                  </option>
                ))}
              </select>
            </Field>
            {data.anime && (
              <Field label="Audio">
                <select value={pack.audio ?? ""} onChange={(e) => setPack({ ...pack, audio: (e.target.value || null) as QuickPack["audio"] })} className={field}>
                  <option value="">Not set</option>
                  <option value="sub">Sub</option>
                  <option value="dub">Dub</option>
                </select>
              </Field>
            )}
            {data.owner && (
              <Field label="Credit">
                <input value={pack.credit} onChange={(e) => setPack({ ...pack, credit: e.target.value })} maxLength={40} className={field} />
              </Field>
            )}
            {!data.fromYoutube && <OriginField value={pack.origin} onChange={(origin) => setPack({ ...pack, origin })} className="sm:col-span-2" />}
            <div className="max-w-[280px] sm:col-span-2">
              <ImageField label="Thumbnail" hint="Empty = the title's backdrop." frame="aspect-video w-full" sizes="280px" {...image("thumb")} />
            </div>
          </>
        )}
      </fieldset>

      {data.kind === "pack" && data.approval && (
        <p className="mt-5 rounded-xl border border-amber-300/25 bg-amber-300/[0.06] px-3.5 py-3 text-[13px] leading-relaxed text-amber-100/90">
          Your pack leaves the site when you save and comes back once the L4 team approves the change.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 text-[13px] leading-relaxed text-red-300">
          {error}
        </p>
      )}
      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
        <button type="submit" disabled={busy} className={cn(primaryBtn, "h-11 px-6")}>
          {busy ? "Saving…" : data.kind === "pack" && data.approval ? "Save and send for approval" : "Save"}
        </button>
        {data.full && (
          <Link href={data.full} prefetch={false} className="inline-flex min-h-10 items-center text-[13px] text-white/60 underline-offset-4 hover:text-white hover:underline">
            {data.kind === "title" ? "Cast, characters and more" : "Files and all details"}
          </Link>
        )}
      </div>
    </form>
  );
}
