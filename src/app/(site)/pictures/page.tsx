import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { getResource } from "@/lib/mock-resources";
import { ResourceHeader } from "@/components/resources/resource-header";
import { PictureGrid } from "@/components/resources/picture-grid";

const resource = getResource("pictures");

export const metadata: Metadata = pageMeta({
  title: "Pictures",
  description: resource.description,
  path: "/pictures",
});

export default function PicturesPage() {
  return (
    <>
      <ResourceHeader active="pictures" title="Pictures" meta={`${resource.count} pictures`} description={resource.description} />
      <PictureGrid />
    </>
  );
}
