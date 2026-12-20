"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Film, Megaphone, Trash2 } from "lucide-react";
import { saveGateway, saveSite } from "@/app/admin/sponsors/actions";
import { Field, Segmented } from "@/components/site/form-bits";
import { L4Mark } from "@/components/ui/l4-mark";
import type { AdminGatewaySponsor, AdminSitePromo } from "@/db/queries/promos";
import { ImageError, savedImage, storeImage, type PickedImage } from "@/lib/image-tools";
import { isSafeHref, PROMO_TEXT, sitePlaces, TIMER_MAX, TIMER_MIN, VIDEO_MAX_SECONDS, type PromoKind, type SitePlace, type Unlock } from "@/lib/promo-rules";
import { forgetUploads, useUploads } from "@/lib/uploader";
import { probeVideo } from "@/lib/video-probe";
import { cn } from "@/lib/utils";
import { Switch } from "./download-settings-form";
import { FileUploads } from "./file-uploads";
import { field, SaveBox } from "./form-steps";
import { ImageField, PickedPreview } from "./image-field";

type Props =
  | { k: "site"; item: AdminSitePromo | null; videoPreview: string | null; countdown: number }
  | { k: "gateway"; item: AdminGatewaySponsor | null; videoPreview: string | null; countdown: number };

type Draft = {
  kind: "sponsor" | "banner";
  places: SitePlace;
  name: string;
  label: string;
  title: string;
  text: string;
  cta: string;
  href: string;
  accent: boolean;
  unlock: Unlock;
  seconds: string;
  weight: string;
  startsOn: string;
  endsOn: string;
  enabled: boolean;
};

function startDraft(p: Props): Draft {
  const i = p.item;
  const g = p.k === "gateway" ? p.item : null;
  const s = p.k === "site" ? p.item : null;
  return {
    kind: s?.kind ?? "sponsor",
    places: s?.places ?? "all",
    name: g?.name ?? "",
    label: i?.label ?? "Sponsored",
    title: i?.title ?? "",
    text: i?.text ?? "",
    cta: i?.cta ?? "Learn more",
    href: i?.href ?? "",
    accent: s?.accent === 1,
    unlock: g?.unlock ?? "timer",
    seconds: g?.seconds ? String(g.seconds) : "",
    weight: String(g?.weight ?? 1),
    startsOn: i?.startsOn ?? "",
    endsOn: i?.endsOn ?? "",
    enabled: i ? i.enabled === 1 : true,
  };
}

/**
 * Sponsor card / gateway sponsor banana ya badalna (sirf owner). Image browser mein chhoti hoti hai (image-tools),
 * video bade upload system se (FILES bucket, kind sponsor-video). Video ki lambai browser padhta hai: gateway ka
 * "video khatam hone pe unlock" isi se.
 */
export function SponsorForm(props: Props) {
  const { k, item, videoPreview, countdown } = props;
  const router = useRouter();
  const [d, setD] = useState<Draft>(() => startDraft(props));
  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const [image, setImage] = useState<PickedImage>(savedImage(item?.image ?? null));
  const [keepVideo, setKeepVideo] = useState(!!item?.videoKey);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const scope = `sponsor-${k}-${item?.id ?? "new"}`;
  const files = useUploads(scope).items;
  const upload = files[0] ?? null;
  // Naye video ki lambai (+ image na ho toh uska ek frame poster ke liye)
  const [probe, setProbe] = useState<{ file: File; seconds: number | null } | null>(null);
  useEffect(() => {
    if (!upload) return;
    let alive = true;
    probeVideo(upload.file, 1280).then((p) => {
      if (!alive) return;
      setProbe({ file: upload.file, seconds: p.seconds });
      if (p.frame) setImage((now) => now ?? { kind: "file", file: new File([p.frame!], "poster.jpg", { type: p.frame!.type || "image/jpeg" }), preview: URL.createObjectURL(p.frame!) });
    });
    return () => {
      alive = false;
    };
  }, [upload]);

  const newSeconds = upload && probe?.file === upload.file ? probe.seconds : null;
  const hasVideo = !!upload || keepVideo;
  const videoSeconds = upload ? newSeconds : keepVideo && k === "gateway" ? (props.item?.videoSeconds ?? null) : null;
  const unlock: Unlock = k === "gateway" && hasVideo ? d.unlock : "timer";

  const todo = useMemo(
    () =>
      [
        k === "gateway" && !d.name.trim() && "Type the sponsor name",
        !d.label.trim() && "Type the small label",
        !d.title.trim() && "Type the title",
        !d.cta.trim() && "Type the button text",
        !d.href.trim() ? "Add the link" : !isSafeHref(d.href.trim()) && "Fix the link (https://…, mailto:… or /page)",
        k === "site" && d.kind === "sponsor" && !image && !hasVideo && "Add an image or a video",
        upload && upload.state !== "done" && (upload.state === "error" ? "Upload the video again" : "Wait for the video to upload"),
        upload && probe?.file !== upload.file && "Reading the video",
        unlock === "video" && upload && probe?.file === upload.file && !newSeconds && "Use another video (its length can't be read)",
        unlock === "video" && videoSeconds && videoSeconds > VIDEO_MAX_SECONDS && `Use a video up to ${VIDEO_MAX_SECONDS} seconds, or a timer`,
        k === "gateway" && unlock === "timer" && d.seconds && !(Number(d.seconds) >= TIMER_MIN && Number(d.seconds) <= TIMER_MAX) && `Countdown: ${TIMER_MIN} to ${TIMER_MAX} seconds`,
        k === "gateway" && !(Number.isInteger(Number(d.weight)) && Number(d.weight) >= 1 && Number(d.weight) <= 100) && "How often: 1 to 100",
        d.startsOn && d.endsOn && d.startsOn > d.endsOn && "The end date is before the start date",
      ].filter(Boolean) as string[],
    [k, d, image, hasVideo, upload, probe, newSeconds, unlock, videoSeconds],
  );

  async function save() {
    if (busy || todo.length) return;
    setError(null);
    setBusy("Saving");
    try {
      const stored = await storeImage(image);
      if (stored) setImage({ kind: "saved", src: stored });
      const common = {
        id: item?.id ?? null,
        label: d.label,
        title: d.title,
        text: d.text,
        cta: d.cta,
        href: d.href.trim(),
        image: stored ?? "",
        videoUpload: upload?.uploadId ?? "",
        keepVideo: !upload && keepVideo,
        startsOn: d.startsOn,
        endsOn: d.endsOn,
        enabled: d.enabled,
      };
      const r =
        k === "site"
          ? await saveSite({ ...common, kind: d.kind, places: d.places, accent: d.accent })
          : await saveGateway({ ...common, name: d.name, unlock, seconds: d.seconds, weight: Number(d.weight), videoSeconds: upload ? newSeconds : null });
      if (!r.ok) {
        setError(r.message);
        setBusy(null);
        return;
      }
      forgetUploads(files.map((f) => f.id));
      router.push("/admin/sponsors");
      router.refresh();
    } catch (e) {
      setError(e instanceof ImageError ? e.message : "Couldn't reach the server. Check your connection and try again.");
      setBusy(null);
    }
  }

  // Har render pe naya blob URL nahi (video baar baar shuru hota)
  const uploadFile = upload?.file ?? null;
  const uploadUrl = useMemo(() => (uploadFile ? URL.createObjectURL(uploadFile) : null), [uploadFile]);
  useEffect(() => () => void (uploadUrl && URL.revokeObjectURL(uploadUrl)), [uploadUrl]);
  const videoSrc = upload ? uploadUrl : keepVideo ? videoPreview : null;

  return (
    <fieldset disabled={busy !== null} className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-5 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 sm:p-5">
        {k === "site" ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Type">
              <Segmented
                value={d.kind}
                options={[
                  ["sponsor", "Sponsor"],
                  ["banner", "L4 banner"],
                ]}
                onChange={(v) => set({ kind: v as Draft["kind"] })}
              />
            </Field>
            <Field label="Where it shows">
              <select value={d.places} onChange={(e) => set({ places: e.target.value as SitePlace })} className={field}>
                {sitePlaces.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        ) : (
          <Field label="Sponsor name" hint="Only you see this, in this list.">
            <input value={d.name} onChange={(e) => set({ name: e.target.value })} maxLength={PROMO_TEXT.name} placeholder="e.g. Brand, December campaign" className={field} />
          </Field>
        )}

        <div className="grid gap-4 sm:grid-cols-[minmax(0,180px)_minmax(0,1fr)]">
          <Field label="Small label">
            <input value={d.label} onChange={(e) => set({ label: e.target.value })} maxLength={PROMO_TEXT.label} className={field} />
          </Field>
          <Field label="Title">
            <input value={d.title} onChange={(e) => set({ title: e.target.value })} maxLength={PROMO_TEXT.title} className={field} />
          </Field>
        </div>
        <Field label="Text (optional)">
          <textarea value={d.text} onChange={(e) => set({ text: e.target.value })} rows={2} maxLength={PROMO_TEXT.text} className={cn(field, "h-auto resize-none py-2.5")} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,180px)_minmax(0,1fr)]">
          <Field label="Button text">
            <input value={d.cta} onChange={(e) => set({ cta: e.target.value })} maxLength={PROMO_TEXT.cta} className={field} />
          </Field>
          <Field label="Link" hint="https://… opens in a new tab. A page on L4 starts with /, like /premium.">
            <input value={d.href} onChange={(e) => set({ href: e.target.value })} maxLength={PROMO_TEXT.href} inputMode="url" placeholder="https://" className={field} />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <ImageField
            label={k === "site" ? "Image (16:10)" : "Image (16:9)"}
            hint={hasVideo ? "Shown until the video loads." : undefined}
            value={image}
            onChange={setImage}
            frame={k === "site" ? "aspect-[16/10] w-full" : "aspect-video w-full"}
            sizes="400px"
          />
          <div className="min-w-0">
            <p className="mb-1.5 text-[12.5px] font-medium text-white/75">Video (optional)</p>
            {keepVideo && !upload ? (
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
                {videoPreview && <video src={videoPreview} muted playsInline controls preload="metadata" className="aspect-video w-full rounded-lg bg-black object-cover" />}
                <div className="mt-2 flex items-center justify-between gap-3 text-[12.5px] text-white/60">
                  <span className="inline-flex items-center gap-1.5">
                    <Film className="size-3.5" /> Current video{props.k === "gateway" && props.item?.videoSeconds ? `, ${props.item.videoSeconds}s` : ""}
                  </span>
                  <button type="button" onClick={() => setKeepVideo(false)} className="inline-flex items-center gap-1 text-white/60 hover:text-white">
                    <Trash2 className="size-3.5" /> Remove
                  </button>
                </div>
              </div>
            ) : (
              <FileUploads scope={scope} kind="sponsor-video" label="Choose a video" />
            )}
            {upload && newSeconds && <p className="mt-1.5 text-[12px] text-white/50">{newSeconds.toFixed(1)} seconds long.</p>}
          </div>
        </div>

        {k === "site" && d.kind === "banner" && <Switch on={d.accent} label="Lime look" text="Like the Premium card. Use it for one card at most." onChange={(v) => set({ accent: v })} />}

        {k === "gateway" && (
          <div className="space-y-4 rounded-xl border border-white/[0.07] p-4">
            <Field label="When does the download unlock?">
              <Segmented
                value={unlock}
                options={[
                  ["timer", "After a countdown"],
                  ["video", "When the video ends"],
                ]}
                onChange={(v) => hasVideo && set({ unlock: v as Unlock })}
              />
            </Field>
            {unlock === "video" ? (
              <p className="text-[12.5px] leading-relaxed text-white/55">
                The video plays without controls (it can&apos;t be skipped), muted with a sound button. The countdown is the video length
                {videoSeconds ? ` (${Math.ceil(videoSeconds)}s)` : ""}. Max {VIDEO_MAX_SECONDS} seconds.
              </p>
            ) : (
              <>
                {!hasVideo && <p className="text-[12.5px] text-white/50">Add a video to unlock when it ends.</p>}
                <Field label="Countdown (seconds)" hint={`Leave it empty to use the gateway setting (${countdown}s).`} className="max-w-xs">
                  <input value={d.seconds} onChange={(e) => set({ seconds: e.target.value.replace(/\D/g, "") })} inputMode="numeric" placeholder={String(countdown)} className={field} />
                </Field>
              </>
            )}
            <Field label="How often" hint="With more sponsors: 2 shows twice as often as 1." className="max-w-xs">
              <input value={d.weight} onChange={(e) => set({ weight: e.target.value.replace(/\D/g, "") })} inputMode="numeric" className={field} />
            </Field>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Start date (optional)">
            <input type="date" value={d.startsOn} onChange={(e) => set({ startsOn: e.target.value })} className={field} />
          </Field>
          <Field label="End date (optional)" hint="It turns off by itself after this day (India time).">
            <input type="date" value={d.endsOn} onChange={(e) => set({ endsOn: e.target.value })} className={field} />
          </Field>
        </div>
        <Switch on={d.enabled} label="On" text="Off = saved but not shown." onChange={(v) => set({ enabled: v })} />
      </div>

      <div className="space-y-4 xl:sticky xl:top-20">
        <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
          <p className="mb-3 font-mono text-[10px] tracking-[0.14em] text-white/40 uppercase">Preview</p>
          <Preview k={k} d={d} image={image} video={videoSrc} />
        </div>
        <SaveBox owner todo={todo} busy={busy} error={error} label={item ? "Save changes" : k === "site" ? "Add the card" : "Add the sponsor"} ready="Ready to save" onSave={save} />
      </div>
    </fieldset>
  );
}

/** Site jaisa dikhta hai, bas halka (asli card site/promo-rail.tsx, gateway site/download-gateway.tsx mein) */
function Preview({ k, d, image, video }: { k: PromoKind; d: Draft; image: PickedImage; video: string | null }) {
  const media = video ? (
    <video src={video} muted autoPlay loop playsInline className="absolute inset-0 size-full object-cover" />
  ) : image ? (
    <PickedPreview image={image} sizes="340px" />
  ) : k === "gateway" ? (
    <span className="absolute inset-0 grid place-items-center bg-[linear-gradient(160deg,#141708,#0b0c0d)]">
      <L4Mark className="h-[38%] w-auto opacity-25" />
    </span>
  ) : null;

  if (k === "site" && d.kind === "banner")
    return (
      <div className={cn("rounded-2xl border p-4", d.accent ? "border-accent-400/30 bg-[radial-gradient(120%_90%_at_100%_0%,rgb(195_239_46/0.22),transparent_60%),linear-gradient(160deg,#151a08,#0d0e0f)]" : "border-white/[0.08] bg-white/[0.03]")}>
        <span className="flex items-center justify-between">
          <span className={cn("grid size-9 place-items-center rounded-xl", d.accent ? "bg-accent-400 text-on-accent" : "bg-white/[0.06] text-white/80")}>
            <Megaphone className="size-4" />
          </span>
          <span className={cn("font-mono text-[9.5px] tracking-[0.14em] uppercase", d.accent ? "text-accent-300" : "text-white/40")}>{d.label}</span>
        </span>
        <span className="mt-4 block text-[15px] font-semibold">{d.title || "Title"}</span>
        <span className="mt-1 block text-[12px] text-white/50">{d.text}</span>
        <span className={cn("mt-4 inline-flex h-8 items-center rounded-lg px-3 text-[12px] font-semibold", d.accent ? "bg-accent-400 text-on-accent" : "border border-white/12")}>{d.cta}</span>
      </div>
    );

  return (
    <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0e0f10]">
      <span className={cn("relative block overflow-hidden bg-ink-900", k === "site" ? "aspect-[16/10]" : "aspect-video")}>
        {media}
        <span className="absolute top-2.5 left-2.5 rounded-md bg-black/60 px-1.5 py-0.5 font-mono text-[9.5px] tracking-[0.12em] text-white/80 uppercase">{d.label}</span>
      </span>
      <span className="block p-4">
        <span className="block text-[14.5px] font-semibold">{d.title || "Title"}</span>
        {d.text && <span className="mt-1 block text-[12px] text-white/50">{d.text}</span>}
        <span className="mt-3 inline-flex text-[12px] font-semibold text-accent-300">{d.cta} ↗</span>
      </span>
    </div>
  );
}
