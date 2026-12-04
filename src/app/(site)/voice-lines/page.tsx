import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { getResource } from "@/lib/mock-resources";
import { ResourceHeader } from "@/components/resources/resource-header";
import { VoiceLinesBrowser } from "@/components/resources/voice-lines-browser";

const resource = getResource("voice-lines");

export const metadata: Metadata = pageMeta({
  title: "Voice lines",
  description: resource.description,
  path: "/voice-lines",
});

export default function VoiceLinesPage() {
  return (
    <>
      <ResourceHeader active="voice-lines" title="Voice lines" meta={`${resource.count} lines`} description={resource.description} />
      <VoiceLinesBrowser />
    </>
  );
}
