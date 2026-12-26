import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { kitPages } from "@/lib/kit-pages";
import { getKit } from "@/db/queries/site";
import { KitHeader } from "@/components/site/kit";
import { MusicBrowser } from "@/components/site/audio-kit";

const resource = kitPages.find((k) => k.id === "music")!;

export const metadata: Metadata = pageMeta({
  title: "Music for edits",
  description: resource.description,
  path: "/music",
});

// ISR: admin change pe "catalog" tag turant naya karta hai
export const revalidate = 21600;

// Creator kit → Music (naya design, 12 Dec): header + tabs, phir genre chips wali track list
export default async function Page() {
  const kit = await getKit();
  return (
    <div className="pt-14">
      <KitHeader
        active="music"
        title="Music"
        text={resource.description}
        stats={[
          { value: kit.music.length, label: kit.music.length === 1 ? "track" : "tracks" },
          { value: new Set(kit.music.map((m) => m.group)).size, label: new Set(kit.music.map((m) => m.group)).size === 1 ? "genre" : "genres" },
          { value: new Set(kit.music.map((m) => m.subtitle)).size, label: new Set(kit.music.map((m) => m.subtitle)).size === 1 ? "artist" : "artists" },
        ]}
      />
      <div className="shell mt-10">
        <MusicBrowser items={kit.music} groups={kit.groups.music} />
      </div>
    </div>
  );
}
