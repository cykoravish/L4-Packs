import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { ChevronRight, MessageSquareQuote, Music } from "lucide-react";
import { music, voiceLines } from "@/lib/mock-resources";
import { ResourceHeader } from "@/components/resources/resource-header";
import { ResourceCards } from "@/components/resources/resource-cards";
import { AudioRow } from "@/components/audio/audio-row";
import { Browse } from "@/components/home/browse";

export const metadata: Metadata = pageMeta({
  title: "Resources for editors",
  description: "Music, sound effects, voice lines and pictures for your edits, all free.",
  path: "/resources",
});

/** /resources hub: chaaron resource types ke cards, phir trending audio + naye voice lines */
export default function ResourcesPage() {
  const trendingAudio = [...music].sort((a, b) => b.downloads - a.downloads).slice(0, 5);
  const latestLines = voiceLines.slice(0, 5);

  return (
    <>
      <ResourceHeader
        active="all"
        title="Resources"
        description="Everything around the clips: music, sound effects, voice lines and pictures for your edits. All free."
      />

      <div className="shell mt-8">
        <ResourceCards className="lg:grid-cols-4" />

        <div className="mt-14 grid gap-10 xl:grid-cols-2 xl:gap-8">
          <ListBlock title="Trending audio" href="/music" icon={<Music className="size-4" />}>
            {trendingAudio.map((m) => (
              <AudioRow key={m.id} item={m} compact />
            ))}
          </ListBlock>
          <ListBlock title="Latest voice lines" href="/voice-lines" icon={<MessageSquareQuote className="size-4" />}>
            {latestLines.map((v) => (
              <AudioRow key={v.id} item={v} compact />
            ))}
          </ListBlock>
        </div>
      </div>

      <div className="mt-16">
        <Browse heading={false} />
      </div>
    </>
  );
}

function ListBlock({
  title,
  href,
  icon,
  children,
}: {
  title: string;
  href: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={title}>
      <div className="flex items-center justify-between gap-4">
        <h2 className="flex items-center gap-2.5 text-[17px] font-bold text-white">
          <span className="grid size-8 place-items-center rounded-lg bg-white/[0.05] text-accent-300 ring-1 ring-white/10">
            {icon}
          </span>
          {title}
        </h2>
        <Link
          href={href}
          className="group inline-flex items-center gap-0.5 text-[13px] font-medium text-white/55 transition-colors hover:text-white"
        >
          View all
          <ChevronRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" />
        </Link>
      </div>
      <div className="mt-4 space-y-2">{children}</div>
    </section>
  );
}
