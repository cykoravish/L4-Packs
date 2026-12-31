import type { Metadata } from "next";
import { VoiceBrowser } from "@/components/site/audio-kit";
import { KitHeader } from "@/components/site/kit";
import { getKit } from "@/db/queries/site";
import { kitPages } from "@/lib/kit-pages";
import { pageMeta } from "@/lib/seo";

const resource = kitPages.find((k) => k.id === "voice-lines")!;

export const metadata: Metadata = pageMeta({
  title: "Voice lines for edits",
  description: resource.description,
  path: "/voice-lines",
});

// ISR: admin change pe "catalog" tag naya karta hai
export const revalidate = 21600;

// Creator Kit → Voice lines (client §08, 27 Dec): Music jaise cards, title + character ke filter
export default async function Page() {
  const { voice } = await getKit();
  return (
    <div className="pt-14">
      <KitHeader
        active="voice-lines"
        title="Voice lines"
        text={resource.description}
        stats={[
          { value: voice.length, label: "lines" },
          { value: new Set(voice.map((v) => `${v.source?.slug}:${v.subtitle}`)).size, label: "characters" },
        ]}
      />
      <div className="shell mt-8">
        <VoiceBrowser items={voice} />
      </div>
    </div>
  );
}
