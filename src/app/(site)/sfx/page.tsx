import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { getResource, sfxFolders } from "@/lib/mock-resources";
import { KitHeader } from "@/components/site/kit";
import { SfxBrowser } from "@/components/site/audio-kit";

const resource = getResource("sfx");

export const metadata: Metadata = pageMeta({
  title: "Sound effects (SFX)",
  description: resource.description,
  path: "/sfx",
});

// Creator kit → SFX (naya design, 12 Dec): folder chips, sounds folder-wise groups mein
export default function SfxPage() {
  return (
    <div className="pt-14">
      <KitHeader
        active="sfx"
        title="Sound effects"
        text={resource.description}
        stats={[
          { value: resource.count, label: "sounds" },
          { value: sfxFolders.length, label: "folders" },
          { value: "WAV", label: "format" },
        ]}
      />
      <div className="shell mt-10">
        <SfxBrowser />
      </div>
    </div>
  );
}
