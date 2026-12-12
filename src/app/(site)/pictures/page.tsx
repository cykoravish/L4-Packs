import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { getResource, pictureCategories } from "@/lib/mock-resources";
import { KitHeader } from "@/components/site/kit";
import { PictureGallery } from "@/components/site/picture-gallery";

const resource = getResource("pictures");

export const metadata: Metadata = pageMeta({
  title: "Pictures: stills & wallpapers",
  description: resource.description,
  path: "/pictures",
});

// Creator kit → Pictures (client ne 5 Dec ko wapas maanga; naya design 12 Dec): masonry gallery + bada view
export default function PicturesPage() {
  return (
    <div className="pt-14">
      <KitHeader
        active="pictures"
        title="Pictures"
        text={resource.description}
        stats={[
          { value: resource.count, label: "pictures" },
          { value: pictureCategories.length, label: "categories" },
          { value: "Up to 4K", label: "" },
        ]}
      />
      <div className="shell mt-10">
        <PictureGallery />
      </div>
    </div>
  );
}
