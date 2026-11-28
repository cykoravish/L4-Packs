import type { Metadata } from "next";
import { getResource } from "@/lib/mock-resources";
import { ResourceHeader } from "@/components/resources/resource-header";
import { MusicList } from "@/components/resources/music-list";

const resource = getResource("music");

export const metadata: Metadata = {
  title: "Music for edits",
  description: resource.description,
};

export default function MusicPage() {
  return (
    <>
      <ResourceHeader active="music" title="Music for edits" meta={`${resource.count} tracks`} description={resource.description} />
      <MusicList />
    </>
  );
}
