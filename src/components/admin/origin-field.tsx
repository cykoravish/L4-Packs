"use client";

import { Check } from "lucide-react";
import { Field, input } from "@/components/site/form-bits";
import { OriginIcon } from "@/components/ui/badges";
import { ORIGIN_MAX, originLink, originPlatforms, type OriginInput, type OriginPlatform } from "@/lib/pack-rules";
import { cn } from "@/lib/utils";

// 16px phone pe: isse chhota ho toh iPhone input pe zoom kar deta hai
const field = cn(input, "text-[16px] sm:text-[14px]");
const empty: OriginInput = { platform: null, creator: "", link: "", rights: false };
const examples: Record<OriginPlatform, string> = {
  instagram: "https://www.instagram.com/…",
  discord: "https://discord.gg/…",
  telegram: "https://t.me/…",
  youtube: "https://www.youtube.com/…",
  other: "https://…",
};

/**
 * Kisi aur ka content, uski ijazat se (client, 30 Dec): platform, asli creator, link. Upload form, bulk aur quick edit teeno mein.
 * null = apna content. Uploader ka apna credit isse nahi badalta.
 */
export function OriginField({ value, onChange, many = false, className }: { value: OriginInput | null; onChange: (v: OriginInput | null) => void; /** Bulk: ek hi credit sab videos pe */ many?: boolean; className?: string }) {
  const set = (next: Partial<OriginInput>) => onChange({ ...(value ?? empty), ...next });
  const wrong = value?.platform && value.link.trim() !== "" && !originLink(value.platform, value.link);
  const pick = "inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-[13px] transition-colors";
  return (
    <div role="group" aria-label="Original creator" className={cn("min-w-0 rounded-xl border border-white/[0.08] bg-white/[0.015] p-3.5 sm:p-4", className)}>
      <label className="flex cursor-pointer items-start gap-2.5 text-[13px] leading-snug text-white/90">
        <input type="checkbox" checked={value !== null} onChange={(e) => onChange(e.target.checked ? empty : null)} className="mt-px size-4.5 shrink-0 accent-accent-400" />
        <span>
          {many ? "These were made by someone else" : "This was made by someone else"}
          <span className="mt-0.5 block text-[12px] text-white/50">Credit the original creator. Your own name stays on the {many ? "uploads" : "upload"} too.</span>
        </span>
      </label>
      {value && (
        <div className="mt-4 space-y-4">
          <div>
            <p className="mb-1.5 text-[12.5px] font-medium text-white/75">Where is the original from?</p>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(originPlatforms) as OriginPlatform[]).map((p) => {
                const on = value.platform === p;
                return (
                  <button key={p} type="button" aria-pressed={on} onClick={() => set({ platform: p })} className={cn(pick, on ? "border-accent-400/60 bg-accent-400/[0.09] text-white" : "border-white/10 text-white/65 hover:border-white/25 hover:text-white")}>
                    <OriginIcon platform={p} className="size-4" />
                    {originPlatforms[p]}
                    {on && <Check className="size-3.5 text-accent-300" />}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <Field label="Original creator">
              <input value={value.creator} onChange={(e) => set({ creator: e.target.value })} maxLength={ORIGIN_MAX} placeholder="Name or @username" className={field} />
            </Field>
            <Field label="Link to the original" hint={wrong ? (value.platform === "other" ? "This doesn't look like a link." : `This isn't a link from ${originPlatforms[value.platform!]}.`) : "Optional. Add it if there is one."}>
              <input inputMode="url" value={value.link} onChange={(e) => set({ link: e.target.value })} maxLength={500} placeholder={examples[value.platform ?? "other"]} className={cn(field, wrong && "border-rose-400/50")} />
            </Field>
          </div>
          <label className="flex cursor-pointer items-start gap-2.5 text-[13px] leading-snug text-white/85">
            <input type="checkbox" checked={value.rights} onChange={(e) => set({ rights: e.target.checked })} className="mt-px size-4.5 shrink-0 accent-accent-400" />
            The original creator gave me permission to share {many ? "these" : "this"}.
          </label>
        </div>
      )}
    </div>
  );
}
