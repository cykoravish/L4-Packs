"use client";

import { useState } from "react";
import Image from "next/image";
import { ImagePlus } from "lucide-react";
import { checkFile, type PickedImage } from "@/lib/image-tools";
import { cn } from "@/lib/utils";

/** Chuni hui image ka preview: saved = hamare CDN se, nayi = seedha file / dusri site se */
export function PickedPreview({ image, sizes }: { image: NonNullable<PickedImage>; sizes: string }) {
  if (image.kind === "saved") return <Image src={image.src} alt="" fill sizes={sizes} className="object-cover" />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={image.kind === "file" ? image.preview : image.url} alt="" referrerPolicy="no-referrer" className="absolute inset-0 size-full object-cover" />;
}

/** Image chunna: click ya drag. Upload form save hone pe hota hai (lib/image-tools.ts), yahan sirf preview. */
export function ImageField({
  label,
  hint,
  value,
  onChange,
  frame,
  sizes = "300px",
}: {
  label: string;
  hint?: string;
  value: PickedImage;
  onChange: (v: PickedImage) => void;
  /** Frame ka aspect + width, jaise "aspect-[2/3] w-40" */
  frame: string;
  sizes?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);

  const pick = (file: File | undefined) => {
    if (!file) return;
    const problem = checkFile(file);
    setError(problem);
    if (!problem) onChange({ kind: "file", file, preview: URL.createObjectURL(file) });
  };

  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[12.5px]">
        <span className="font-medium text-white/75">{label}</span>
        {value && (
          <button type="button" onClick={() => onChange(null)} className="text-white/50 hover:text-white">
            Remove
          </button>
        )}
      </div>
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          pick(e.dataTransfer.files[0]);
        }}
        className={cn(
          "group relative block cursor-pointer overflow-hidden rounded-xl border bg-[#0f1011] transition-colors focus-within:border-accent-400/60",
          over ? "border-accent-400" : value ? "border-white/10" : "border-dashed border-white/15 hover:border-white/30",
          frame,
        )}
      >
        {value ? (
          <>
            <PickedPreview image={value} sizes={sizes} />
            <span className="absolute inset-x-0 bottom-0 bg-ink-950/80 py-1.5 text-center text-[12px] text-white/85">Replace</span>
          </>
        ) : (
          <span className="absolute inset-0 grid place-content-center justify-items-center gap-1.5 p-3 text-center text-[12px] leading-snug text-white/50">
            <ImagePlus className="size-5 text-white/40" />
            Choose or drop an image
          </span>
        )}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          aria-label={label}
          className="sr-only"
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = ""; // wahi file dobara chunne pe bhi onChange aaye
          }}
        />
      </label>
      {(error || hint) && (
        <p role={error ? "alert" : undefined} className={cn("mt-1.5 text-[11.5px] leading-snug", error ? "text-rose-200" : "text-white/45")}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
