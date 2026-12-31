import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { PosterCard } from "@/components/ui/poster-card";
import { PackTicket } from "@/components/site/cf";
import { Portrait } from "@/components/site/pack-bits";
import { getCatalog, getPerson, listPersonSlugs } from "@/db/queries/site";
import { catalogIndex, type Pack } from "@/lib/catalog";
import { BACKDROP_SIZES, ogImage, pageMeta } from "@/lib/seo";
import { personRoles, type PersonRole } from "@/lib/source-info";
import { countOf } from "@/lib/utils";

// Actor, voice actor, director, creator ya studio ka chhota page (client, 27 Dec §Cast): unke titles aur packs.
// Yeh uploaders nahi hain (woh /creators), aur fictional characters bhi nahi. Bina kisi title ke page nahi banta (404).
export const revalidate = 21600;
/** Deploy pe sabse zyada titles wale; baaki pehli visit pe bante hain */
export async function generateStaticParams() {
  return (await listPersonSlugs()).slice(0, 150).map((slug) => ({ slug }));
}

/** Page pe section ka naam */
const sections: [PersonRole, string][] = [
  ["cast", "Acted in"],
  ["voice", "Voiced in"],
  ["director", "Directed"],
  ["creator", "Created"],
  ["studio", "Titles"],
];

/** "Tony Stark / Iron Man" (TMDB) aur "Iron Man" (hamara character) ek hi hain; "Al" aur "Albert" nahi */
function sameCharacter(credit: string, character: string) {
  const words = (s: string) => ` ${s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
  const [a, b] = [words(credit), words(character)];
  return a.trim() !== "" && b.trim() !== "" && (a.includes(b) || b.includes(a));
}

async function load(slug: string) {
  const [person, catalog] = await Promise.all([getPerson(slug), getCatalog()]);
  if (!person) return null;
  const index = catalogIndex(catalog);
  const credits = person.credits.flatMap((c) => {
    const source = index.findSource(c.source);
    return source && source.packs > 0 ? [{ ...c, source }] : [];
  });
  if (!credits.length) return null;
  const titles = new Set(credits.map((c) => c.source.slug));
  const packs = catalog.packs.filter((p) => titles.has(p.sourceSlug));
  // Actor ke apne characters ke packs; koi na mile toh unke titles ke naye packs
  const played = packs.filter((p) => credits.some((c) => c.source.slug === p.sourceSlug && p.cast.some((x) => sameCharacter(c.character, x.name))));
  return { person, credits, titles: titles.size, packs, played };
}

export async function generateMetadata({ params }: PageProps<"/people/[slug]">): Promise<Metadata> {
  const data = await load((await params).slug);
  if (!data) return {};
  const { person, credits, titles } = data;
  return pageMeta({
    title: `${person.name} scenepacks & clips`,
    description: `${countOf(titles, "title")} with ${person.name} on L4PACKS, with free scenepacks and clip packs: ${[...new Set(credits.map((c) => c.source.title))].slice(0, 4).join(", ")}.`,
    path: `/people/${person.slug}`,
    ...(person.image && { image: ogImage(person.image, person.name) }),
  });
}

export default async function PersonPage({ params }: PageProps<"/people/[slug]">) {
  const data = await load((await params).slug);
  if (!data) notFound();
  const { person, credits, titles, packs, played } = data;
  const roles = [...new Set(credits.map((c) => c.role))];
  const list: Pack[] = (played.length ? played : packs).slice(0, 12);

  return (
    <div className="pt-14">
      <header className="shell relative isolate pt-8 pb-2 sm:pt-14">
        {/* Peeche unke pehle title ka backdrop */}
        <div aria-hidden className="absolute inset-x-0 -top-14 lg:-top-19 -z-10 h-[340px] overflow-hidden sm:h-[420px]">
          <Image src={credits[0].source.backdrop} alt="" fill sizes={BACKDROP_SIZES} quality={60} className="object-cover object-[50%_25%] opacity-50" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#08090a] via-[#08090a]/70 to-[#08090a]/35" />
        </div>
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[12.5px] text-white/50">
          <Link href="/" className="hover:text-white">Home</Link>
          <ChevronRight className="size-3.5" />
          <span className="text-white/75">{person.studio ? "Studio" : "Cast and crew"}</span>
        </nav>
        <div className="cfh-in mt-6 flex items-center gap-5 sm:gap-7">
          <Portrait name={person.name} image={person.image} sizes="320px" className="size-24 rounded-3xl text-[36px] sm:size-36 sm:text-[52px]" />
          <div className="min-w-0">
            <h1 className="live-head font-display text-[clamp(1.8rem,5vw,3.4rem)] leading-[0.98] font-extrabold tracking-[-0.04em] text-balance wrap-anywhere">{person.name}</h1>
            <p className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-2 text-[13.5px] text-white/65">
              {roles.map((r) => (
                <span key={r} className="rounded-md bg-accent-400/14 px-2 py-1 text-[12px] leading-none font-medium text-accent-300">
                  {personRoles[r]}
                </span>
              ))}
              {countOf(titles, "title")} · {countOf(packs.length, "pack")}
            </p>
          </div>
        </div>
      </header>

      {sections.map(([role, heading]) => {
        const own = credits.filter((c) => c.role === role);
        if (!own.length) return null;
        return (
          <section key={role} aria-labelledby={`role-${role}`} className="shell relative mt-14">
            <h2 id={`role-${role}`} className="font-display text-[1.6rem] leading-none font-bold tracking-[-0.025em]">{heading}</h2>
            <ul className="poster-grid mt-6">
              {own.map((c) => (
                <li key={`${c.source.slug}-${c.character}`} className="min-w-0">
                  <PosterCard source={c.source} fluid />
                  {c.character && <p className="mt-1 truncate text-[12px] text-white/55">as {c.character}</p>}
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <section aria-labelledby="person-packs" className="shell relative mt-16">
        <h2 id="person-packs" className="font-display text-[1.6rem] leading-none font-bold tracking-[-0.025em]">{played.length ? "Packs of their characters" : "Packs from these titles"}</h2>
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {list.map((p) => (
            <PackTicket key={p.id} p={p} />
          ))}
        </div>
      </section>
    </div>
  );
}
