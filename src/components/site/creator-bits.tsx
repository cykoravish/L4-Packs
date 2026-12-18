import { BadgeCheck } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { L4Mark } from "@/components/ui/l4-mark";
import { creatorRoleLabel, type Creator } from "@/lib/catalog";
import { cn, formatCount } from "@/lib/utils";

/**
 * Creators ke chhote pieces (12 Dec, client point 5): card = avatar, naam, role, verified badge,
 * total packs, total downloads. Bas itna (no socials / followers / likes, client ne mana kiya).
 */

/** L4 Team = L4 mark, baaki = Discord avatar, woh na ho toh rang + pehla akshar */
export function CreatorAvatar({ creator, className }: { creator: Pick<Creator, "role" | "name" | "image" | "hue">; className?: string }) {
  if (creator.role === "official") {
    return (
      <span className={cn("grid shrink-0 place-items-center rounded-full bg-[#101210] ring-1 ring-accent-400/40", className)}>
        <L4Mark className="h-[42%] w-auto" />
      </span>
    );
  }
  if (creator.image) {
    return (
      // Discord CDN ki chhoti image: next/image ki zaroorat nahi
      // eslint-disable-next-line @next/next/no-img-element
      <img src={creator.image} alt="" loading="lazy" className={cn("shrink-0 rounded-full bg-ink-800 object-cover", className)} />
    );
  }
  return (
    <span
      style={{
        background: `radial-gradient(120% 120% at 30% 20%, oklch(0.78 0.14 ${creator.hue}), oklch(0.42 0.12 ${creator.hue + 30}))`,
      }}
      className={cn("grid shrink-0 place-items-center rounded-full font-display font-extrabold text-black/70 uppercase", className)}
    >
      <span className="text-[0.42em] leading-none">{creator.name.replace(/[^a-z0-9]/gi, "").slice(0, 1)}</span>
    </span>
  );
}

export function VerifiedBadge({ className }: { className?: string }) {
  return <BadgeCheck aria-label="Verified creator" className={cn("shrink-0 fill-accent-400 text-[#0b0c0d]", className)} />;
}

export function RoleChip({ creator }: { creator: Pick<Creator, "role"> }) {
  return (
    <span
      className={cn(
        "rounded-md px-1.5 py-0.5 font-mono text-[10px] tracking-[0.08em] uppercase",
        creator.role === "creator" ? "bg-white/[0.06] text-white/55" : "bg-accent-400/12 text-accent-300",
      )}
    >
      {creatorRoleLabel[creator.role]}
    </span>
  );
}

export function CreatorCard({ creator, rank }: { creator: Creator; rank?: number }) {
  const t = creator;
  return (
    <Link
      href={`/creators/${creator.slug}`}
      className="group flex items-center gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 transition-colors hover:border-accent-400/40 hover:bg-white/[0.035]"
    >
      <span className="relative">
        <CreatorAvatar creator={creator} className="size-14 text-[56px] transition-transform duration-500 group-hover:scale-105" />
        {rank !== undefined && (
          <span className="absolute -top-1 -left-1 grid size-5 place-items-center rounded-full bg-[#0b0c0d] font-mono text-[10px] text-white/70 ring-1 ring-white/15">
            {rank}
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-[15px] font-semibold text-white">{creator.name}</span>
          {creator.verified && <VerifiedBadge className="size-4" />}
        </span>
        <span className="mt-1 flex">
          <RoleChip creator={creator} />
        </span>
        <span className="mt-2.5 flex gap-4 font-mono text-[11px] text-white/45">
          <span>
            <span className="text-white/85">{formatCount(t.packs)}</span> packs
          </span>
          {t.kit > 0 && (
            <span>
              <span className="text-white/85">{formatCount(t.kit)}</span> kit
            </span>
          )}
          <span>
            <span className="text-white/85">{formatCount(t.downloads)}</span> downloads
          </span>
        </span>
      </span>
    </Link>
  );
}

/** "Cut by X": pack ka creator profile ho toh uska link (+ verified tick), warna sirf naam. `badge` = tick */
export function CreditLink({ name, slug, className, badge = true }: { name: string; slug: string | null; className?: string; badge?: boolean }) {
  if (!slug) return <span className={className}>{name}</span>;
  return (
    <Link href={`/creators/${slug}`} prefetch={false} className={cn("inline-flex items-center gap-1 hover:text-accent-200", className)}>
      {name}
      {badge && <VerifiedBadge className="size-3.5" />}
    </Link>
  );
}
