import Image from "next/image";
import { ChevronDown, ChevronRight, MessageSquarePlus } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { posterFrameClass } from "@/components/ui/poster-frame";
import { StatusBadge } from "@/components/ui/badges";
import { wideArt, type Category, type Credit, type Source } from "@/lib/catalog";
import { BACKDROP_SIZES } from "@/lib/seo";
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

/** Label + value. Khaali value wali line nahi dikhti */
export type TitleInfo = [label: string, value: string][];

/** Backdrop saaf dikhe (client §05), par naam ke peeche itna gehra ki padhne mein dikkat na ho */
export function TitleBackdrop({ source, category }: { source: Source; category: Category }) {
  const wide = wideArt(source, category);
  return (
    <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[430px] overflow-hidden sm:h-[540px] lg:-top-5">
      {!wide ? (
        <Image src={source.poster} alt="" fill sizes="160px" quality={50} className="scale-125 object-cover opacity-60 blur-2xl saturate-125" />
      ) : (
        <Image src={wide} alt="" fill preload sizes={BACKDROP_SIZES} quality={70} className="object-cover object-[50%_25%] opacity-75" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-[#08090a] via-[#08090a]/55 to-[#08090a]/25" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#08090a]/70 to-transparent to-70%" />
    </div>
  );
}

/** Poster, aur desktop pe uske neeche saari details. Desktop pe packs ke saath neeche chalta hai */
export function TitleAside({ source, category, info }: { source: Source; category: Category; info: TitleInfo }) {
  return (
    <aside className="cfh-in sm:max-lg:row-span-2 [@media(min-width:64rem)_and_(min-height:820px)]:sticky [@media(min-width:64rem)_and_(min-height:820px)]:top-(--stick)">
      <div data-tilt>
        {/* Card ke click pe usi naam se poster yahan tak "udta" hai (MorphLayer) */}
        <div
          suppressHydrationWarning
          style={{ viewTransitionName: `poster-${source.slug}`, viewTransitionClass: "morph" } as React.CSSProperties}
          className={cn(posterFrameClass("card"), "rounded-2xl shadow-[0_30px_60px_-24px_rgb(0_0_0/0.9)]")}
        >
          <Image src={source.poster} alt={`${source.title} poster`} fill preload sizes="(min-width: 1536px) 272px, (min-width: 1024px) 232px, 150px" className={cn("poster-img object-cover", category.people && "object-top")} />
          <div className="poster-glare" />
          <div className="poster-edge" />
          {/* Status sirf poster pe (client, 29 Dec). Phone ka poster chhota hai: bina nishaan, taaki badge kate nahi */}
          {source.status && <StatusBadge status={source.status} className="absolute top-1.5 left-1.5 max-sm:px-1.5 max-sm:text-[10px] max-sm:[&>svg]:hidden lg:top-2.5 lg:left-2.5" />}
        </div>
      </div>
      <dl className="mt-5 hidden divide-y divide-white/[0.08] text-[13.5px] lg:block">
        {info.map(
          ([label, value]) =>
            value && (
              <div key={label} className="flex items-baseline justify-between gap-4 py-2">
                <dt className="shrink-0 text-white/50">{label}</dt>
                <dd className="min-w-0 text-right text-white/90 wrap-anywhere">{label === "Category" ? <Link href={category.href} className="hover:text-accent-300">{value}</Link> : value}</dd>
              </div>
            ),
        )}
      </dl>
    </aside>
  );
}

/** Naam, ek line facts (phone), overview, banane walon ke chips aur cast */
export function TitleIntro({ source, category, packs, characters, info, blurb, credits }: { source: Source; category: Category; packs: number; characters: number; info: TitleInfo; blurb: string; credits: Credit[] }) {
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
  const more = info.filter(([label, value]) => value && ["Quality", "Last pack", "Active since", "Year", "Genres"].includes(label));

  return (
    <>
      <div className="cfh-in min-w-0">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-white/60">
          <Link href="/" className="hover:text-white">Home</Link>
          <ChevronRight className="size-3.5" />
          <Link href={category.href} className="hover:text-white">{category.plural}</Link>
        </nav>
        <h1 className="live-head mt-2.5 font-display text-[clamp(1.75rem,4.4vw,3.6rem)] leading-[0.98] font-extrabold tracking-[-0.04em] text-balance wrap-anywhere">{source.title}</h1>
        {/* Desktop pe yahi sab poster ke neeche hai */}
        <p className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[13px] text-white/75 sm:text-[13.5px] lg:hidden">
          {facts.map((f, i) => (
            <span key={i} className="flex items-center gap-2.5">
              {f}
              {i < facts.length - 1 && <span aria-hidden className="size-[3px] rounded-full bg-white/35" />}
            </span>
          ))}
        </p>
      </div>

      <div className="cfh-in col-span-2 min-w-0 sm:col-span-1 sm:col-start-2 lg:mt-4">
        <p className="hidden max-w-3xl text-[15px] leading-relaxed text-white/75 lg:block">{blurb}</p>
        {/* Bina JS: band ho toh 2 line, kholo toh poora + baaki facts */}
        <details className="group/more max-w-3xl lg:hidden">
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

        <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-[13px] lg:mt-4">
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

      {cast.length > 0 && (
        <div className="cfh-in col-span-2 mt-2 min-w-0 [animation-delay:80ms] lg:mt-7">
          <CastStrip
            title={cast.every((c) => c.role === "voice") ? "Voice cast" : "Cast"}
            people={cast.map((c) => ({ slug: c.slug, name: c.name, image: c.image, note: c.character || personRoles[c.role] }))}
          />
        </div>
      )}
    </>
  );
}
