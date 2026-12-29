import { ArrowLeft, MessageSquarePlus } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { SiteShell } from "@/components/layout/site-shell";
import { CategoryNav } from "@/components/site/category-nav";
import { CharacterSearch } from "@/components/site/character-search";
import { CfHeading } from "@/components/site/cf";
import { PosterCard } from "@/components/ui/poster-card";
import { getCatalog } from "@/db/queries/site";
import { rankWeekly } from "@/lib/catalog";
import { popularNames } from "@/lib/search";

// Root not-found (site) layout ke bahar render hota hai, isliye SiteShell khud lagata hai.
// Naya design (12 Dec): editor wala "missing frame" (timecode 00:04:04, timeline mein khaali jagah),
// hero wali search, phir trending titles + categories taaki visitor site pe hi rahe.
export default async function NotFound() {
  const { characters, sources } = await getCatalog();
  const ranked = rankWeekly(sources.filter((s) => s.packs > 0), (s) => s.title);
  const trending = ranked.items.slice(0, 6);

  return (
    <SiteShell>
      {/* pt-14: fixed header ki jagah */}
      <div className="pt-14">
        <section className="shell relative z-20 flex flex-col items-center pt-12 text-center sm:pt-16">
          {/* Missing frame: khaali 16:9 frame, upar timecode, neeche timeline jisme ek clip gayab hai */}
          <div aria-hidden className="cfh-in w-full max-w-[340px] sm:max-w-[420px]">
            <div className="relative grid aspect-video place-items-center overflow-hidden rounded-2xl border border-dashed border-white/15 bg-white/[0.02]">
              <div className="cfh-grid absolute inset-0 opacity-60" />
              <span className="absolute top-3 left-3 flex items-center gap-1.5 font-mono text-[10.5px] text-white/45">
                <span className="size-1.5 rounded-full bg-rose-400" /> REC
              </span>
              <span className="absolute top-3 right-3 font-mono text-[10.5px] text-white/45">00:04:04:00</span>
              <span className="font-display text-[clamp(4.5rem,14vw,7rem)] leading-none font-extrabold tracking-[-0.06em] text-white/90">
                4<span className="text-accent-300">0</span>4
              </span>
              <span className="absolute bottom-3 font-mono text-[10.5px] tracking-[0.14em] text-white/40 uppercase">Frame not found</span>
            </div>
            <div className="mt-3 flex h-6 items-stretch gap-1">
              <span className="w-[22%] rounded-md bg-accent-400/30" />
              <span className="w-[14%] rounded-md bg-white/10" />
              <span className="relative w-[20%] rounded-md border border-dashed border-accent-400/50">
                <span className="absolute inset-y-[-4px] left-1/2 w-0.5 -translate-x-1/2 rounded-full bg-accent-300" />
              </span>
              <span className="w-[26%] rounded-md bg-accent-400/20" />
              <span className="flex-1 rounded-md bg-white/10" />
            </div>
          </div>

          <h1 className="live-head cfh-in mt-10 font-display text-[clamp(1.9rem,4vw,2.8rem)] leading-[1.05] text-balance font-extrabold tracking-[-0.04em] [animation-delay:80ms]">
            This page didn&apos;t make <span className="text-accent-300">the cut</span>
          </h1>
          <p className="cfh-in mt-3 max-w-md text-[15px] leading-relaxed text-white/55 [animation-delay:120ms]">
            The link is broken or the page moved. Search for who you came for, or ask us to cut it.
          </p>

          <div className="cfh-in mt-8 w-full max-w-2xl [animation-delay:160ms]">
            <CharacterSearch chips={popularNames(characters, 4)} />
          </div>

          <div className="cfh-in mt-6 flex flex-wrap justify-center gap-2 [animation-delay:200ms]">
            <Link href="/" className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/12 px-4 text-[13px] font-medium text-white/80 transition-colors hover:border-white/25 hover:text-white">
              <ArrowLeft className="size-4" /> Back home
            </Link>
            <Link href="/request" className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent-400 px-4 text-[13px] font-semibold text-on-accent">
              <MessageSquarePlus className="size-4" /> Request a pack
            </Link>
          </div>
        </section>

        <div className="mt-20 space-y-14">
          {trending.length > 0 && (
          <section className="shell">
            <CfHeading title={ranked.weekly ? "Trending titles" : "Top titles"} text="Maybe you were looking for one of these." href="/trending" linkLabel="Full chart" />
            <ol className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
              {trending.map((s, i) => (
                <li key={s.slug}>
                  <PosterCard source={s} rank={i + 1} fluid />
                </li>
              ))}
            </ol>
          </section>
          )}
          <section className="shell">
            <CfHeading title="Browse by category" />
            <div className="mt-5">
              <CategoryNav />
            </div>
          </section>
        </div>
      </div>
    </SiteShell>
  );
}
