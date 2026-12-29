import Image from "next/image";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { CategoryIcon } from "@/components/ui/category-icon";
import { PosterCard } from "@/components/ui/poster-card";
import type { Category, Source } from "@/lib/catalog";
import type { Folder, Resource } from "@/lib/kit-pages";
import { kitCount } from "@/lib/kit-rules";
import { cn, countOf } from "@/lib/utils";
import { CfHeading } from "./cf";
import { CharacterSearch } from "./character-search";
import { FolderTile } from "./folder-tile";
import { KitArt } from "./kit-art";
import { cardFrame, CardText, KitCard } from "./library-card";
import { Row } from "./row";
import { WaveText } from "./wave-text";

// Homepage ke hisse (client ka order, 27 Dec §01 + §24). Yahan sirf titles ke posters, characters ke nahi.

/** Chhota hero: ek line, ek search. Page ki yahi ek search hai */
export function HomeHero({ chips }: { chips: string[] }) {
  return (
    // z-20: search ke results neeche wali row ke upar khulte hain
    <section className="shell relative z-20 pt-10 pb-10 text-center sm:pt-16 sm:pb-12">
      <h1 className="font-display text-[clamp(2.5rem,7vw,5.2rem)] leading-[0.94] font-extrabold tracking-[-0.05em]">
        <WaveText text="Find the scene." className="cf-rise" /> <br className="sm:hidden" />
        <WaveText text="Start the edit." className="cf-rise text-accent-400" />
      </h1>
      <p className="mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-balance text-white/60 sm:text-[16px]">
        Free scenepacks, clip packs and intros in up to 4K, plus the music, SFX and overlays to finish the edit.
      </p>
      <div className="mt-7">
        <CharacterSearch chips={chips} />
      </div>
    </section>
  );
}

/* ---------------- The Library ---------------- */

const cardWidth = "w-[clamp(176px,17vw,250px)]";

/** Categories aur Creator Kit ek hi carousel mein. Bhari hui categories, phir kit, phir khaali categories */
export function LibraryCarousel({ categories, art, kits }: { categories: Category[]; art: Map<Category["id"], string>; kits: Resource[] }) {
  const full = categories.filter((c) => c.packs > 0);
  const empty = categories.filter((c) => c.packs === 0);
  const kit = [...kits.filter((k) => k.count > 0), ...kits.filter((k) => k.count === 0)];
  return (
    <Row id="library" title="The Library" text="Titles by category, and everything in the Creator Kit.">
      {full.map((c, i) => (
        <li key={c.id} className="shrink-0 snap-start">
          <CategoryCard c={c} image={art.get(c.id)} first={i < 3} />
        </li>
      ))}
      {kit.map((k) => (
        <li key={k.id} className="shrink-0 snap-start">
          <KitCard k={k} className={cardWidth} />
        </li>
      ))}
      {empty.map((c) => (
        <li key={c.id} className="shrink-0 snap-start">
          <CategoryCard c={c} />
        </li>
      ))}
    </Row>
  );
}

function CategoryCard({ c, image, first }: { c: Category; image?: string; first?: boolean }) {
  return (
    <Link href={c.href} data-tilt className={cn(cardFrame, cardWidth)}>
      {image ? (
        <Image
          src={image}
          alt=""
          fill
          priority={first}
          sizes="(min-width: 1024px) 460px, 320px"
          className={cn("object-cover transition-transform duration-700 ease-(--ease-out-expo) group-hover/lib:scale-105", c.people && "object-top")}
        />
      ) : (
        <span className="absolute inset-0 grid place-items-center pb-14 text-white/[0.09] transition-colors group-hover/lib:text-accent-400/40">
          <CategoryIcon id={c.id} className="size-24" />
        </span>
      )}
      <CardText title={c.plural} meta={c.packs ? `${countOf(c.titles, "title")} · ${countOf(c.packs, "pack")}` : "Request the first pack"} icon={<CategoryIcon id={c.id} className="size-4" />} />
    </Link>
  );
}

/* ---------------- Titles ---------------- */

export type TitleItem = { source: Source; meta?: string };

export function TitleRow({ items, ranked, showCategory, ...heading }: { items: TitleItem[]; ranked?: boolean; showCategory?: boolean; id?: string; title: string; text?: string; href?: string; linkLabel?: string }) {
  return (
    <Row {...heading}>
      {items.map(({ source, meta }, i) => (
        <li key={source.slug} className="shrink-0">
          <PosterCard source={source} rank={ranked ? i + 1 : undefined} meta={meta} showCategory={showCategory} />
        </li>
      ))}
    </Row>
  );
}

/** Kitne titles tak category apni poori row nahi leti: 1-4 titles wali categories ek hi line mein saath baithti hain */
const SMALL = 4;

export function CategoryRows({ rows }: { rows: { category: Category; sources: Source[] }[] }) {
  const small = rows.filter((r) => r.sources.length <= SMALL);
  return (
    <>
      {rows
        .filter((r) => r.sources.length > SMALL)
        .map(({ category, sources }) => (
          <TitleRow key={category.id} title={category.plural} text={countOf(category.titles, "title")} href={category.href} items={sources.map((source) => ({ source }))} showCategory={false} />
        ))}
      {small.length > 0 && (
        <div className="shell flex flex-wrap gap-x-10 gap-y-12">
          {small.map(({ category, sources }) => (
            <section key={category.id} className="max-sm:w-full">
              <Link href={category.href} className="group/cat inline-flex items-baseline gap-2.5">
                <h2 className="live-head font-display text-[1.35rem] leading-[1.1] font-bold tracking-[-0.025em]">{category.plural}</h2>
                <span className="text-[13px] text-white/55 transition-colors group-hover/cat:text-accent-300">View all</span>
              </Link>
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:flex sm:gap-4">
                {sources.map((s) => (
                  <li key={s.slug} className="min-w-0 sm:w-(--poster-w)">
                    <PosterCard source={s} fluid showCategory={false} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

/* ---------------- SFX folders ---------------- */

/** Kam folders bhare hon toh khaali wale "Coming soon" ke saath (page chunta hai) */
export function SfxFolders({ folders }: { folders: Folder[] }) {
  return (
    <Row title="SFX folders" text="Whooshes, impacts and risers, sorted and ready to drop in." href="/sfx" linkLabel="All SFX">
      {folders.map((f) => (
        <li key={f.id} className="shrink-0 snap-start">
          <FolderTile f={f} className="w-[clamp(140px,12.5vw,190px)]" />
        </li>
      ))}
    </Row>
  );
}

/* ---------------- Browse resources ---------------- */

export function BrowseResources({ kits }: { kits: Resource[] }) {
  return (
    <section className="shell">
      <CfHeading id="kit" title="Browse resources" text="Everything else your edit needs, free to download." href="/resources" linkLabel="Open the Creator Kit" />
      <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {kits.map((k) => (
          <li key={k.id}>
            <Link href={k.href} data-tilt className="group relative flex h-full items-center gap-4 rounded-2xl border border-white/[0.08] bg-[#0e0f10] p-3 transition-colors hover:bg-[#121314]">
              <span aria-hidden className="poster-edge" />
              <span className="relative size-16 shrink-0 overflow-hidden rounded-xl">
                <KitArt id={k.id} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="text-[15px] font-semibold text-white">{k.label}</span>
                  <span className="shrink-0 text-[12px] text-white/45">{k.count ? kitCount(k.kind, k.count) : "Soon"}</span>
                </span>
                <span className="mt-1 line-clamp-2 text-[12.5px] leading-snug text-white/55">{k.description}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
