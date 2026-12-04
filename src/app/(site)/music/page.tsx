import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { getResource } from "@/lib/mock-resources";
import { ResourceHeader } from "@/components/resources/resource-header";
import { MusicList } from "@/components/resources/music-list";

const resource = getResource("music");

export const metadata: Metadata = pageMeta({
  title: "Music for edits",
  description: resource.description,
  path: "/music",
});

export default function MusicPage() {
  return (
    <>
      <ResourceHeader active="music" title="Music for edits" meta={`${resource.count} tracks`} description={resource.description} />
      <MusicList />
    </>
  );
}
