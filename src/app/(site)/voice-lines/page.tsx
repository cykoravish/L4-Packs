import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { kitPages } from "@/lib/kit-pages";
import { getKit } from "@/db/queries/site";
import { KitHeader } from "@/components/site/kit";
import { VoiceBrowser } from "@/components/site/audio-kit";

const resource = kitPages.find((k) => k.id === "voice-lines")!;

export const metadata: Metadata = pageMeta({
  title: "Voice lines",
  description: resource.description,
  path: "/voice-lines",
});

// ISR: admin change pe "catalog" tag turant naya karta hai
export const revalidate = 21600;

// Creator kit → Voice lines (naya design, 12 Dec): category chips, lines title-wise groups mein
export default async function Page() {
  const kit = await getKit();
  return (
    <div className="pt-14">
      <KitHeader
        active="voice-lines"
        title="Voice lines"
        text={resource.description}
        stats={[
          { value: kit.voice.length, label: kit.voice.length === 1 ? "line" : "lines" },
          { value: new Set(kit.voice.map((v) => `${v.source?.slug}:${v.subtitle}`)).size, label: "characters here" },
          { value: "No music", label: "under them" },
        ]}
      />
      <div className="shell mt-10">
        <VoiceBrowser items={kit.voice} />
      </div>
    </div>
  );
}
