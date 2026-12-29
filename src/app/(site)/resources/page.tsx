import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import { pageMeta } from "@/lib/seo";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { ResourceIcon } from "@/components/ui/category-icon";
import { getCatalog, getKit } from "@/db/queries/site";
import { CfHeading } from "@/components/site/cf";
import { KitHeader } from "@/components/site/kit";
import { AudioLine, AudioList } from "@/components/site/audio-kit";
import { PictureGallery } from "@/components/site/picture-gallery";
import { TutorialGrid } from "@/components/site/tutorial-grid";
import { kitCount } from "@/lib/kit-rules";
import { formatCount } from "@/lib/utils";

export const metadata: Metadata = pageMeta({
  title: "Creator kit: music, SFX, voice lines, pictures, overlays, tutorials",
  description: "Everything your edit needs besides the clips: music, sound effects, voice lines, pictures, overlays and tutorials. All free.",
  path: "/resources",
});

// Creator kit overview (naya design, 12 Dec): 5 kit cards, phir har kit ki chhoti jhalak
export const revalidate = 21600;

export default async function ResourcesPage() {
  const [{ kits: resources }, kit] = await Promise.all([getCatalog(), getKit()]);
  const total = resources.reduce((n, r) => n + r.count, 0);
  const trendingAudio = [...kit.music].sort((a, b) => b.downloads - a.downloads).slice(0, 5);
  const latestLines = kit.voice.slice(0, 5);

  return (
    <div className="pt-14">
      <KitHeader
        active="all"
        title="Creator kit"
        text="Everything your edit needs besides the clips: music, sound effects, voice lines, pictures, overlays and tutorials. All free."
        stats={[
          { value: formatCount(total), label: total === 1 ? "resource" : "resources" },
          { value: resources.length, label: "kits" },
          { value: "Free", label: "always" },
        ]}
      />

      <div className="shell mt-10 space-y-16">
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 2xl:grid-cols-6">
          {resources.map((r, i) => (
            <li key={r.id} className="cft-card" style={{ ["--i" as string]: i }}>
              <Link
                href={r.href}
                className="group flex h-full flex-col rounded-2xl border border-white/[0.07] bg-[linear-gradient(160deg,rgb(255_255_255/0.035),transparent_60%)] p-5 transition-colors hover:border-accent-400/40"
              >
                <span className="flex items-center justify-between">
                  <span className="grid size-10 place-items-center rounded-xl bg-accent-400/10 text-accent-300 transition-colors group-hover:bg-accent-400 group-hover:text-on-accent">
                    <ResourceIcon id={r.id} className="size-5" />
                  </span>
                  <ArrowUpRight className="size-4 text-white/30 transition-[color,rotate] duration-500 group-hover:rotate-45 group-hover:text-accent-300" />
                </span>
                <span className="mt-6 text-[15px] font-semibold text-white">{r.label}</span>
                <span className="mt-1 text-[12.5px] leading-snug text-white/50">{r.description}</span>
                <span className="mt-auto pt-4 font-mono text-[10.5px] text-white/40">{kitCount(r.kind, r.count)}</span>
              </Link>
            </li>
          ))}
        </ul>

        {(trendingAudio.length > 0 || latestLines.length > 0) && (
        <div className="grid grid-cols-1 gap-12 xl:grid-cols-2 xl:gap-8">
          {trendingAudio.length > 0 && (
          <section>
            <CfHeading title="Trending music" text="What editors are cutting to this week." href="/music" linkLabel="All music" />
            <div className="mt-5">
              <AudioList>
                {trendingAudio.map((m, i) => (
                  <AudioLine key={m.id} item={m} kit="music" queue={trendingAudio} order={i} />
                ))}
              </AudioList>
            </div>
          </section>
          )}
          {latestLines.length > 0 && (
          <section>
            <CfHeading title="Fresh voice lines" text="Clean lines, no music under them." href="/voice-lines" linkLabel="All voice lines" />
            <div className="mt-5">
              <AudioList>
                {latestLines.map((v, i) => (
                  <AudioLine key={v.id} item={v} kit="voice-line" queue={latestLines} order={i} />
                ))}
              </AudioList>
            </div>
          </section>
          )}
        </div>
        )}

        {kit.pictures.length > 0 && (
        <section>
          <CfHeading title="Pictures" text="Stills and wallpapers for thumbnails and covers." href="/pictures" linkLabel="All pictures" />
          <div className="mt-6">
            <PictureGallery pictures={kit.pictures} limit={10} />
          </div>
        </section>
        )}

        {kit.tutorials.length > 0 && (
        <section>
          <CfHeading title="Tutorials" text="Level up your edits, one video at a time." href="/tutorials" linkLabel="All tutorials" />
          <div className="mt-6">
            <TutorialGrid tutorials={kit.tutorials} limit={4} />
          </div>
        </section>
        )}
      </div>
    </div>
  );
}
