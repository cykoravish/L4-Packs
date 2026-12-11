import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowUpRight, ChevronRight, Clapperboard, Film, Gift, Layers } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { PosterCard, posterFrameClass } from "@/components/ui/poster-card";
import { CfFooter, CfHeader, CfHeading } from "@/components/lab/c/cf";
import { characterEntries } from "@/components/lab/c/characters";
import { PackDownload, PackPreview } from "@/components/lab/c/pack-download";
import { findPack, getCategory, getSource, latestPacks, packsForSource, relatedSources } from "@/lib/mock-data";
import { packKindLabel, scenepackTypeLabel } from "@/lib/pack-meta";
import { packLabel } from "@/lib/search";
import { cn, formatCount } from "@/lib/utils";

// Concept C ka pack page (7 Dec): "character dossier". Purane page jaisa aside poster + pack rows nahi:
// upar character + bada preview, versions chips mein, aur download neeche ke dock mein bhi.
const hostName = { r2: null, mega: "Mega", drive: "Google Drive" } as const;

export function generateStaticParams() {
  return latestPacks.map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: PageProps<"/lab/c/pack/[id]">) {
  const pack = findPack((await params).id);
  return { title: pack ? `${packLabel(pack)} · Concept C` : "Concept C" };
}

export default async function ConceptCPack({ params }: PageProps<"/lab/c/pack/[id]">) {
  const pack = findPack((await params).id);
  if (!pack) notFound();

  const source = getSource(pack.sourceSlug);
  const category = getCategory(source.category);
  const typeLabel = pack.type === "scenepack" ? "Scenepack" : "Clip pack";
  const all = packsForSource(source.slug);
  // Versions: isi character ke saare packs (season / quality / sub-dub alag)
  const versions = all.filter((p) => p.character === pack.character);
  const others = characterEntries().filter((c) => c.sourceSlug === source.slug && c.name !== pack.character).slice(0, 6);
  const related = relatedSources(source, 6);
  const portrait = pack.image !== source.poster;

  const specs = [
    { label: "Quality", value: pack.quality },
    // Scenepack: type; clip pack: clips (client spec, scenepack ka clip count nahi)
    pack.clips ? { label: "Clips", value: String(pack.clips) } : { label: "Type", value: scenepackTypeLabel(pack) },
    { label: "Length", value: pack.duration },
    { label: "Size", value: `${pack.sizeGb} GB` },
  ];
  const facts = [
    { icon: <Film className="size-4.5" />, title: "Clean cuts", text: "No subtitles, logos or watermarks on the clips." },
    { icon: <Clapperboard className="size-4.5" />, title: "Any editor", text: "Works in After Effects, Premiere, CapCut, Vegas and more." },
    { icon: <Layers className="size-4.5" />, title: "In order", text: pack.season ? `Sorted scene by scene from ${pack.season}.` : "Sorted scene by scene." },
    { icon: <Gift className="size-4.5" />, title: "Free", text: "Free for your edits. A credit to L4Packs is appreciated." },
  ];

  return (
    <div className="min-h-dvh pb-24">
      <CfHeader />

      {/* ---------------- Hero ---------------- */}
      <section className="relative isolate overflow-hidden">
        <div aria-hidden className="absolute inset-0 -z-10">
          <Image src={pack.image} alt="" fill sizes="320px" className="scale-125 object-cover opacity-40 blur-[70px] saturate-150" />
          <div className="cfh-grid absolute inset-0" />
          <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_30%_20%,transparent,rgb(8_9_10/0.8)_70%)]" />
          <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-[#08090a]" />
        </div>

        <div className="shell grid gap-10 pt-10 pb-14 sm:pt-14 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-start lg:gap-14 lg:pt-12 lg:pb-20">
          {/* Left: kaun, kahan se, kya milega */}
          <div className="cfh-in">
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-white/45">
              <Link href="/lab/c" className="hover:text-white">Home</Link>
              <ChevronRight className="size-3.5" />
              <Link href={category.href} className="hover:text-white">{category.plural}</Link>
              <ChevronRight className="size-3.5" />
              <Link href={`/source/${source.slug}`} className="hover:text-white">{source.title}</Link>
            </nav>

            <div className="mt-6 flex items-center gap-4">
              {/* Character ka chhota portrait, purane card motion ke saath */}
              <div data-tilt className="w-[76px] shrink-0 sm:w-[88px]">
                <div className={cn(posterFrameClass("pack"), "rounded-xl")}>
                  <Image src={pack.image} alt={pack.character} fill sizes="96px" className={cn("poster-img object-cover", portrait ? "object-top" : "")} />
                  <div className="poster-glare" />
                  <div className="poster-edge" />
                </div>
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap gap-1.5">
                  <span className="rounded-full bg-accent-400 px-2.5 py-0.5 text-[11.5px] font-semibold text-on-accent">{typeLabel}</span>
                  {pack.season && <span className="rounded-full border border-white/12 px-2.5 py-0.5 text-[11.5px] text-white/75">{pack.season}</span>}
                  {pack.audio && <span className="rounded-full border border-white/12 px-2.5 py-0.5 text-[11.5px] text-white/75">{pack.audio === "dub" ? "Dub" : "Sub"}</span>}
                </div>
                <p className="mt-2 truncate text-[13.5px] text-white/55">
                  from <Link href={`/source/${source.slug}`} className="text-white/85 hover:text-accent-300">{source.title}</Link>
                </p>
              </div>
            </div>

            <h1 className="mt-5 font-display text-[2.6rem] leading-[0.92] font-extrabold tracking-[-0.045em] text-balance sm:text-[3.6rem] xl:text-[4.2rem]">
              {pack.character}
            </h1>
            <p className="mt-4 max-w-[48ch] text-[15.5px] leading-relaxed text-white/60">{pack.description}</p>

            {/* Specs: 4 tiles */}
            <dl className="mt-7 grid max-w-[520px] grid-cols-4 overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.025] backdrop-blur-md">
              {specs.map((s, i) => (
                <div key={s.label} className={cn("px-3 py-3 sm:px-4", i > 0 && "border-l border-white/[0.07]")}>
                  <dt className="font-mono text-[9.5px] tracking-[0.14em] text-white/40 uppercase">{s.label}</dt>
                  <dd className={cn("mt-1 font-display text-[1.15rem] leading-none font-bold tracking-[-0.02em] sm:text-[1.35rem]", s.label === "Quality" ? "text-accent-300" : "text-white")}>{s.value}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-7">
              <PackDownload
                info={{ character: pack.character, label: packLabel(pack), image: pack.image, sizeGb: pack.sizeGb, quality: pack.quality, clips: pack.clips, external: hostName[pack.host] }}
              />
            </div>

            <p className="font-mono text-[11px] text-white/40">
              {formatCount(pack.downloads)} downloads · added {pack.ago} · by {pack.credit}
              {hostName[pack.host] && ` · hosted on ${hostName[pack.host]}`}
            </p>
          </div>

          {/* Right: preview + versions */}
          <div className="cfh-in min-w-0 [animation-delay:120ms]">
            <PackPreview image={pack.thumb} label={packLabel(pack)} duration={pack.duration} />

            {versions.length > 1 && (
              <div className="mt-6">
                <p className="flex items-baseline justify-between text-[13px]">
                  <span className="font-semibold text-white">Pick a version</span>
                  <span className="font-mono text-[11px] text-white/40">{versions.length} {pack.character} packs</span>
                </p>
                <div className="no-scrollbar -mx-(--gutter) mt-3 overflow-x-auto px-(--gutter) lg:mx-0 lg:px-0">
                  <ul className="flex w-max gap-2 lg:grid lg:w-auto lg:grid-cols-2">
                    {versions.map((v) => {
                      const on = v.id === pack.id;
                      return (
                        <li key={v.id}>
                          <Link
                            href={`/lab/c/pack/${v.id}`}
                            aria-current={on ? "page" : undefined}
                            className={cn(
                              "flex w-[230px] items-center gap-3 rounded-xl border p-3 transition-colors lg:w-auto",
                              on ? "border-accent-400/60 bg-accent-400/[0.07]" : "border-white/[0.08] bg-white/[0.02] hover:border-white/20",
                            )}
                          >
                            <span className={cn("grid h-9 min-w-9 shrink-0 place-items-center rounded-lg px-1.5 font-mono text-[10.5px] font-semibold", on ? "bg-accent-400 text-on-accent" : "bg-white/[0.06] text-white/70")}>
                              {v.quality === "1080p" ? "HD" : v.quality}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[13.5px] font-medium text-white">
                                {v.season ?? (v.type === "scenepack" ? "Full scenepack" : "Clip pack")}
                                {v.audio && <span className="text-white/45"> · {v.audio === "dub" ? "Dub" : "Sub"}</span>}
                              </span>
                              <span className="block truncate font-mono text-[10.5px] text-white/45">
                                {packKindLabel(v)}
                                {v.clips ? ` · ${v.clips} clips` : ""} · {v.sizeGb} GB
                              </span>
                            </span>
                            {on && <span className="font-mono text-[10px] text-accent-300">NOW</span>}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="space-y-20">
        {/* ---------------- Good to know ---------------- */}
        <section className="shell">
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {facts.map((f) => (
              <li key={f.title} className="flex gap-3.5 rounded-2xl border border-white/[0.07] bg-[linear-gradient(160deg,rgb(255_255_255/0.035),transparent_60%)] p-4">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-400/10 text-accent-300">{f.icon}</span>
                <span>
                  <span className="block text-[14px] font-semibold text-white">{f.title}</span>
                  <span className="mt-0.5 block text-[12.5px] leading-snug text-white/50">{f.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* ---------------- Same title ke dusre characters ---------------- */}
        {others.length > 0 && (
          <section className="shell">
            <CfHeading title={`More from ${source.title}`} text={`Other ${category.groupLabel.toLowerCase()} with packs ready.`} href={`/source/${source.slug}`} linkLabel={`All ${source.title} packs`} />
            {/* Character tiles: portrait ho toh thumbnail, warna naam ka monogram (sab pe same poster achha nahi lagta) */}
            <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {others.map((c) => {
                const hasPortrait = c.image !== source.poster;
                return (
                  <li key={c.key}>
                    <Link href={c.href} className="group flex items-center gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3 transition-colors hover:border-accent-400/40 hover:bg-white/[0.035]">
                      <span className="relative grid aspect-[2/3] w-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-[linear-gradient(160deg,rgb(195_239_46/0.18),rgb(255_255_255/0.03))] ring-1 ring-white/[0.08]">
                        {hasPortrait ? (
                          <Image src={c.image} alt="" fill sizes="96px" className="object-cover object-top transition-transform duration-500 group-hover:scale-105" />
                        ) : (
                          <span className="font-display text-[1.35rem] font-extrabold tracking-[-0.04em] text-accent-200">
                            {c.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
                          </span>
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-semibold text-white group-hover:text-accent-200">{c.name}</span>
                        <span className="mt-0.5 block font-mono text-[11px] text-white/45">{c.packs} packs · {formatCount(c.downloads)} downloads</span>
                      </span>
                      <span className="grid size-9 shrink-0 place-items-center rounded-full border border-white/10 text-white/60 transition-colors group-hover:border-transparent group-hover:bg-accent-400 group-hover:text-on-accent">
                        <ArrowUpRight className="size-4 transition-transform duration-500 ease-(--ease-spring) group-hover:rotate-45" />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {/* ---------------- Related titles ---------------- */}
        <section className="shell">
          <CfHeading title="You might also like" text={`More ${category.plural.toLowerCase()} editors are cutting right now.`} href={category.href} linkLabel={`All ${category.plural.toLowerCase()}`} />
          <div className="mt-6 grid grid-cols-3 gap-3 sm:grid-cols-4 sm:gap-4 lg:grid-cols-6">
            {related.map((s) => (
              <PosterCard key={s.slug} source={s} fluid showCategory={false} />
            ))}
          </div>
        </section>

        {/* ---------------- Request strip ---------------- */}
        <section className="shell">
          <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-white/[0.07] bg-[radial-gradient(80%_120%_at_0%_0%,rgb(195_239_46/0.08),transparent_60%)] p-6 sm:flex-row sm:items-center">
            <div>
              <p className="font-display text-[1.3rem] font-bold tracking-[-0.02em]">Missing a scene or season?</p>
              <p className="mt-1 text-[13.5px] text-white/50">Tell us what to cut next for {pack.character}.</p>
            </div>
            <Link
              href={`/request?q=${encodeURIComponent(`${pack.character} ${source.title}`)}`}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/15 px-4 text-[13.5px] text-white transition-colors hover:border-accent-400/60"
            >
              Request it <ArrowUpRight className="size-4" />
            </Link>
          </div>
        </section>
      </div>

      <CfFooter />
    </div>
  );
}
