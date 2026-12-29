import Image from "next/image";
import { ChevronDown, ChevronRight, MessageSquarePlus } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { posterFrameClass } from "@/components/ui/poster-frame";
import { StatusBadge } from "@/components/ui/badges";
import type { Category, Credit, Source } from "@/lib/catalog";
import { personRoles, type PersonRole } from "@/lib/source-info";
import { cn, formatCount, statLabel } from "@/lib/utils";
import { CastStrip } from "./cast-strip";
import { QuickEditTitle } from "./quick-edit-button";

/** Cast ke upar chips mein: kaun banane wale hain. Baaki (cast, voice) strip mein */
const makers: [PersonRole, string][] = [
  ["director", "Directed by"],
  ["creator", "Created by"],
  ["studio", "Studio"],
];

/**
 * Title page ka upar ka hissa (client, 27 Dec): saaf dikhta backdrop, chhota poster + naam, ek line facts, chhota
 * overview + "More info", banane walon ke chips aur cast. Sponsor yahan nahi: packs ke bagal wali rail mein.
 */
export function TitleHeader({ source, category, packs, characters, qualities, updated, blurb, credits }: { source: Source; category: Category; packs: number; characters: number; qualities: string; updated: string; blurb: string; credits: Credit[] }) {
  const cast = credits.filter((c) => c.role === "cast" || c.role === "voice");
  const by = makers.map(([role, label]) => ({ label, people: credits.filter((c) => c.role === role) })).filter((m) => m.people.length);
  const facts = [
    !category.people && source.year ? String(source.year) : null,
    <Link key="c" href={category.href} className="hover:text-accent-300">{category.label}</Link>,
    source.genres.slice(0, 3).join(", ") || null,
    `${packs} ${statLabel(packs, "packs")}`,
    `${characters} ${statLabel(characters, category.groupLabel.toLowerCase())}`,
    `${formatCount(source.downloads)} ${statLabel(source.downloads, "downloads")}`,
  ].filter(Boolean);
  const more = [
    ["Quality", qualities],
    ["Last pack", updated],
    [category.people ? "Active since" : "Year", source.year],
    ["Genres", source.genres.join(", ")],
  ].filter(([, v]) => v) as [string, string][];

  return (
    <header className="relative isolate">
      {/* Backdrop saaf dikhe (client §05), par naam ke peeche itna gehra ki padhne mein dikkat na ho */}
      <div aria-hidden className="absolute inset-x-0 -top-14 -z-10 h-[430px] overflow-hidden sm:h-[540px]">
        {category.ambient ? (
          <Image src={source.poster} alt="" fill sizes="640px" quality={50} className="scale-125 object-cover opacity-60 blur-2xl saturate-125" />
        ) : (
          <Image src={source.backdrop} alt="" fill preload sizes="100vw" quality={70} className="object-cover object-[50%_25%] opacity-75" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#08090a] via-[#08090a]/55 to-[#08090a]/25" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#08090a]/70 to-transparent to-70%" />
      </div>

      <div className="shell pt-20 sm:pt-36 lg:pt-44">
        <div className="cfh-in grid grid-cols-[104px_minmax(0,1fr)] items-end gap-x-4 gap-y-5 sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-x-7 lg:grid-cols-[176px_minmax(0,1fr)]">
          <div data-tilt className="sm:row-span-2">
            {/* Card ke click pe usi naam se poster yahan tak "udta" hai (MorphLayer) */}
            <div
              suppressHydrationWarning
              style={{ viewTransitionName: `poster-${source.slug}`, viewTransitionClass: "morph" } as React.CSSProperties}
              className={cn(posterFrameClass("card"), "rounded-2xl shadow-[0_30px_60px_-24px_rgb(0_0_0/0.9)]")}
            >
              <Image src={source.poster} alt={`${source.title} poster`} fill preload sizes="176px" className={cn("poster-img object-cover", category.people && "object-top")} />
              <div className="poster-glare" />
              <div className="poster-edge" />
            </div>
          </div>

          <div className="min-w-0">
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-white/60">
              <Link href="/" className="hover:text-white">Home</Link>
              <ChevronRight className="size-3.5" />
              <Link href={category.href} className="hover:text-white">{category.plural}</Link>
            </nav>
            <h1 className="live-head mt-2.5 font-display text-[clamp(1.75rem,4.4vw,3.6rem)] leading-[0.98] font-extrabold tracking-[-0.04em] text-balance wrap-anywhere">{source.title}</h1>
            <p className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[13px] text-white/75 sm:text-[13.5px]">
              {source.status && <StatusBadge status={source.status} />}
              {facts.map((f, i) => (
                <span key={i} className="flex items-center gap-2.5">
                  {f}
                  {i < facts.length - 1 && <span aria-hidden className="size-[3px] rounded-full bg-white/35" />}
                </span>
              ))}
            </p>
          </div>

          <div className="col-span-2 min-w-0 sm:col-span-1 sm:col-start-2">
            {/* Bina JS: band ho toh 2 line, kholo toh poora + baaki facts */}
            <details className="group/more max-w-3xl">
              <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                <span className="line-clamp-2 text-[14.5px] leading-relaxed text-white/70 group-open/more:line-clamp-none">{blurb}</span>
                <span className="mt-1 inline-flex min-h-9 items-center gap-1 text-[13px] font-medium text-white hover:text-accent-300">
                  <span className="group-open/more:hidden">More info</span>
                  <span className="hidden group-open/more:inline">Less</span>
                  <ChevronDown className="size-3.5 transition-transform group-open/more:rotate-180" />
                </span>
              </summary>
              <dl className="mt-2 flex flex-wrap gap-x-9 gap-y-3 text-[13px]">
                {more.map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-white/45">{label}</dt>
                    <dd className="mt-0.5 text-white/85">{value}</dd>
                  </div>
                ))}
              </dl>
            </details>

            <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-[13px]">
              {by.map((m) => (
                <p key={m.label} className="flex flex-wrap items-center gap-1.5 text-white/45">
                  {m.label}
                  {m.people.slice(0, 3).map((p) => (
                    <Link key={p.slug} href={`/people/${p.slug}`} className="inline-flex min-h-8 items-center rounded-full border border-white/12 bg-[#0c0d0e]/70 px-3 text-white/85 transition-colors hover:border-accent-400/60 hover:text-accent-200">
                      {p.name}
                    </Link>
                  ))}
                </p>
              ))}
              <Link href={`/request?q=${encodeURIComponent(source.title)}`} className="inline-flex min-h-9 items-center gap-1.5 text-white/70 hover:text-accent-300">
                <MessageSquarePlus className="size-3.5" /> Missing {category.people ? "a moment" : "a character"}? Request it
              </Link>
              <QuickEditTitle slug={source.slug} />
            </div>
          </div>
        </div>

        {cast.length > 0 && (
          <div className="cfh-in mt-7 [animation-delay:80ms]">
            <CastStrip
              title={cast.every((c) => c.role === "voice") ? "Voice cast" : "Cast"}
              people={cast.map((c) => ({ slug: c.slug, name: c.name, image: c.image, note: c.character || personRoles[c.role] }))}
            />
          </div>
        )}
      </div>
    </header>
  );
}
