import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ChevronRight, ExternalLink } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { PosterCard } from "@/components/ui/poster-card";
import { CfHeading } from "@/components/site/cf";
import { ClipLibrary } from "@/components/site/clip-library";
import { Portrait, rowTitle } from "@/components/site/pack-bits";
import { PackDownload } from "@/components/site/pack-download";
import { PreviewFrame, PreviewNote } from "@/components/site/preview-frame";
import { QuickEditPack } from "@/components/site/quick-edit-button";
import { JsonLd } from "@/components/site/json-ld";
import { PromoRail } from "@/components/site/promo-rail";
import { getCatalog, getPackClips } from "@/db/queries/site";
import { catalogIndex, prebuiltPacks, typeLabel, type Pack } from "@/lib/catalog";
import { getSitePromos } from "@/db/queries/promos";
import { placesFor } from "@/lib/promo-rules";
import { clipNoun, clipsLabel, describePack, hasClipLibrary, packSpecs, processingLabel } from "@/lib/pack-meta";
import { BACKDROP_SIZES, breadcrumbs, metaText, ogImage, pageMeta } from "@/lib/seo";
import { cn, countOf, dots, formatCount, formatGb, pluralIn } from "@/lib/utils";
import { CreditLink } from "@/components/site/creator-bits";
import { SourceCard } from "@/components/site/source-card";
import { ReportPack } from "@/components/site/report-pack";
import { PlatformBadge } from "@/components/ui/badges";
import { OriginCredit } from "@/components/site/origin-credit";
import { YoutubeCredit } from "@/components/site/youtube-credit";
import { ViewBeacon } from "@/components/site/view-beacon";

// Pack page (naya design, 11 Dec). Client spec §7: popup jaisa visual style, par info aur buttons
// pack type ke hisaab se: scenepack / combined clip pack = poori video, separate clips = clip library,
// Mega / Drive = normal download (hamare download page ke baad link khulta hai).
const hostName = { mega: "Mega", drive: "Google Drive" } as const;

// Deploy ka build saare pages live data se bana leta hai (scripts/deploy.mjs). Uske baad aaya naya: pehli visit pe, phir cache.
// Admin change → "catalog" tag → naya.
export const revalidate = 21600;
export async function generateStaticParams() {
  return prebuiltPacks((await getCatalog()).packs);
}

async function load(id: string) {
  const catalog = await getCatalog();
  const index = catalogIndex(catalog);
  const pack = index.findPack(id);
  if (!pack) return null;
  const source = index.findSource(pack.sourceSlug)!;
  return { catalog, index, pack, source, category: index.getCategory(source.category) };
}

export async function generateMetadata({ params }: PageProps<"/pack/[id]">): Promise<Metadata> {
  const data = await load((await params).id);
  if (!data) return {};
  const { pack, source, category } = data;
  const wide = !category.ambient && source.backdrop;
  return pageMeta({
    title: `${rowTitle(pack)} — ${source.title} [${pack.quality}]`,
    description: metaText(pack.description, describePack(pack, source.title)),
    path: `/pack/${pack.id}`,
    // preview: title ki wide backdrop (people / manga: character ka portrait)
    image: ogImage(wide ? source.backdrop : pack.image, `${pack.character} — ${source.title} pack on L4PACKS`),
  });
}

/** Main download button ka text */
function actionFor(pack: Pack) {
  // Chhota text: info panel ki button row patli hai (poora naam neeche wale note mein)
  if (pack.host !== "r2") return `Get on ${pack.host === "mega" ? "Mega" : "Drive"}`;
  if (hasClipLibrary(pack)) return "Full ZIP";
  return "Download video";
}

export default async function PackPage({ params }: PageProps<"/pack/[id]">) {
  const data = await load((await params).id);
  if (!data) notFound();
  const { catalog, index, pack, source, category } = data;

  const all = index.packsForSource(source.slug);
  const versions = all.filter((p) => p.cast.some((c) => pack.cast.some((own) => own.slug === c.slug)));
  const entry = catalog.characters.find((c) => c.key === `${source.slug}:${pack.characterSlug}`);
  const portrait = entry?.portrait ? entry.image : null;
  const clips = hasClipLibrary(pack) ? await getPackClips(Number(pack.id)) : [];
  const specs = packSpecs(pack, { downloads: formatCount(pack.downloads) });
  const promos = placesFor(await getSitePromos(), "pack");
  const related = index.relatedSources(source, 6);
  const external = pack.host !== "r2" ? hostName[pack.host] : null;

  const chips = [
    { text: typeLabel[pack.type], lime: true },
    // Scenepack hamesha raw footage; clip pack apni processing batata hai
    { text: pack.type === "scenepack" ? "Raw footage" : (processingLabel(pack) ?? "Raw") },
    ...(hasClipLibrary(pack) ? [{ text: `Separate ${clipNoun(pack)}s` }] : pack.format ? [{ text: "One video" }] : []),
    ...(pack.audio ? [{ text: pack.audio }] : []),
    ...(external ? [{ text: `${external} link` }] : []),
  ];

  const library = clips.length > 0;
  const several = pack.cast.length > 1;

  // Naam sabse upar (client, 27 Dec: breadcrumb → naam + character → preview → download)
  const head = (
    <header className="cfh-in mt-5 flex items-start gap-4 sm:gap-5">
      <Link href={`/source/${source.slug}#c-${pack.characterSlug}`} aria-label={`${pack.cast[0].name}: all packs`} className="group shrink-0">
        <Portrait name={pack.cast[0].name} image={portrait} sizes="160px" className="size-16 rounded-2xl text-[24px] transition-shadow group-hover:ring-accent-400/60 sm:size-[84px]" />
      </Link>
      <div className="min-w-0 flex-1">
        <h1 className="font-display text-[clamp(1.45rem,3vw,2.5rem)] leading-[1.04] font-extrabold tracking-[-0.035em] text-balance wrap-anywhere">{rowTitle(pack)}</h1>
        <p className="mt-2 text-[13px] leading-relaxed text-white/60 sm:text-[13.5px]">
          <Link href={`/source/${source.slug}`} className="font-medium text-white/90 hover:text-accent-300">{source.title}</Link>
          {" · "}cut by <CreditLink name={pack.credit} slug={pack.creatorSlug} className="text-white/90" /> · {pack.ago}{pack.downloads > 0 && ` · ${countOf(pack.downloads, "download")}`}
        </p>
        {pack.youtube && <YoutubeCredit video={pack.youtube} className="mt-1.5 text-[13px] leading-relaxed sm:text-[13.5px]" />}
        {pack.origin && <OriginCredit origin={pack.origin} className="mt-1.5 text-[13px] leading-relaxed sm:text-[13.5px]" />}
        {/* Kai characters ek pack mein: sab ke naam, har ek apne packs pe */}
        {several && (
          <p className="mt-2 text-[13px] leading-relaxed text-white/60">
            With{" "}
            {pack.cast.map((c, i) => (
              <span key={c.slug}>
                {i > 0 && ", "}
                <Link href={`/source/${source.slug}#c-${c.slug}`} className="text-white/90 hover:text-accent-300">{c.name}</Link>
              </span>
            ))}
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <PlatformBadge pack={pack} className="h-[23px] px-2 text-[11px]" />
          {chips.map((c) => (
            <span key={c.text} className={cn("rounded-md px-2 py-1 text-[11.5px] leading-none font-medium", c.lime ? "bg-accent-400/14 text-accent-300" : "text-white/70 ring-1 ring-white/12")}>
              {c.text}
            </span>
          ))}
        </div>
      </div>
    </header>
  );

  const description = pack.description && <p className="max-w-2xl text-[14px] leading-relaxed text-white/65">{pack.description}</p>;

  const panel = (
    <div className={cn("relative min-w-0 rounded-3xl border border-white/10 bg-[#0c0d0e] p-5", !library && "cfh-in [animation-delay:120ms] sm:p-6")}>
      <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-xl bg-white/[0.07] ring-1 ring-white/[0.07]">
        {specs.map(([l, v]) => (
          <div key={l} className="bg-[#0f1011] px-3 py-3">
            <dt className="text-[11px] text-white/50">{l}</dt>
            <dd className={cn("mt-0.5 text-[14.5px] leading-tight font-semibold", l === "Quality" ? "text-accent-300" : "text-white")}>{v}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-5">
        <PackDownload
          info={{
            character: pack.character,
            label: rowTitle(pack),
            image: pack.thumb,
            sizeGb: pack.sizeGb,
            quality: pack.quality,
            clips: clipsLabel(pack),
            action: actionFor(pack),
            href: `/download/${pack.id}`,
            packId: Number(pack.id),
          }}
        />
        {external && (
          <p className="-mt-1 flex items-start gap-2 text-[12px] leading-snug text-white/50">
            <ExternalLink className="mt-px size-3.5 shrink-0" />
            Hosted on {external}. Your download opens there after our download page.
          </p>
        )}
      </div>
      {/* Phone pe description nahi: clips jaldi dikhein (client: bina scroll ke chunna shuru) */}
      {library && description && <div className="mt-4 max-lg:hidden">{description}</div>}
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/[0.07] pt-3">
        <ReportPack packId={Number(pack.id)} label={rowTitle(pack)} external={!!external} />
        <QuickEditPack id={Number(pack.id)} creatorId={pack.creatorId} />
      </div>
    </div>
  );

  return (
    // pt-14: fixed header ki jagah
    // --shell-max: 1320px tak (preview / library had mein). 2xl+ pe 1640px: left mein source aside
    // aata hai (client, 12 Dec: 1920 pe dono taraf khaali jagah thi), preview utna hi rehta hai.
    <div className="pt-14 [--shell-max:1320px] 2xl:[--shell-max:1640px]">
      <JsonLd data={breadcrumbs([category.plural, category.href], [source.title, `/source/${source.slug}`], [rowTitle(pack), `/pack/${pack.id}`])} />
      <ViewBeacon kind="pack" id={pack.id} />
      <div className="relative isolate">
        {/* Backdrop: title page jaisa, saaf dikhe (client, 27 Dec) */}
        <div aria-hidden className="absolute inset-x-0 -top-14 lg:-top-19 -z-10 h-[420px] overflow-hidden sm:h-[520px]">
          {category.ambient ? (
            <Image src={source.poster} alt="" fill sizes="160px" quality={50} className="scale-125 object-cover opacity-55 blur-2xl saturate-125" />
          ) : (
            <Image src={source.backdrop} alt="" fill sizes={BACKDROP_SIZES} quality={60} className="object-cover object-[50%_25%] opacity-60" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#08090a] via-[#08090a]/70 to-[#08090a]/35" />
        </div>

        <div className="shell pt-8 sm:pt-14">
          <nav aria-label="Breadcrumb" className="cfh-in flex flex-wrap items-center gap-1.5 text-[12.5px] text-white/60">
            <Link href="/" className="hover:text-white">Home</Link>
            <ChevronRight className="size-3.5" />
            <Link href={category.href} className="hover:text-white">{category.plural}</Link>
            <ChevronRight className="size-3.5" />
            <Link href={`/source/${source.slug}`} className="hover:text-white">{source.title}</Link>
          </nav>

          {/* 2xl+: source aside | baaki sab (hero + versions + sponsors). Chhote screens pe aside nahi, strip aata hai */}
          <div className="2xl:grid 2xl:grid-cols-[224px_minmax(0,1fr)] 2xl:gap-10">
            <aside aria-label="Source" className="hidden 2xl:sticky 2xl:top-(--stick) 2xl:mt-5 2xl:block 2xl:self-start">
              <SourceCard source={source} category={category} packs={all.length} layout="aside" />
            </aside>
            <div className="min-w-0">
              {head}
              {library ? (
                // Separate clips (client, 12 Dec): bada preview nahi. Library left, info + downloads right.
                <div className="mt-6">
                  <ClipLibrary packId={pack.id} noun={clipNoun(pack)} clips={clips} thumb={pack.thumb} packSizeGb={pack.sizeGb} label={rowTitle(pack)} aside={panel} />
                </div>
              ) : (
                // Scenepack / combined: chhota preview (≈60%) | info panel (≈40%), dono ki height barabar
                <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(360px,1fr)] lg:gap-8">
                  <div className="cfh-in min-w-0 [animation-delay:60ms]">
                    <PreviewFrame image={pack.thumb} video={pack.preview} label={rowTitle(pack)} duration={pack.duration} quality={pack.quality} preload sizes="(min-width: 1024px) 60vw, 100vw" />
                    <PreviewNote video={pack.preview} quality={pack.quality} />
                    {description && <div className="mt-4">{description}</div>}
                  </div>
                  {panel}
                </div>
              )}

              {/* -------- Neeche: versions | sponsor rail (2xl pe bhi source aside ke saath, isliye main column mein) -------- */}
              <div className="mt-16 grid grid-cols-1 gap-12 xl:grid-cols-[minmax(0,1fr)_256px] xl:gap-10 2xl:grid-cols-[minmax(0,1fr)_296px]">
                <div className="min-w-0 space-y-16">
                  <section aria-labelledby="versions-title">
                    {/* 2xl se chhote screens: source ek patli strip (aside wahan nahi hai) */}
                    <SourceCard source={source} category={category} packs={all.length} layout="strip" className="mb-10 2xl:hidden" />
                    <h2 id="versions-title" className="font-display text-[1.6rem] leading-none font-bold tracking-[-0.025em]">
                      {several ? "More packs with these characters" : `All ${pack.character} packs`}
                    </h2>
                    <p className="mt-2 text-[13.5px] text-white/50">
                      {versions.length} {versions.length === 1 ? "pack" : "packs"} from {source.title}.
                    </p>
                    <ul className="mt-5 divide-y divide-white/[0.05] border-y border-white/[0.05]">
                      {versions.map((v) => {
                        const on = v.id === pack.id;
                        return (
                          <li key={v.id}>
                            <Link
                              href={`/pack/${v.id}`}
                              aria-current={on ? "page" : undefined}
                              className={cn("group flex items-center gap-3.5 rounded-xl px-2 py-2.5 transition-colors", on ? "bg-accent-400/[0.06]" : "hover:bg-white/[0.03]")}
                            >
                              <span suppressHydrationWarning className="img-skeleton relative aspect-video w-[104px] shrink-0 overflow-hidden rounded-lg sm:w-32 bg-ink-800 ring-1 ring-white/[0.07]">
                                <Image src={v.thumb} alt="" fill sizes="140px" className="object-cover" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className={cn("line-clamp-2 text-[14px] leading-snug font-semibold", on ? "text-accent-300" : "text-white group-hover:text-accent-200")}>
                                  {rowTitle(v)}
                                </span>
                                <span className="mt-1 block text-[12px] leading-snug text-white/55">
                                  {dots(v.quality, clipsLabel(v) ?? (v.fps ? `${v.fps} fps` : null), v.duration !== "—" && v.duration, formatGb(v.sizeGb), v.audio && (v.audio === "dub" ? "Dub" : "Sub"))}
                                </span>
                              </span>
                              {on ? (
                                <span className="shrink-0 text-[12px] font-medium text-accent-300">This pack</span>
                              ) : (
                                <ChevronRight className="size-4 text-white/30 transition-transform group-hover:translate-x-0.5 group-hover:text-white/70" />
                              )}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                    <Link href={`/source/${source.slug}`} className="mt-4 inline-flex items-center gap-1 text-[13px] font-medium text-accent-300 hover:text-accent-200">
                      All {all.length} {source.title} packs <ChevronRight className="size-4" />
                    </Link>
                  </section>

                  {/* Chhote screens: sponsors yahan, side-scroll */}
                  <div className="xl:hidden">
                    <PromoRail promos={promos} layout="strip" />
                  </div>
                </div>

                {/* -------- Right: sponsor cards + promo banners (admin se on / off, Phase D) -------- */}
                <div className="hidden xl:block">
                  <div className="[@media(min-height:820px)]:sticky [@media(min-height:820px)]:top-(--stick)">
                    <PromoRail promos={promos} layout="rail" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* -------- Related titles -------- */}
      {related.length > 0 && (
      <section className="shell mt-24">
        <CfHeading title={`More ${pluralIn(category.plural)}`} text="Titles editors are cutting right now." href={category.href} linkLabel={`All ${pluralIn(category.plural)}`} />
        <div className="poster-grid mt-6">
          {related.map((s) => (
            <PosterCard key={s.slug} source={s} fluid showCategory={false} />
          ))}
        </div>
      </section>
      )}
    </div>
  );
}
