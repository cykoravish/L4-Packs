import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ChevronRight, ExternalLink } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { PosterCard } from "@/components/ui/poster-card";
import { CfHeading } from "@/components/site/cf";
import { ClipLibrary } from "@/components/site/clip-library";
import { Avatar, cropFor, rowTitle } from "@/components/site/pack-bits";
import { PackDownload, PackPreview } from "@/components/site/pack-download";
import { PromoRail } from "@/components/site/promo-rail";
import {
  characterSlug,
  findPack,
  getCategory,
  getSource,
  latestPacks,
  packsForSource,
  relatedSources,
  type Pack,
} from "@/lib/mock-data";
import { clipsFor } from "@/lib/mock-clips";
import { promosFor } from "@/lib/mock-promos";
import {
  clipsLabel,
  hasClipLibrary,
  packSpecs,
  processingLabel,
} from "@/lib/pack-meta";
import { packLabel } from "@/lib/search";
import { ogImage, pageMeta } from "@/lib/seo";
import { cn, formatCount } from "@/lib/utils";
import { CreditLink } from "@/components/site/creator-bits";
import { SourceCard } from "@/components/site/source-card";

// Pack page (naya design, 11 Dec). Client spec §7: popup jaisa visual style, par info aur buttons
// pack type ke hisaab se: scenepack / combined clip pack = poori video, separate clips = clip library,
// Mega / Drive = normal download (hamare download page ke baad link khulta hai).
const hostName = { mega: "Mega", drive: "Google Drive" } as const;

// Sirf homepage wale curated packs build pe bante hain; baaki pehli visit pe render hoke cache ho jaate hain.
export function generateStaticParams() {
  return latestPacks.map((p) => ({ id: p.id }));
}

export async function generateMetadata({
  params,
}: PageProps<"/pack/[id]">): Promise<Metadata> {
  const pack = findPack((await params).id);
  if (!pack) return {};
  const source = getSource(pack.sourceSlug);
  const category = getCategory(source.category);
  const wide = !category.ambient && source.backdrop;
  return pageMeta({
    title: `${packLabel(pack)} — ${source.title}${pack.season ? ` ${pack.season}` : ""} [${pack.quality}]`,
    description: pack.description,
    path: `/pack/${pack.id}`,
    // preview: title ki wide backdrop (people / manga: character ka portrait)
    image: ogImage(
      wide ? source.backdrop : pack.image,
      `${pack.character} — ${source.title} pack on L4PACKS`,
    ),
  });
}

/** Main download button ka text */
function actionFor(pack: Pack) {
  // Chhota text: info panel ki button row patli hai (poora naam neeche wale note mein)
  if (pack.host !== "r2")
    return `Get on ${pack.host === "mega" ? "Mega" : "Drive"}`;
  if (hasClipLibrary(pack)) return "Full ZIP";
  return "Download video";
}

export default async function PackPage({ params }: PageProps<"/pack/[id]">) {
  const pack = findPack((await params).id);
  if (!pack) notFound();

  const source = getSource(pack.sourceSlug);
  const category = getCategory(source.category);
  const all = packsForSource(source.slug);
  const versions = all.filter((p) => p.character === pack.character);
  const portrait = pack.image !== source.poster ? pack.image : null;
  const clips = clipsFor(pack);
  const specs = packSpecs(pack, { downloads: formatCount(pack.downloads) });
  const promos = promosFor("source-rail");
  const related = relatedSources(source, 6);
  const external = pack.host !== "r2" ? hostName[pack.host] : null;

  const chips = [
    { text: pack.type === "scenepack" ? "Scenepack" : "Clip pack", lime: true },
    // Scenepack hamesha raw footage; clip pack apni processing batata hai
    {
      text:
        pack.type === "scenepack"
          ? "Raw footage"
          : (processingLabel(pack) ?? "Raw"),
    },
    ...(hasClipLibrary(pack)
      ? [{ text: "Separate clips" }]
      : pack.type === "clippack"
        ? [{ text: "One video" }]
        : []),
    ...(pack.audio ? [{ text: pack.audio }] : []),
    ...(external ? [{ text: `${external} link` }] : []),
  ];

  const library = clips.length > 0;

  // "Cut by L4 Team · ↓ 5.1k · 4d ago"
  const credit = (
    <p className="mt-2 text-[11.5px] text-white/45">
      Cut by <CreditLink name={pack.credit} className="text-white/75" />
      {pack.type === "clippack" && (
        <> · ↓ {formatCount(pack.downloads)}</>
      )} · {pack.ago}
    </p>
  );

  // Info panel (popup jaisa): character, chips, title, specs, download. Preview wale packs mein description
  // preview ke neeche jaati hai (panel chhota rahe), clip library wale mein panel ke andar.
  const panel = (
    <div
      className={cn(
        "relative flex min-w-0 flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#0c0d0e]/90 p-5 shadow-[0_40px_100px_-40px_rgb(0_0_0/0.9)]",
        !library && "cfh-in [animation-delay:120ms] sm:p-6",
      )}
    >
      <span
        aria-hidden
        className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-accent-400/60 to-transparent"
      />
      <Link
        href={`/source/${source.slug}#c-${characterSlug(pack.character)}`}
        className="group flex items-center gap-3"
      >
        <Avatar
          name={pack.character}
          image={portrait}
          className="size-10 text-[15px]"
        />
        <span className="min-w-0">
          <span className="block truncate text-[14.5px] leading-tight font-semibold group-hover:text-accent-300">
            {pack.character}
          </span>
          <span className="block truncate text-[12.5px] text-white/45">
            {source.title}
          </span>
        </span>
      </Link>

      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        {chips.map((c) => (
          <span
            key={c.text}
            className={cn(
              "rounded-md px-2 py-0.5 font-mono text-[10px] font-medium tracking-wide uppercase",
              c.lime
                ? "bg-accent-400/12 text-accent-300"
                : "text-white/60 ring-1 ring-white/10",
            )}
          >
            {c.text}
          </span>
        ))}
      </div>
      <h1 className="mt-3 font-display text-[clamp(1.5rem,2.3vw,1.9rem)] leading-[1.05] font-extrabold tracking-[-0.03em] text-balance">
        {rowTitle(pack)}
      </h1>
      {library && (
        <>
          {/* Phone pe description nahi: clips jaldi dikhein (client: bina scroll ke chunna shuru) */}
          <p className="mt-2 text-[13px] leading-relaxed text-white/55 max-lg:hidden">
            {pack.description}
          </p>
          {credit}
        </>
      )}

      <dl className="mt-4 grid grid-cols-3 gap-px overflow-hidden rounded-xl bg-white/[0.07] ring-1 ring-white/[0.07]">
        {specs.map(([l, v]) => (
          <div key={l} className="bg-[#0f1011] px-3 py-2.5">
            <dt className="font-mono text-[9px] tracking-[0.14em] text-white/40 uppercase">
              {l}
            </dt>
            <dd
              className={cn(
                "mt-1 text-[14px] leading-tight font-semibold",
                l === "Quality" ? "text-accent-300" : "text-white",
              )}
            >
              {v}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-5">
        <PackDownload
          info={{
            character: pack.character,
            label: `${pack.character} · ${rowTitle(pack)}`,
            image: pack.image,
            sizeGb: pack.sizeGb,
            quality: pack.quality,
            clips: pack.clips,
            action: actionFor(pack),
            href: `/download/${pack.id}`,
          }}
        />
        {external && (
          <p className="-mt-1 flex items-start gap-2 text-[12px] leading-snug text-white/45">
            <ExternalLink className="mt-px size-3.5 shrink-0" />
            Hosted on {external}. Your download opens there after our download
            page.
          </p>
        )}
      </div>
    </div>
  );

  return (
    // pt-14: fixed header ki jagah
    // --shell-max: 1320px tak (preview / library had mein). 2xl+ pe 1640px: left mein source aside
    // aata hai (client, 12 Dec: 1920 pe dono taraf khaali jagah thi), preview utna hi rehta hai.
    <div className="pt-14 [--shell-max:1320px] 2xl:[--shell-max:1640px]">
      <div className="relative isolate">
        {/* Peeche faded backdrop (people / manga: blurred poster) */}
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 -z-10 h-[620px] overflow-hidden [mask-image:linear-gradient(to_bottom,black_45%,transparent)]"
        >
          {category.ambient ? (
            <Image
              src={source.poster}
              alt=""
              fill
              sizes="320px"
              quality={50}
              className="scale-125 object-cover opacity-40 blur-3xl saturate-150"
            />
          ) : (
            <Image
              src={pack.thumb}
              alt=""
              fill
              sizes="100vw"
              quality={60}
              className="scale-110 object-cover opacity-25 blur-sm"
              style={{ objectPosition: cropFor(pack.id) }}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-[#08090a]/40 via-[#08090a]/80 to-[#08090a]" />
          <div className="cfh-grid absolute inset-0" />
        </div>

        <div className="shell pt-6 sm:pt-10">
          <nav
            aria-label="Breadcrumb"
            className="cfh-in flex flex-wrap items-center gap-1.5 text-[12.5px] text-white/45"
          >
            <Link href="/" className="hover:text-white">
              Home
            </Link>
            <ChevronRight className="size-3.5" />
            <Link href={category.href} className="hover:text-white">
              {category.plural}
            </Link>
            <ChevronRight className="size-3.5" />
            <Link href={`/source/${source.slug}`} className="hover:text-white">
              {source.title}
            </Link>
            <ChevronRight className="size-3.5" />
            <Link
              href={`/source/${source.slug}#c-${characterSlug(pack.character)}`}
              className="text-white/70 hover:text-white"
            >
              {pack.character}
            </Link>
          </nav>

          {/* 2xl+: source aside | baaki sab. Chhote screens pe aside nahi, neeche strip aata hai */}
          <div className="2xl:grid 2xl:grid-cols-[224px_minmax(0,1fr)] 2xl:gap-10">
            <aside
              aria-label="Source"
              className="hidden 2xl:sticky 2xl:top-[72px] 2xl:mt-5 2xl:block 2xl:self-start"
            >
              <SourceCard source={source} packs={all.length} layout="aside" />
            </aside>
            <div className="min-w-0">
              {library ? (
                // Separate clips (client, 12 Dec): bada preview nahi. Library left, info + downloads right.
                <div className="mt-5">
                  <ClipLibrary
                    packId={pack.id}
                    clips={clips}
                    thumb={pack.thumb}
                    packSizeGb={pack.sizeGb}
                    label={`${pack.character} · ${rowTitle(pack)}`}
                    aside={panel}
                  />
                </div>
              ) : (
                // Scenepack / combined: chhota preview (≈60%) | info panel (≈40%), dono ki height barabar
                <div className="mt-5 grid items-start gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(360px,1fr)] lg:gap-8">
                  <div className="cfh-in min-w-0 [animation-delay:60ms]">
                    <PackPreview
                      image={pack.thumb}
                      label={`${pack.character} ${rowTitle(pack)}`}
                      duration={pack.duration}
                    />
                    <p className="mt-4 max-w-2xl text-[13.5px] leading-relaxed text-white/55">
                      {pack.description}
                    </p>
                    {credit}
                  </div>
                  {panel}
                </div>
              )}

              {/* -------- Neeche: versions | sponsor rail (2xl pe bhi source aside ke saath, isliye main column mein) -------- */}
              <div className="mt-16 grid gap-12 xl:grid-cols-[minmax(0,1fr)_256px] xl:gap-10 2xl:grid-cols-[minmax(0,1fr)_296px]">
                <div className="min-w-0 space-y-16">
                  <section aria-labelledby="versions-title">
                    {/* 2xl se chhote screens: source ek patli strip (aside wahan nahi hai) */}
                    <SourceCard
                      source={source}
                      packs={all.length}
                      layout="strip"
                      className="mb-10 2xl:hidden"
                    />
                    <h2
                      id="versions-title"
                      className="font-display text-[1.6rem] leading-none font-bold tracking-[-0.025em]"
                    >
                      All {pack.character} packs
                    </h2>
                    <p className="mt-2 text-[13.5px] text-white/50">
                      {versions.length}{" "}
                      {versions.length === 1 ? "pack" : "packs"} from{" "}
                      {source.title}.
                    </p>
                    <ul className="mt-5 divide-y divide-white/[0.05] border-y border-white/[0.05]">
                      {versions.map((v) => {
                        const on = v.id === pack.id;
                        return (
                          <li key={v.id}>
                            <Link
                              href={`/pack/${v.id}`}
                              aria-current={on ? "page" : undefined}
                              className={cn(
                                "group flex items-center gap-3 rounded-lg px-1.5 py-2 transition-colors",
                                on
                                  ? "bg-accent-400/[0.06]"
                                  : "hover:bg-white/[0.03]",
                              )}
                            >
                              <span
                                suppressHydrationWarning
                                className="img-skeleton relative aspect-video w-20 shrink-0 overflow-hidden rounded-md bg-ink-800 ring-1 ring-white/[0.07]"
                              >
                                <Image
                                  src={v.thumb}
                                  alt=""
                                  fill
                                  sizes="96px"
                                  className="scale-[1.35] object-cover"
                                  style={{ objectPosition: cropFor(v.id) }}
                                />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span
                                  className={cn(
                                    "block truncate text-[13.5px] font-semibold",
                                    on
                                      ? "text-accent-300"
                                      : "text-white group-hover:text-accent-200",
                                  )}
                                >
                                  {rowTitle(v)}
                                </span>
                                <span className="mt-0.5 block truncate font-mono text-[10.5px] text-white/45">
                                  {v.quality} ·{" "}
                                  {clipsLabel(v) ?? `${v.fps} fps`} · {v.sizeGb}{" "}
                                  GB · ↓ {formatCount(v.downloads)}
                                  {v.audio && ` · ${v.audio.toUpperCase()}`}
                                </span>
                              </span>
                              {on ? (
                                <span className="font-mono text-[10px] tracking-[0.14em] text-accent-300">
                                  VIEWING
                                </span>
                              ) : (
                                <ChevronRight className="size-4 text-white/30 transition-transform group-hover:translate-x-0.5 group-hover:text-white/70" />
                              )}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                    <Link
                      href={`/source/${source.slug}`}
                      className="mt-4 inline-flex items-center gap-1 text-[13px] font-medium text-accent-300 hover:text-accent-200"
                    >
                      All {all.length} {source.title} packs{" "}
                      <ChevronRight className="size-4" />
                    </Link>
                  </section>

                  {/* Chhote screens: sponsors yahan, side-scroll */}
                  <div className="xl:hidden">
                    <PromoRail promos={promos} layout="strip" />
                  </div>
                </div>

                {/* -------- Right: sponsor cards + promo banners (admin se on / off, Phase D) -------- */}
                <div className="hidden xl:block">
                  <div className="[@media(min-height:820px)]:sticky [@media(min-height:820px)]:top-[72px]">
                    <PromoRail promos={promos} layout="rail" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* -------- Related titles -------- */}
      <section className="shell mt-24">
        <CfHeading
          title={`More ${category.plural.toLowerCase()}`}
          text="Titles editors are cutting right now."
          href={category.href}
          linkLabel={`All ${category.plural.toLowerCase()}`}
        />
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
          {related.map((s) => (
            <PosterCard key={s.slug} source={s} fluid showCategory={false} />
          ))}
        </div>
      </section>
    </div>
  );
}
