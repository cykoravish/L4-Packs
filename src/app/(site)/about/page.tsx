import type { Metadata } from "next";
import { ArrowRight, Download, Eye, Layers, Scissors, Search, Sparkles, Users } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { PageHeader } from "@/components/site/page-header";
import { InfoSection } from "@/components/site/info";
import { catalogStats } from "@/lib/site-stats";
import { getCatalog } from "@/db/queries/site";
import { pageMeta } from "@/lib/seo";
import { formatCount } from "@/lib/utils";

export const metadata: Metadata = pageMeta({
  title: "About",
  description: "L4PACKS is a free library of scenepacks, clip packs and a creator kit for video editors, sorted by character.",
  path: "/about",
});

/** /about (12 Dec, client point 9): L4 kya hai aur editors ki kaise madad karta hai */
export const revalidate = 21600;

export default async function AboutPage() {
  const c = catalogStats(await getCatalog());

  return (
    <div className="pt-14">
      <PageHeader
        crumb="About"
        icon={<Scissors />}
        title={
          <>
            Footage, <span className="text-accent-300">cut for editors</span>
          </>
        }
        text="L4PACKS is a free library of scenepacks, clip packs and a creator kit for video editors. Everything is sorted by character, so the scene you need is a search away, not an afternoon of scrubbing."
        stats={[
          { value: formatCount(c.titles), label: "titles" },
          { value: formatCount(c.characters), label: "characters" },
          { value: formatCount(c.packs), label: "packs" },
          { value: formatCount(c.kitFiles), label: "kit files" },
        ]}
      />

      <InfoSection eyebrow="Why L4" title="Built around how editors actually work">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              icon: <Users />,
              t: "Sorted by character",
              d: "Editors think in characters, not episodes. Every pack is sorted by who is in it, so you search a name and get their scenes.",
            },
            {
              icon: <Sparkles />,
              t: "Clean, original quality",
              d: "No watermarks, no burned-in subtitles, no extra compression. Clip packs say if they are raw, upscaled or interpolated.",
            },
            {
              icon: <Layers />,
              t: "Take only what you need",
              d: "Grab the full video, a full ZIP, or pick single clips from a clip pack and get them as one ZIP.",
            },
          ].map((f) => (
            <article key={f.t} className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-6">
              <span className="grid size-10 place-items-center rounded-xl bg-accent-400/12 text-accent-300 ring-1 ring-accent-400/25 [&>svg]:size-[18px]">
                {f.icon}
              </span>
              <h3 className="mt-5 text-[16px] font-semibold">{f.t}</h3>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-white/55">{f.d}</p>
            </article>
          ))}
        </div>
      </InfoSection>

      <InfoSection eyebrow="How it works" title="Three steps to your footage">
        <ol className="relative grid grid-cols-1 gap-6 md:grid-cols-3 md:gap-4">
          <span aria-hidden className="absolute top-5 right-[16%] left-[16%] hidden h-px bg-gradient-to-r from-accent-400/0 via-accent-400/40 to-accent-400/0 md:block" />
          {[
            { icon: <Search />, t: "Find a character", d: "Search a name or browse ten categories, from anime to athletes." },
            { icon: <Eye />, t: "Preview the pack", d: "Watch the preview and check quality, fps, length and size first." },
            { icon: <Download />, t: "Download", d: "Log in with Discord and get the video, the full ZIP or just the clips you picked." },
          ].map((s, i) => (
            <li key={s.t} className="relative text-center">
              <span className="relative mx-auto grid size-10 place-items-center rounded-full bg-[#0c0d0e] text-accent-300 ring-1 ring-accent-400/40 [&>svg]:size-[18px]">
                {s.icon}
              </span>
              <p className="mt-2 font-mono text-[10.5px] text-white/35">STEP 0{i + 1}</p>
              <h3 className="mt-1 text-[15.5px] font-semibold">{s.t}</h3>
              <p className="mx-auto mt-1.5 max-w-xs text-[13px] leading-relaxed text-white/55">{s.d}</p>
            </li>
          ))}
        </ol>
      </InfoSection>

      <InfoSection eyebrow="The library" title="What you will find">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Explain
            title="Scenepacks"
            text="One video of a character's scenes, cut in order. Normal packs follow the story, parallel packs line up matching moments, and custom packs follow a theme like fights or quiet moments."
            href="/packs?type=scenepack"
            label="Browse scenepacks"
          />
          <Explain
            title="Clip packs"
            text="A character's scenes as separate clips. Some come as one combined video, others as single files you can preview and pick one by one."
            href="/packs?type=clippack"
            label="Browse clip packs"
          />
          <Explain
            title="Creator Kit"
            text="Music, SFX, voice lines, pictures, overlays and tutorials: the pieces around the footage that finish an edit."
            href="/resources"
            label="Open the creator kit"
          />
          <Explain
            title="Requests"
            text="Missing a character? Request it or vote for one already in the queue. The most wanted ones get cut first."
            href="/request"
            label="Request a pack"
          />
        </div>
      </InfoSection>

      <InfoSection eyebrow="The people" title="Made by editors, for editors">
        <div className="flex flex-col gap-6 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-6 md:flex-row md:items-center md:justify-between">
          <p className="max-w-2xl text-[14px] leading-relaxed text-white/60">
            The L4 Team and our creators cut
            every pack by hand, and the community decides what comes next.
          </p>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Link href="/creators" className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent-400 px-4 text-[13.5px] font-semibold text-on-accent">
              Meet the creators <ArrowRight className="size-4" />
            </Link>
            <Link href="/support" className="inline-flex h-10 items-center rounded-xl border border-white/10 px-4 text-[13.5px] text-white/80 hover:border-white/25 hover:text-white">
              Support us
            </Link>
          </div>
        </div>
      </InfoSection>
    </div>
  );
}

function Explain({ title, text, href, label }: { title: string; text: string; href: string; label: string }) {
  return (
    <article className="flex flex-col rounded-2xl border border-white/[0.08] p-6">
      <h3 className="font-display text-[1.25rem] font-bold tracking-[-0.02em]">{title}</h3>
      <p className="mt-2 mb-5 text-[13.5px] leading-relaxed text-white/55">{text}</p>
      <Link href={href} className="group/ex mt-auto inline-flex items-center gap-1.5 text-[13px] font-medium text-accent-300 hover:text-accent-200">
        {label}
        <ArrowRight className="size-3.5 transition-transform group-hover/ex:translate-x-0.5" />
      </Link>
    </article>
  );
}
