import Image from "next/image";
import { ArrowRight, Search } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { L4Mark } from "@/components/ui/l4-mark";
import { POSTER_SIZES } from "@/components/ui/poster-card";
import { getCategory, getSource, packsForSource, siteStats, type Pack, type PackRequest, type Source } from "@/lib/mock-data";
import { cn, formatCount } from "@/lib/utils";
import { LabMobileMenu } from "../mobile-menu";

const pad = (n: number) => String(n).padStart(2, "0");

/* ---------------- Header: hero ke upar, beech mein logo ---------------- */

export function CineHeader() {
  const left = [
    ["Library", "/anime"],
    ["Trending", "/trending"],
    ["New", "/new"],
  ];
  const right = [
    ["Audio", "/resources"],
    ["Tutorials", "/lab/b#index"],
    ["Request", "/request"],
  ];
  const linkCls = "text-[13px] text-white/70 transition-colors hover:text-white";
  return (
    <header className="absolute inset-x-0 top-0 z-50">
      <div className="shell flex h-16 items-center justify-between sm:h-20 md:grid md:grid-cols-[1fr_auto_1fr]">
        <nav className="hidden items-center gap-7 md:flex">
          {left.map(([l, h]) => (
            <Link key={l} href={h} className={linkCls}>{l}</Link>
          ))}
        </nav>
        <Link href="/lab/b" aria-label="L4PACKS home" className="flex items-center gap-1.5 justify-self-start md:justify-self-center">
          <L4Mark className="h-7 w-auto" />
          <span className="font-display text-[18px] font-extrabold tracking-[0.04em]">PACKS</span>
        </Link>
        <div className="flex items-center justify-end gap-7">
          <nav className="hidden items-center gap-7 lg:flex">
            {right.map(([l, h]) => (
              <Link key={l} href={h} className={linkCls}>{l}</Link>
            ))}
          </nav>
          <Link href="/search" aria-label="Search" className="grid size-9 place-items-center rounded-full border border-white/15 text-white/80 transition-colors hover:border-white/40">
            <Search className="size-4" />
          </Link>
          <button className="hidden h-9 rounded-full border border-white/15 px-4 text-[12.5px] text-white/85 transition-colors hover:border-accent-400 hover:text-accent-300 sm:block">
            Log in
          </button>
          <LabMobileMenu tone="round" links={[...left, ...right, ["Log in", "#"]] as [string, string][]} />
        </div>
      </div>
    </header>
  );
}

/* ---------------- Stats line ---------------- */

export function CineStats() {
  const items = [`${formatCount(siteStats.titles)} titles`, `${formatCount(siteStats.packs)} packs`, `${siteStats.downloads} downloads`, "New packs every day"];
  return (
    <div className="shell">
      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-y border-white/[0.07] py-4 font-mono text-[11px] tracking-[0.14em] text-white/45 uppercase">
        {items.map((t, i) => (
          <span key={t} className="flex items-center gap-6">
            {i > 0 && <span className="size-1 rounded-full bg-accent-400/60" />}
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Section header (editorial) ---------------- */

export function CineHeading({ kicker, title, text, href, linkLabel = "See all" }: { kicker: string; title: string; text?: string; href?: string; linkLabel?: string }) {
  return (
    <div className="shell flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-xl">
        <p className="font-mono text-[10.5px] tracking-[0.22em] text-accent-300 uppercase">{kicker}</p>
        <h2 className="mt-2 font-display text-[1.9rem] leading-none font-extrabold tracking-[-0.03em] sm:text-[2.3rem]">{title}</h2>
        {text && <p className="mt-2.5 text-[14px] text-white/50">{text}</p>}
      </div>
      {href && (
        <Link href={href} className="group inline-flex items-center gap-2 border-b border-white/20 pb-1 text-[13px] text-white/70 transition-colors hover:border-accent-400 hover:text-white">
          {linkLabel} <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}

/* ---------------- Poster card (2:3, sharp corners, caption below) ---------------- */

export function CineCard({ source, wide = false }: { source: Source; wide?: boolean }) {
  const category = getCategory(source.category);
  return (
    <Link
      href={`/source/${source.slug}`}
      prefetchOnView
      className={cn("cine-card group block shrink-0 snap-start outline-none", wide ? "w-full" : "w-(--poster-w)")}
    >
      <div className="cine-card-frame img-skeleton relative aspect-[2/3] overflow-hidden rounded-[3px] bg-ink-800">
        <Image
          src={source.poster}
          alt={`${source.title} poster`}
          fill
          sizes={wide ? "(min-width: 1024px) 30vw, 60vw" : POSTER_SIZES}
          className={cn("cine-card-img object-cover", category.people && "object-top")}
        />
        {source.status === "new" && (
          <span className="absolute top-0 left-3 bg-accent-400 px-1.5 pt-2 pb-1 font-mono text-[9.5px] font-semibold text-on-accent">NEW</span>
        )}
      </div>
      <p className="mt-3 truncate font-display text-[15px] font-bold tracking-[-0.01em] text-white/90">{source.title}</p>
      <span className="cine-underline mt-1 block h-px w-10 bg-accent-400" />
      <p className="mt-1.5 text-[12px] text-white/45">
        {category.people ? category.label : source.year} · {source.packs} packs
      </p>
    </Link>
  );
}

export function CineRow({ kicker, title, text, href, sources }: { kicker: string; title: string; text?: string; href?: string; sources: Source[] }) {
  return (
    <section>
      <CineHeading kicker={kicker} title={title} text={text} href={href} />
      <div className="no-scrollbar rail-pad mt-7 flex snap-x gap-4 overflow-x-auto pt-2 pb-2 sm:gap-5">
        {sources.map((s) => (
          <CineCard key={s.slug} source={s} />
        ))}
      </div>
    </section>
  );
}

/* ---------------- Editor's pick: asymmetric spread ---------------- */

export function EditorsPick({ pick, also }: { pick: Source; also: Source[] }) {
  const category = getCategory(pick.category);
  // Har character ke packs ginna (list mein dikhane ke liye)
  const byCharacter = new Map<string, number>();
  for (const p of packsForSource(pick.slug)) byCharacter.set(p.character, (byCharacter.get(p.character) ?? 0) + 1);

  return (
    <section className="shell">
      <div className="grid gap-8 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-4">
          <CineCard source={pick} wide />
        </div>
        <div className="flex flex-col lg:col-span-4">
          <p className="font-mono text-[10.5px] tracking-[0.22em] text-accent-300 uppercase">Editor&apos;s pick</p>
          <h2 className="mt-3 font-display text-[2.4rem] leading-[0.95] font-extrabold tracking-[-0.035em]">{pick.title}</h2>
          <p className="mt-2 text-[13px] text-white/45">{category.label} · {pick.year} · {pick.packs} packs</p>
          <p className="mt-5 text-[15px] leading-relaxed text-white/70">
            &ldquo;The packs everyone asked for this week. Every big fight is cut clean and upscaled, ready to drop on your timeline.&rdquo;
          </p>
          <ul className="mt-6 border-t border-white/10">
            {[...byCharacter].slice(0, 5).map(([name, count]) => (
              <li key={name} className="flex items-center justify-between border-b border-white/10 py-2.5 text-[13.5px]">
                <span className="text-white/85">{name}</span>
                <span className="font-mono text-[11px] text-white/40">{count} packs</span>
              </li>
            ))}
          </ul>
          <Link
            href={`/source/${pick.slug}`}
            className="mt-6 inline-flex h-10 w-fit items-center gap-2 rounded-full bg-white px-5 text-[13px] font-semibold text-ink-950 transition-colors hover:bg-accent-300"
          >
            Open {pick.title} <ArrowRight className="size-4" />
          </Link>
        </div>
        <div className="lg:col-span-4">
          <p className="font-mono text-[10.5px] tracking-[0.22em] text-white/45 uppercase">Also this week</p>
          <div className="mt-4 grid grid-cols-2 gap-4">
            {also.slice(0, 4).map((s) => (
              <CineCard key={s.slug} source={s} wide />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Top 10: two-column ranked list ---------------- */

export function TopTen({ sources }: { sources: Source[] }) {
  const max = sources[0]?.downloads ?? 1;
  return (
    <section>
      <CineHeading kicker="The chart" title="Top 10 this week" text="Most downloaded titles over the last seven days." href="/trending" linkLabel="Full chart" />
      <div className="shell mt-8">
        <ol className="grid gap-x-12 border-t border-white/10 md:grid-cols-2 md:[grid-auto-flow:column] md:grid-rows-5">
          {sources.slice(0, 10).map((s, i) => (
            <li key={s.slug}>
              <Link href={`/source/${s.slug}`} className="group flex items-center gap-4 border-b border-white/10 py-3">
                <span className={cn("w-9 font-display text-[1.6rem] font-extrabold tracking-[-0.04em]", i < 3 ? "text-accent-300" : "text-white/30")}>
                  {pad(i + 1)}
                </span>
                <span className="img-skeleton relative h-[66px] w-11 shrink-0 overflow-hidden rounded-[2px] bg-ink-800">
                  <Image src={s.poster} alt="" fill sizes="96px" className="object-cover transition-transform duration-500 group-hover:scale-110" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium text-white/90 transition-colors group-hover:text-accent-200">{s.title}</span>
                  <span className="mt-1.5 flex items-center gap-3">
                    <span className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                      <span className="block h-full rounded-full bg-white/40 transition-colors group-hover:bg-accent-400" style={{ width: `${(s.downloads / max) * 100}%` }} />
                    </span>
                    <span className="w-14 text-right font-mono text-[10.5px] text-white/40">{formatCount(s.downloads)}</span>
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ---------------- Characters in focus: tall portraits ---------------- */

export function CharactersInFocus({ packs }: { packs: Pack[] }) {
  return (
    <section>
      <CineHeading kicker="In focus" title="Characters of the week" text="Fresh packs for the faces your edits are built around." href="/packs" linkLabel="All packs" />
      <div className="no-scrollbar rail-pad mt-7 flex snap-x gap-4 overflow-x-auto pb-2 sm:gap-5">
        {packs.map((p, i) => {
          const source = getSource(p.sourceSlug);
          return (
            <Link key={p.id} href={`/pack/${p.id}`} prefetchOnView className="cine-card group block w-[clamp(180px,16vw,280px)] shrink-0 snap-start">
              <div className="cine-card-frame img-skeleton relative aspect-[2/3] overflow-hidden rounded-[3px] bg-ink-800">
                <Image src={p.image} alt={p.character} fill sizes="(min-width: 1280px) 280px, 200px" className="cine-card-img object-cover object-top" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-transparent" />
                <span className="absolute top-3 left-3 font-mono text-[10.5px] text-white/60">{pad(i + 1)}</span>
                <span className="absolute top-3 right-3 rounded-full bg-black/50 px-2 py-0.5 font-mono text-[9.5px] text-white/80 ring-1 ring-white/15">{p.quality}</span>
                <div className="absolute inset-x-0 bottom-0 p-4">
                  <p className="font-display text-[1.45rem] leading-[0.95] font-extrabold tracking-[-0.03em] text-white">{p.character}</p>
                  <p className="mt-1.5 text-[12px] text-white/55">
                    {source.title} · {p.type === "scenepack" ? "Scenepack" : "Clip pack"}
                  </p>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/* ---------------- Request: big statement + inline form ---------------- */

export function CineRequest({ wanted }: { wanted: PackRequest[] }) {
  return (
    <section className="shell">
      <div className="relative overflow-hidden rounded-[4px] border border-white/[0.08] bg-[#0d0e0f] px-6 py-14 text-center sm:px-12 sm:py-20">
        <div aria-hidden className="absolute -top-40 left-1/2 h-80 w-[60%] -translate-x-1/2 rounded-full bg-accent-400/[0.07] blur-3xl" />
        <p className="relative font-mono text-[10.5px] tracking-[0.22em] text-accent-300 uppercase">Letters to the editor</p>
        <h2 className="relative mx-auto mt-4 max-w-[18ch] font-display text-[2.2rem] leading-[0.95] font-extrabold tracking-[-0.035em] sm:text-[3.2rem]">
          Tell us who&apos;s next on the cutting table.
        </h2>
        <form action="/request" className="relative mx-auto mt-8 flex max-w-lg items-center gap-2 rounded-full border border-white/15 bg-black/40 p-1.5 focus-within:border-accent-400/60">
          <input
            name="q"
            placeholder="A character or title, e.g. Toji Fushiguro"
            className="h-10 min-w-0 flex-1 bg-transparent px-4 text-[14px] text-white outline-none placeholder:text-white/35"
          />
          <button className="h-10 shrink-0 rounded-full bg-accent-400 px-5 text-[13px] font-semibold text-on-accent transition-colors hover:bg-accent-300">
            Send
          </button>
        </form>
        <p className="relative mt-6 text-[12.5px] text-white/40">
          Most wanted right now:{" "}
          {wanted.map((r, i) => (
            <span key={r.id}>
              {i > 0 && " · "}
              <span className="text-white/70">{r.title.split(" — ")[0]}</span>
            </span>
          ))}
        </p>
      </div>
    </section>
  );
}

/* ---------------- Footer: giant wordmark ---------------- */

export function CineFooter() {
  const cols = [
    { title: "Library", links: [["Anime", "/anime"], ["Movies", "/movies"], ["TV Series", "/series"], ["Games", "/games"]] },
    { title: "For your edit", links: [["Music", "/music"], ["SFX", "/sfx"], ["Voice lines", "/voice-lines"], ["Pictures", "/lab/b#index"], ["Tutorials", "/lab/b#index"]] },
    { title: "L4PACKS", links: [["Requests", "/request"], ["Discord", "#"], ["Instagram", "https://www.instagram.com/l4scenepacks/"], ["Support", "mailto:support@l4packs.com"]] },
  ];
  return (
    <footer className="mt-28 pb-20">
      <div className="shell grid gap-10 border-t border-white/10 pt-12 sm:grid-cols-3">
        {cols.map((c) => (
          <div key={c.title}>
            <p className="font-mono text-[10.5px] tracking-[0.2em] text-white/35 uppercase">{c.title}</p>
            <ul className="mt-4 space-y-2.5">
              {c.links.map(([l, h]) => (
                <li key={l}>
                  <Link href={h} className="text-[14px] text-white/65 transition-colors hover:text-white">{l}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="shell mt-14 overflow-hidden">
        <p aria-hidden className="cine-wordmark font-display text-[19vw] leading-[0.8] font-extrabold tracking-[-0.05em] select-none 2xl:text-[16rem]">
          L4PACKS
        </p>
        <p className="mt-6 flex flex-wrap justify-between gap-2 text-[12px] text-white/35">
          <span>© 2026 L4PACKS. Free scenepacks for editors.</span>
          <span>Metadata and images: TMDB, AniList, Steam.</span>
        </p>
      </div>
    </footer>
  );
}
