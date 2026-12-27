import Image from "next/image";
import { ArrowUpRight, Crown, Megaphone, MessageCircle } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { mediaSrc } from "@/lib/media";
import type { SitePromo } from "@/lib/promo-rules";
import { cn } from "@/lib/utils";
import { PromoSlot } from "./promo-track";

/**
 * Sponsor cards + promo banners (client, 8 Dec). Bade screens pe source page ki right column mein
 * sticky rail; chhote screens pe pack list ke neeche ek side-scroll strip.
 * Kaunsa card dikhe, kis order mein: admin panel → Sponsors & ads (site_promos, Phase 6). Views + clicks gine jaate hain.
 */
export function PromoRail({ promos, layout }: { promos: SitePromo[]; layout: "rail" | "strip" }) {
  if (!promos.length) return null;
  const strip = layout === "strip";
  return (
    <aside aria-label="Sponsors and promotions" className={cn(strip ? "" : "space-y-3")}>
      <p className="mb-3 flex items-center gap-2 px-0.5 font-mono text-[10px] tracking-[0.16em] text-white/35 uppercase">
        <span className="size-1 rounded-full bg-accent-400/70" /> Partners & updates
      </p>
      <div className={cn(strip ? "no-scrollbar -mx-(--gutter) flex snap-x gap-3 overflow-x-auto px-(--gutter)" : "space-y-3")}>
        {promos.map((p, i) => (
          <PromoSlot key={p.id} k="site" id={p.id} className={cn("cfr-card", strip && "w-[78vw] max-w-[320px] shrink-0 snap-start")} style={{ ["--i" as string]: i }}>
            {p.kind === "sponsor" ? <SponsorCard p={p} /> : <BannerCard p={p} />}
          </PromoSlot>
        ))}
      </div>
      {!strip && <p className="px-0.5 pt-1 text-[11px] leading-snug text-white/30">Sponsors help keep every pack free.</p>}
    </aside>
  );
}

/** Bahar ka sponsor: badi image / video, label, CTA */
function SponsorCard({ p }: { p: SitePromo }) {
  return (
    <a
      href={p.href}
      target={p.href.startsWith("http") ? "_blank" : undefined}
      rel="sponsored noopener"
      className="cfr-sponsor group relative block h-full overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0e0f10]"
    >
      <span suppressHydrationWarning className="img-skeleton relative block aspect-[16/10] overflow-hidden">
        {p.video ? (
          <video src={p.video} poster={(p.image && mediaSrc(p.image, 640)) || p.image || undefined} autoPlay muted loop playsInline className="absolute inset-0 size-full object-cover" />
        ) : (
          p.image && <Image src={p.image} alt="" fill sizes="320px" className="cfr-img object-cover" />
        )}
        <span className="absolute inset-0 bg-gradient-to-t from-[#0e0f10] via-[#0e0f10]/20 to-transparent" />
        <span className="absolute top-2.5 left-2.5 rounded-md bg-black/55 px-1.5 py-0.5 font-mono text-[9.5px] tracking-[0.12em] text-white/75 uppercase backdrop-blur-sm">
          {p.label}
        </span>
      </span>
      <span className="relative -mt-6 block px-4 pb-4">
        <span className="block text-[14.5px] leading-snug font-semibold text-white">{p.title}</span>
        <span className="mt-1 block text-[12px] leading-snug text-white/50">{p.text}</span>
        <span className="mt-3 inline-flex items-center gap-1 text-[12px] font-semibold text-accent-300 transition-colors group-hover:text-accent-200">
          {p.cta} <ArrowUpRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </span>
      </span>
    </a>
  );
}

/** L4 ka apna promo: "accent" wala (Premium) lime gradient mein, baaki halka glass */
function BannerCard({ p }: { p: SitePromo }) {
  const premium = p.accent;
  const Icon = premium ? Crown : /discord/i.test(p.href) ? MessageCircle : Megaphone;
  // Apna page = IntentLink (prefetch), bahar ka link = nayi tab
  const Tag = p.href.startsWith("/") ? Link : "a";
  return (
    <Tag
      href={p.href}
      {...(Tag === "a" && p.href.startsWith("http") ? { target: "_blank", rel: "noopener" } : {})}
      className={cn(
        "cfr-banner group relative flex h-full flex-col overflow-hidden rounded-2xl border p-4",
        premium
          ? "border-accent-400/30 bg-[radial-gradient(120%_90%_at_100%_0%,rgb(195_239_46/0.22),transparent_60%),linear-gradient(160deg,#151a08,#0d0e0f)]"
          : "border-white/[0.08] bg-[linear-gradient(160deg,rgb(255_255_255/0.045),rgb(255_255_255/0.01))]",
      )}
    >
      <span className="flex items-center justify-between">
        <span className={cn("grid size-9 place-items-center rounded-xl", premium ? "bg-accent-400 text-on-accent" : "bg-white/[0.06] text-white/80")}>
          <Icon className="size-4" />
        </span>
        <span className={cn("font-mono text-[9.5px] tracking-[0.14em] uppercase", premium ? "text-accent-300" : "text-white/40")}>{p.label}</span>
      </span>
      <span className="mt-4 block text-[15px] leading-snug font-semibold text-white">{p.title}</span>
      <span className="mt-1 block text-[12px] leading-snug text-white/50">{p.text}</span>
      <span
        className={cn(
          "mt-4 inline-flex h-8 w-fit items-center gap-1.5 rounded-lg px-3 text-[12px] font-semibold transition-colors",
          premium ? "bg-accent-400 text-on-accent group-hover:bg-accent-300" : "border border-white/12 text-white/85 group-hover:border-white/30",
        )}
      >
        {p.cta}
      </span>
      {premium && <span aria-hidden className="cfr-shine" />}
    </Tag>
  );
}
