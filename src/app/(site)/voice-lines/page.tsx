import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { getResource, voiceLines } from "@/lib/mock-resources";
import { KitHeader } from "@/components/site/kit";
import { VoiceBrowser } from "@/components/site/audio-kit";

const resource = getResource("voice-lines");

export const metadata: Metadata = pageMeta({
  title: "Voice lines",
  description: resource.description,
  path: "/voice-lines",
});

// Creator kit → Voice lines (naya design, 12 Dec): category chips, lines title-wise groups mein
export default function VoiceLinesPage() {
  return (
    <div className="pt-14">
      <KitHeader
        active="voice-lines"
        title="Voice lines"
        text={resource.description}
        stats={[
          { value: resource.count, label: "lines" },
          { value: new Set(voiceLines.map((v) => v.character)).size, label: "characters here" },
          { value: "No music", label: "under them" },
        ]}
      />
      <div className="shell mt-10">
        <VoiceBrowser />
      </div>
    </div>
  );
}
