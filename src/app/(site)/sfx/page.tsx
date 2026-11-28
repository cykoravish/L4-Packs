import type { Metadata } from "next";
import { getResource } from "@/lib/mock-resources";
import { ResourceHeader } from "@/components/resources/resource-header";
import { SfxBrowser } from "@/components/resources/sfx-browser";

const resource = getResource("sfx");

export const metadata: Metadata = {
  title: "Sound effects (SFX)",
  description: resource.description,
};

export default function SfxPage() {
  return (
    <>
      <ResourceHeader active="sfx" title="Sound effects" meta={`${resource.count} sounds`} description={resource.description} />
      <SfxBrowser />
    </>
  );
}
