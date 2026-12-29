import type { Metadata } from "next";
import { MusicBrowser } from "@/components/site/audio-kit";
import { KitHeader } from "@/components/site/kit";
import { getKit } from "@/db/queries/site";
import { kitPages } from "@/lib/kit-pages";
import { pageMeta } from "@/lib/seo";

const resource = kitPages.find((k) => k.id === "music")!;

export const metadata: Metadata = pageMeta({
  title: "Music for edits",
  description: resource.description,
  path: "/music",
});

// ISR: admin change pe "catalog" tag naya karta hai
export const revalidate = 21600;

// Creator Kit → Music (client §08, 27 Dec): cover wale cards, search, genre / version / sort
export default async function Page() {
  const kit = await getKit();
  return (
    <div className="pt-14">
      <KitHeader
        active="music"
        title="Music"
        text={resource.description}
        stats={[
          { value: kit.music.length, label: "tracks" },
          { value: new Set(kit.music.map((m) => m.group)).size, label: "genres" },
          { value: new Set(kit.music.map((m) => m.subtitle)).size, label: "artists" },
        ]}
      />
      <div className="shell mt-8">
        <MusicBrowser items={kit.music} groups={kit.groups.music} />
      </div>
    </div>
  );
}
