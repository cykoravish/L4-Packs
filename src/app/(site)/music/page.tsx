import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { getResource, music, musicKinds } from "@/lib/mock-resources";
import { KitHeader } from "@/components/site/kit";
import { MusicBrowser } from "@/components/site/audio-kit";

const resource = getResource("music");

export const metadata: Metadata = pageMeta({
  title: "Music for edits",
  description: resource.description,
  path: "/music",
});

// Creator kit → Music (naya design, 12 Dec): header + tabs, phir genre chips wali track list
export default function MusicPage() {
  return (
    <div className="pt-14">
      <KitHeader
        active="music"
        title="Music"
        text={resource.description}
        stats={[
          { value: resource.count, label: "tracks" },
          { value: musicKinds.length, label: "genres" },
          { value: music.filter((m) => m.subtitle === "L4 original").length, label: "L4 originals" },
        ]}
      />
      <div className="shell mt-10">
        <MusicBrowser />
      </div>
    </div>
  );
}
