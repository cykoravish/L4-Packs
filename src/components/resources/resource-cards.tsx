import Image from "next/image";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { ArrowUpRight } from "lucide-react";
import { pictures, resources, voiceLines, waveform, type Resource } from "@/lib/mock-resources";
import { ResourceIcon } from "@/components/ui/category-icon";
import { cn, formatCount } from "@/lib/utils";

const units = { "voice-lines": "lines", music: "tracks", sfx: "sounds", pictures: "pictures" } as const;

/** Music / SFX / Voice lines / Pictures ke bade cards (resources hub + homepage) */
export function ResourceCards({ className }: { className?: string }) {
  return (
    <ul className={cn("grid gap-3 sm:grid-cols-2", className)}>
      {resources.map((r) => (
        <li key={r.id}>
          <ResourceCard resource={r} />
        </li>
      ))}
    </ul>
  );
}

function ResourceCard({ resource: r }: { resource: Resource }) {
  return (
    <Link
      href={r.href}
      className="group/res relative flex h-full min-h-[168px] flex-col overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-br from-white/[0.05] to-white/[0.01] p-5 transition-[border-color,translate,box-shadow] duration-500 ease-(--ease-out-expo) outline-none hover:-translate-y-1 hover:border-accent-400/30 hover:shadow-[0_24px_50px_-28px_rgb(0_0_0/0.95)] focus-visible:ring-2 focus-visible:ring-accent-400"
    >
      {/* hover pe card ke corner se halki lime roshni */}
      <span
        aria-hidden
        className="pointer-events-none absolute -top-24 -right-24 size-56 rounded-full bg-accent-400/10 opacity-0 blur-3xl transition-opacity duration-700 group-hover/res:opacity-100"
      />

      <div className="flex items-start justify-between gap-4">
        <span className="grid size-11 place-items-center rounded-2xl bg-white/[0.06] text-white/80 ring-1 ring-white/10 transition-colors duration-300 group-hover/res:text-accent-300">
          <ResourceIcon id={r.id} className="size-5" />
        </span>
        <span className="grid size-8 place-items-center rounded-full border border-white/10 text-white/60 transition-all duration-500 ease-(--ease-spring) group-hover/res:rotate-45 group-hover/res:border-transparent group-hover/res:bg-accent-400 group-hover/res:text-on-accent">
          <ArrowUpRight className="size-4" />
        </span>
      </div>

      <div className="mt-auto pt-6">
        <Preview id={r.id} />
        <p className="mt-4 flex items-baseline gap-2.5">
          <span className="text-[17px] font-bold text-white">{r.label}</span>
          <span className="font-mono text-[11px] text-white/40">
            {formatCount(r.count)} {units[r.id]}
          </span>
        </p>
        <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-white/50">{r.description}</p>
      </div>
    </Link>
  );
}

/** Har card ka chhota visual: audio ke liye waveform, voice lines ke liye chehre, pictures ke liye thumbnails */
function Preview({ id }: { id: Resource["id"] }) {
  if (id === "music" || id === "sfx") {
    const bars = waveform(`card-${id}`, id === "music" ? 40 : 28);
    return (
      <span aria-hidden className="flex h-8 items-center gap-[3px] text-white/20 transition-colors duration-500 group-hover/res:text-accent-300/70">
        {bars.map((h, i) => (
          <span
            key={i}
            className="w-[3px] rounded-full bg-current transition-[height] duration-500 ease-(--ease-out-expo)"
            style={{ height: `${Math.round(h * 100)}%` }}
          />
        ))}
      </span>
    );
  }
  if (id === "voice-lines") {
    const faces = [...new Map(voiceLines.filter((v) => v.image).map((v) => [v.image, v])).values()].slice(0, 5);
    return (
      <span aria-hidden className="flex -space-x-2.5">
        {faces.map((v) => (
          <span key={v.id} className="relative size-8 overflow-hidden rounded-full ring-2 ring-ink-900">
            <Image src={v.image!} alt="" fill sizes="32px" quality={60} className="object-cover object-top" />
          </span>
        ))}
      </span>
    );
  }
  return (
    <span aria-hidden className="flex gap-1.5">
      {pictures.slice(0, 4).map((p, i) => (
        <span
          key={p.id}
          className="relative h-8 w-12 overflow-hidden rounded-md ring-1 ring-white/10 transition-transform duration-500 ease-(--ease-out-expo) group-hover/res:-translate-y-0.5"
          style={{ transitionDelay: `${i * 40}ms` }}
        >
          <Image src={p.image} alt="" fill sizes="48px" quality={50} className="object-cover" />
        </span>
      ))}
    </span>
  );
}
