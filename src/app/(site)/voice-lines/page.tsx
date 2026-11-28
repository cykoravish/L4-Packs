import type { Metadata } from "next";
import { getResource } from "@/lib/mock-resources";
import { ResourceHeader } from "@/components/resources/resource-header";
import { VoiceLinesBrowser } from "@/components/resources/voice-lines-browser";

const resource = getResource("voice-lines");

export const metadata: Metadata = {
  title: "Voice lines",
  description: resource.description,
};

export default function VoiceLinesPage() {
  return (
    <>
      <ResourceHeader active="voice-lines" title="Voice lines" meta={`${resource.count} lines`} description={resource.description} />
      <VoiceLinesBrowser />
    </>
  );
}
